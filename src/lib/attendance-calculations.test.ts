import { describe, expect, it } from "vitest";
import {
  calculateDayOfWeekPattern,
  calculatePercentage,
  calculateRiskScore,
  calculateStreak,
  detectAttendanceAnomaly,
  projectPercentage,
  sessionsNeededForTarget,
} from "./attendance-calculations";
import type { AttendanceRecord, ClassSession } from "../mock/types";

function record(
  overrides: Partial<AttendanceRecord> & Pick<AttendanceRecord, "sessionId" | "status">,
): AttendanceRecord {
  return {
    id: `r-${overrides.sessionId}`,
    studentId: "student-01",
    subjectId: "subj-1",
    recordedAt: "2026-01-01T09:00:00Z",
    recordedBy: "faculty-1",
    source: "faculty-entry",
    ...overrides,
  };
}

function session(id: string, date: string, status: ClassSession["status"] = "past"): ClassSession {
  return { id, subjectId: "subj-1", date, slot: "09:00", status };
}

describe("calculatePercentage", () => {
  it("returns 100 for an empty record set", () => {
    expect(calculatePercentage([])).toBe(100);
  });

  it("returns 100 when every counted record is present", () => {
    const records = [
      record({ sessionId: "s1", status: "present" }),
      record({ sessionId: "s2", status: "present" }),
    ];
    expect(calculatePercentage(records)).toBe(100);
  });

  it("returns 0 when every counted record is absent", () => {
    const records = [
      record({ sessionId: "s1", status: "absent" }),
      record({ sessionId: "s2", status: "absent" }),
    ];
    expect(calculatePercentage(records)).toBe(0);
  });

  it("counts late as attended and excludes excused from the denominator", () => {
    const records = [
      record({ sessionId: "s1", status: "present" }),
      record({ sessionId: "s2", status: "late" }),
      record({ sessionId: "s3", status: "absent" }),
      record({ sessionId: "s4", status: "excused" }),
    ];
    // 2 attended out of 3 counted (excused excluded) = 66.7%
    expect(calculatePercentage(records)).toBeCloseTo(66.7, 1);
  });

  it("lands exactly on a policy boundary value", () => {
    const records = [
      ...Array.from({ length: 3 }, (_, i) =>
        record({ sessionId: `present-${i}`, status: "present" }),
      ),
      record({ sessionId: "absent-1", status: "absent" }),
    ];
    // 3 of 4 = exactly 75%
    expect(calculatePercentage(records)).toBe(75);
  });
});

describe("calculateStreak", () => {
  it("returns a zero-length present streak when there are no records", () => {
    expect(calculateStreak([], [])).toEqual({ status: "present", length: 0 });
  });

  it("computes a present streak from the most recent sessions", () => {
    const sessions = [
      session("s1", "2026-01-01"),
      session("s2", "2026-01-03"),
      session("s3", "2026-01-05"),
    ];
    const records = [
      record({ sessionId: "s1", status: "absent" }),
      record({ sessionId: "s2", status: "present" }),
      record({ sessionId: "s3", status: "present" }),
    ];
    expect(calculateStreak(records, sessions)).toEqual({
      status: "present",
      length: 2,
    });
  });

  it("computes an absent streak and stops at the first break", () => {
    const sessions = [
      session("s1", "2026-01-01"),
      session("s2", "2026-01-03"),
      session("s3", "2026-01-05"),
    ];
    const records = [
      record({ sessionId: "s1", status: "present" }),
      record({ sessionId: "s2", status: "absent" }),
      record({ sessionId: "s3", status: "absent" }),
    ];
    expect(calculateStreak(records, sessions)).toEqual({
      status: "absent",
      length: 2,
    });
  });

  it("skips excused records without breaking the streak", () => {
    const sessions = [
      session("s1", "2026-01-01"),
      session("s2", "2026-01-03"),
      session("s3", "2026-01-05"),
    ];
    const records = [
      record({ sessionId: "s1", status: "present" }),
      record({ sessionId: "s2", status: "excused" }),
      record({ sessionId: "s3", status: "present" }),
    ];
    expect(calculateStreak(records, sessions)).toEqual({
      status: "present",
      length: 2,
    });
  });
});

describe("projectPercentage", () => {
  it("returns 100 when there is nothing past or future to count", () => {
    expect(projectPercentage([], [], [])).toBe(100);
  });

  it("defaults every future session to present when no choice is given", () => {
    const future = [session("f1", "2026-03-01", "upcoming"), session("f2", "2026-03-03", "upcoming")];
    expect(projectPercentage([], future, [])).toBe(100);
  });

  it("applies a hypothetical absence to a future session", () => {
    const future = [session("f1", "2026-03-01", "upcoming"), session("f2", "2026-03-03", "upcoming")];
    const result = projectPercentage([], future, [
      { sessionId: "f1", hypotheticalStatus: "absent" },
    ]);
    expect(result).toBe(50);
  });

  it("combines real past records with hypothetical future choices", () => {
    const past = [
      record({ sessionId: "p1", status: "present" }),
      record({ sessionId: "p2", status: "present" }),
      record({ sessionId: "p3", status: "absent" }),
    ];
    const future = [session("f1", "2026-03-01", "upcoming")];
    const result = projectPercentage(past, future, [
      { sessionId: "f1", hypotheticalStatus: "absent" },
    ]);
    // 2 attended out of 4 total = 50%
    expect(result).toBe(50);
  });

  it("never mutates the past records or sessions passed in", () => {
    const past = [record({ sessionId: "p1", status: "present" })];
    const future = [session("f1", "2026-03-01", "upcoming")];
    const pastSnapshot = JSON.stringify(past);
    const futureSnapshot = JSON.stringify(future);
    projectPercentage(past, future, [
      { sessionId: "f1", hypotheticalStatus: "absent" },
    ]);
    expect(JSON.stringify(past)).toBe(pastSnapshot);
    expect(JSON.stringify(future)).toBe(futureSnapshot);
  });
});

describe("sessionsNeededForTarget", () => {
  it("needs nothing when there is no history and no upcoming sessions", () => {
    expect(sessionsNeededForTarget([], [], 75)).toEqual({
      sessionsNeeded: 0,
      achievable: true,
      maxPossiblePercent: 100,
    });
  });

  it("needs zero sessions when the target is already met with no upcoming sessions", () => {
    const past = [
      record({ sessionId: "p1", status: "present" }),
      record({ sessionId: "p2", status: "present" }),
      record({ sessionId: "p3", status: "present" }),
      record({ sessionId: "p4", status: "absent" }),
    ];
    // 75% already — target of 70% is already met.
    const plan = sessionsNeededForTarget(past, [], 70);
    expect(plan).toEqual({ sessionsNeeded: 0, achievable: true, maxPossiblePercent: 75 });
  });

  it("is unreachable when the target is missed and there are no upcoming sessions to recover with", () => {
    const past = [
      record({ sessionId: "p1", status: "present" }),
      record({ sessionId: "p2", status: "absent" }),
    ];
    const plan = sessionsNeededForTarget(past, [], 75);
    expect(plan).toEqual({ sessionsNeeded: 0, achievable: false, maxPossiblePercent: 50 });
  });

  it("computes the minimum sessions needed when the target is reachable partway through upcoming sessions", () => {
    const past = [
      record({ sessionId: "p1", status: "present" }),
      record({ sessionId: "p2", status: "absent" }),
      record({ sessionId: "p3", status: "absent" }),
    ];
    const future = [
      session("f1", "2026-03-01", "upcoming"),
      session("f2", "2026-03-03", "upcoming"),
      session("f3", "2026-03-05", "upcoming"),
      session("f4", "2026-03-07", "upcoming"),
    ];
    // 1/3 now; need (attended+n)/(3+4) >= 0.75 -> n >= 4.25 -> n=5, but only 4 upcoming exist.
    const plan = sessionsNeededForTarget(past, future, 75);
    expect(plan.sessionsNeeded).toBe(4);
    expect(plan.achievable).toBe(false);
  });

  it("lands exactly on the boundary when attending every upcoming session exactly reaches the target", () => {
    const past = [
      record({ sessionId: "p1", status: "present" }),
      record({ sessionId: "p2", status: "present" }),
      record({ sessionId: "p3", status: "absent" }),
    ];
    const future = [session("f1", "2026-03-01", "upcoming")];
    // 2/3 now; attending the one upcoming session -> 3/4 = exactly 75%.
    const plan = sessionsNeededForTarget(past, future, 75);
    expect(plan).toEqual({ sessionsNeeded: 1, achievable: true, maxPossiblePercent: 75 });
  });

  it("needs zero sessions when the target is 0%", () => {
    const past = [record({ sessionId: "p1", status: "absent" })];
    const future = [session("f1", "2026-03-01", "upcoming")];
    const plan = sessionsNeededForTarget(past, future, 0);
    expect(plan.sessionsNeeded).toBe(0);
    expect(plan.achievable).toBe(true);
  });

  it("never asks for more sessions than are actually upcoming", () => {
    const past: AttendanceRecord[] = [];
    const future = [session("f1", "2026-03-01", "upcoming")];
    // Impossible target — even 100% attendance across everything can't reach it.
    const plan = sessionsNeededForTarget(past, future, 150);
    expect(plan.sessionsNeeded).toBe(1);
    expect(plan.achievable).toBe(false);
  });
});

describe("calculateDayOfWeekPattern", () => {
  it("returns no entries for empty input", () => {
    expect(calculateDayOfWeekPattern([], [])).toEqual([]);
  });

  it("computes the percentage for a single day the subject meets on", () => {
    // 2026-01-05 and 2026-01-12 are both Mondays.
    const sessions = [session("mon1", "2026-01-05"), session("mon2", "2026-01-12")];
    const records = [
      record({ sessionId: "mon1", status: "present" }),
      record({ sessionId: "mon2", status: "absent" }),
    ];
    expect(calculateDayOfWeekPattern(records, sessions)).toEqual([
      { dayOfWeek: 1, dayLabel: "Monday", percent: 50, sessionCount: 2 },
    ]);
  });

  it("splits and sorts multiple days by day-of-week order, regardless of input order", () => {
    const sessions = [
      session("fri1", "2026-01-09"), // Friday
      session("mon1", "2026-01-05"), // Monday
      session("wed1", "2026-01-07"), // Wednesday
    ];
    const records = [
      record({ sessionId: "fri1", status: "present" }),
      record({ sessionId: "mon1", status: "absent" }),
      record({ sessionId: "wed1", status: "present" }),
    ];
    const pattern = calculateDayOfWeekPattern(records, sessions);
    expect(pattern.map((p) => p.dayOfWeek)).toEqual([1, 3, 5]);
  });

  it("skips records whose session is missing, without fabricating a day entry", () => {
    const sessions = [session("mon1", "2026-01-05")];
    const records = [
      record({ sessionId: "mon1", status: "present" }),
      record({ sessionId: "does-not-exist", status: "absent" }),
    ];
    const pattern = calculateDayOfWeekPattern(records, sessions);
    expect(pattern).toHaveLength(1);
    expect(pattern[0].sessionCount).toBe(1);
  });
});

describe("detectAttendanceAnomaly", () => {
  function buildSeries(
    statuses: AttendanceRecord["status"][],
  ): { sessions: ClassSession[]; records: AttendanceRecord[] } {
    const sessions = statuses.map((_, i) =>
      session(`d${i}`, `2026-02-${String(i + 1).padStart(2, "0")}`),
    );
    const records = statuses.map((status, i) => record({ sessionId: `d${i}`, status }));
    return { sessions, records };
  }

  it("returns null when there isn't enough history to trust a comparison", () => {
    // 9 sessions total < the 6 (recent) + 4 (baseline) minimum of 10.
    const { sessions, records } = buildSeries(Array(9).fill("present"));
    expect(detectAttendanceAnomaly(records, sessions)).toBeNull();
  });

  it("returns null when attendance is stable — no meaningful decline", () => {
    const statuses: AttendanceRecord["status"][] = [
      "present", "absent", "present", "absent", "present", "absent", "present", "absent", // baseline: 50%
      "present", "present", "present", "present", "absent", "absent", // recent 6: 66.7%
    ];
    const { sessions, records } = buildSeries(statuses);
    // Recent (66.7%) is actually a touch *better* than baseline (50%) here —
    // nowhere near a decline, let alone one past the 15pt threshold.
    expect(detectAttendanceAnomaly(records, sessions)).toBeNull();
  });

  it("flags a genuine decline and reports the real baseline/recent percentages", () => {
    const statuses: AttendanceRecord["status"][] = [
      ...Array(10).fill("present"), // baseline: 100%
      ...Array(6).fill("absent"), // recent: 0%
    ];
    const { sessions, records } = buildSeries(statuses);
    const anomaly = detectAttendanceAnomaly(records, sessions);
    expect(anomaly).not.toBeNull();
    expect(anomaly?.baselinePercent).toBe(100);
    expect(anomaly?.recentPercent).toBe(0);
    expect(anomaly?.delta).toBe(100);
    expect(anomaly?.recentSessionCount).toBe(6);
    expect(anomaly?.baselineSessionCount).toBe(10);
  });

  it("never flags an improvement, even a large one", () => {
    const statuses: AttendanceRecord["status"][] = [
      ...Array(10).fill("absent"), // baseline: 0%
      ...Array(6).fill("present"), // recent: 100% — a big improvement, not a decline
    ];
    const { sessions, records } = buildSeries(statuses);
    expect(detectAttendanceAnomaly(records, sessions)).toBeNull();
  });
});

describe("calculateRiskScore", () => {
  it("returns a safe score of 0 for an empty record set", () => {
    expect(calculateRiskScore([], [], 75)).toEqual({ score: 0, band: "safe" });
  });

  it("clamps to 0 (safe) when comfortably above policy with a present streak", () => {
    const sessions = Array.from({ length: 5 }, (_, i) =>
      session(`s${i}`, `2026-01-0${i + 1}`),
    );
    const records = sessions.map((s) => record({ sessionId: s.id, status: "present" }));
    expect(calculateRiskScore(records, sessions, 75)).toEqual({ score: 0, band: "safe" });
  });

  it("clamps to 100 (critical) when below policy with a long absence streak", () => {
    const sessions = Array.from({ length: 5 }, (_, i) =>
      session(`s${i}`, `2026-01-0${i + 1}`),
    );
    const records = sessions.map((s) => record({ sessionId: s.id, status: "absent" }));
    expect(calculateRiskScore(records, sessions, 75)).toEqual({ score: 100, band: "critical" });
  });

  it("centers in the watch band exactly on the policy line", () => {
    const sessions = [
      session("s1", "2026-01-01"),
      session("s2", "2026-01-03"),
      session("s3", "2026-01-05"),
      session("s4", "2026-01-07"),
    ];
    const records = [
      record({ sessionId: "s1", status: "absent" }),
      record({ sessionId: "s2", status: "present" }),
      record({ sessionId: "s3", status: "present" }),
      record({ sessionId: "s4", status: "present" }),
    ];
    // 3/4 = exactly 75%, matching a 75% policy — a 3-session present streak
    // (most recent 3) pulls the score down from the 40 baseline to 34.
    expect(calculateRiskScore(records, sessions, 75)).toEqual({ score: 34, band: "watch" });
  });

  it("lands in the risk band just under the critical boundary", () => {
    const sessions = [
      session("s1", "2026-01-01"),
      session("s2", "2026-01-03"),
      session("s3", "2026-01-05"),
      session("s4", "2026-01-07"),
      session("s5", "2026-01-09"),
    ];
    const records = [
      record({ sessionId: "s1", status: "present" }),
      record({ sessionId: "s2", status: "present" }),
      record({ sessionId: "s3", status: "absent" }),
      record({ sessionId: "s4", status: "present" }),
      record({ sessionId: "s5", status: "absent" }),
    ];
    // 3/5 = 60% against a 75% policy (deficit 15) plus a fresh 1-session
    // absence streak lands at exactly 74 — one point under the critical cutoff.
    expect(calculateRiskScore(records, sessions, 75)).toEqual({ score: 74, band: "risk" });
  });
});
