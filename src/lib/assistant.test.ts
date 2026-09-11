import { describe, expect, it } from "vitest";
import type {
  AttendanceRecord,
  ClassSession,
  Policy,
  Subject,
  User,
} from "../mock/types";
import {
  answerQuery,
  detectIntent,
  extractSessionCount,
  extractSubject,
  extractTargetPercent,
  getRecoveryRows,
  getStatusRows,
  projectSkipImpact,
} from "./assistant";

const student: User = {
  id: "student-1",
  name: "Priya Rao",
  role: "student",
  email: "priya.rao@campus.edu",
};

const cs101: Subject = {
  id: "subj-cs101",
  code: "CS101",
  name: "Data Structures",
  facultyId: "faculty-1",
  minAttendancePercent: 75,
};
const ma101: Subject = {
  id: "subj-ma101",
  code: "MA101",
  name: "Discrete Mathematics",
  facultyId: "faculty-2",
  minAttendancePercent: 75,
};

const policies: Policy[] = [
  { id: "policy-cs101", subjectId: cs101.id, minPercent: 75 },
  { id: "policy-ma101", subjectId: ma101.id, minPercent: 75 },
];

function pastSession(subject: Subject, n: number): ClassSession {
  return {
    id: `${subject.id}-past-${n}`,
    subjectId: subject.id,
    date: `2026-01-${String(n).padStart(2, "0")}`,
    slot: "09:00",
    status: "past",
  };
}

function upcomingSession(subject: Subject, n: number): ClassSession {
  return {
    id: `${subject.id}-upcoming-${n}`,
    subjectId: subject.id,
    date: `2026-04-${String(n).padStart(2, "0")}`,
    slot: "09:00",
    status: "upcoming",
  };
}

function attendedRecord(subject: Subject, session: ClassSession): AttendanceRecord {
  return {
    id: `record-${session.id}`,
    studentId: student.id,
    sessionId: session.id,
    subjectId: subject.id,
    status: "present",
    recordedAt: `${session.date}T09:00:00Z`,
    recordedBy: subject.facultyId,
    source: "faculty-entry",
  };
}

describe("extractSessionCount", () => {
  it("reads a digit next to a unit word", () => {
    expect(extractSessionCount("skip 3 classes")).toBe(3);
  });

  it("reads a spelled-out number next to a unit word", () => {
    expect(extractSessionCount("I'm planning to skip two days of college")).toBe(2);
  });

  it("reads a double-digit number", () => {
    expect(extractSessionCount("miss ten sessions")).toBe(10);
  });

  it("does not mistake a bare ordinal for a count", () => {
    expect(extractSessionCount("my birthday is on the 6th, can I skip class")).toBeNull();
  });

  it("returns null when no number is present at all", () => {
    expect(extractSessionCount("can I skip a class")).toBeNull();
  });
});

describe("extractTargetPercent", () => {
  it("reads a percentage directly", () => {
    expect(extractTargetPercent("how many sessions to reach 80%")).toBe(80);
  });

  it("reads a percentage with a space before the sign", () => {
    expect(extractTargetPercent("get to 90 % attendance")).toBe(90);
  });

  it("returns null when no percentage is present", () => {
    expect(extractTargetPercent("what's my attendance")).toBeNull();
  });

  it("rejects an out-of-range percentage", () => {
    expect(extractTargetPercent("reach 150%")).toBeNull();
  });
});

describe("extractSubject", () => {
  const subjects = [cs101, ma101];

  it("matches a subject code case-insensitively", () => {
    expect(extractSubject("what's my attendance in cs101", subjects)?.id).toBe(cs101.id);
  });

  it("returns null when no code is mentioned", () => {
    expect(extractSubject("what's my attendance", subjects)).toBeNull();
  });
});

describe("detectIntent", () => {
  it("routes the worked example (skip + risk language) to skip-projection", () => {
    expect(
      detectIntent(
        "I have my birthday on 6th, I am planning to skip two days college, would I still be able to manage attendance later on, it is a risky decision",
      ),
    ).toBe("skip-projection");
  });

  it("routes a percentage recovery question to recovery-target", () => {
    expect(detectIntent("how many sessions do I need to reach 80%")).toBe("recovery-target");
  });

  it("routes a plain risk question to risk-check", () => {
    expect(detectIntent("am I at risk in CS101")).toBe("risk-check");
  });

  it("routes a plain status question to current-status", () => {
    expect(detectIntent("what's my attendance")).toBe("current-status");
  });

  it("falls back on an unrecognized query", () => {
    expect(detectIntent("hello there")).toBe("fallback");
  });
});

describe("getStatusRows", () => {
  it("reports current percent and band per subject", () => {
    const sessions = [pastSession(cs101, 1), pastSession(cs101, 2)];
    const records = [attendedRecord(cs101, sessions[0]), attendedRecord(cs101, sessions[1])];
    const rows = getStatusRows(student, [cs101], sessions, records, policies, null);
    expect(rows).toHaveLength(1);
    expect(rows[0].currentPercent).toBe(100);
    expect(rows[0].band).toBe("safe");
  });
});

describe("projectSkipImpact", () => {
  it("projects a lower percentage and recovery need after skipping upcoming sessions", () => {
    const past = Array.from({ length: 8 }, (_, i) => pastSession(cs101, i + 1));
    const upcoming = Array.from({ length: 4 }, (_, i) => upcomingSession(cs101, i + 1));
    const sessions = [...past, ...upcoming];
    const records = past.map((s) => attendedRecord(cs101, s)); // 100% so far

    const [row] = projectSkipImpact(student, [cs101], sessions, records, policies, 2, null);

    expect(row.upcomingAvailable).toBe(4);
    expect(row.sessionsAssumedSkipped).toBe(2);
    // 8 attended out of 8 + 2 (remaining 2 upcoming assumed attended) = 10/12
    expect(row.projectedPercentAfterSkip).toBeCloseTo((10 / 12) * 100, 1);
    // Combined record after the 2 skips is 8/10 (80%); with 2 sessions still
    // remaining the final total is 12, so 1 of those 2 must still be attended
    // to keep the 75% floor (9 of 12) — sessionsNeededForTarget assumes the
    // worst case (not-yet-decided sessions count against you) by design.
    expect(row.sessionsNeededToRecover).toBe(1);
    expect(row.recoveryAchievable).toBe(true);
  });

  it("caps the skip count at the number of upcoming sessions actually available", () => {
    const past = [pastSession(cs101, 1)];
    const upcoming = [upcomingSession(cs101, 1)];
    const sessions = [...past, ...upcoming];
    const records = past.map((s) => attendedRecord(cs101, s));

    const [row] = projectSkipImpact(student, [cs101], sessions, records, policies, 5, null);

    expect(row.upcomingAvailable).toBe(1);
    expect(row.sessionsAssumedSkipped).toBe(1);
  });

  it("flags an unrecoverable projection when even attending everything else isn't enough", () => {
    // Already failing badly, with only one upcoming session left.
    const past = Array.from({ length: 10 }, (_, i) => pastSession(cs101, i + 1));
    const upcoming = [upcomingSession(cs101, 1)];
    const sessions = [...past, ...upcoming];
    const records: AttendanceRecord[] = past.map((s, i) => ({
      ...attendedRecord(cs101, s),
      status: i < 2 ? "present" : "absent",
    }));

    const [row] = projectSkipImpact(student, [cs101], sessions, records, policies, 1, null);

    expect(row.sessionsAssumedSkipped).toBe(1);
    expect(row.recoveryAchievable).toBe(false);
  });

  it("handles a subject with no upcoming sessions left without crashing", () => {
    const past = [pastSession(cs101, 1)];
    const sessions = [...past];
    const records = past.map((s) => attendedRecord(cs101, s));

    const [row] = projectSkipImpact(student, [cs101], sessions, records, policies, 2, null);

    expect(row.upcomingAvailable).toBe(0);
    expect(row.sessionsAssumedSkipped).toBe(0);
  });
});

describe("getRecoveryRows", () => {
  it("computes sessions needed to reach an explicit target", () => {
    const past = Array.from({ length: 4 }, (_, i) => pastSession(cs101, i + 1));
    const upcoming = Array.from({ length: 4 }, (_, i) => upcomingSession(cs101, i + 1));
    const sessions = [...past, ...upcoming];
    const records: AttendanceRecord[] = past.map((s, i) => ({
      ...attendedRecord(cs101, s),
      status: i < 2 ? "present" : "absent", // 50% so far
    }));

    const [row] = getRecoveryRows(student, [cs101], sessions, records, policies, 80, null);
    expect(row.targetPercent).toBe(80);
    expect(row.sessionsNeeded).toBeGreaterThan(0);
  });

  it("falls back to the subject's own policy minimum when no target is given", () => {
    const sessions = [pastSession(cs101, 1)];
    const records = [attendedRecord(cs101, sessions[0])];
    const [row] = getRecoveryRows(student, [cs101], sessions, records, policies, null, null);
    expect(row.targetPercent).toBe(75);
  });
});

describe("answerQuery", () => {
  const past = Array.from({ length: 10 }, (_, i) => pastSession(cs101, i + 1));
  const upcoming = Array.from({ length: 4 }, (_, i) => upcomingSession(cs101, i + 1));
  const sessions = [...past, ...upcoming, ...[pastSession(ma101, 1)]];
  const records: AttendanceRecord[] = [
    ...past.map((s) => attendedRecord(cs101, s)),
    attendedRecord(ma101, pastSession(ma101, 1)),
  ];
  const context = { student, subjects: [cs101, ma101], sessions, records, policies };

  it("answers the worked example end-to-end with grounded stats, not invented ones", () => {
    const answer = answerQuery(
      "I have my birthday on 6th, I am planning to skip two days college, would I still be able to manage attendance later on, it is a risky decision",
      context,
    );

    expect(answer.intent).toBe("skip-projection");
    expect(answer.skipRows).toBeDefined();
    const row = answer.skipRows!.find((r) => r.subjectId === cs101.id)!;
    expect(row.sessionsAssumedSkipped).toBe(2);
    expect(answer.assumptionNote).toBeUndefined();
    expect(answer.summary).toContain("2 sessions");
    expect(answer.summary).toContain(String(row.projectedPercentAfterSkip));
  });

  it("assumes 1 session and notes it when no count is given", () => {
    const answer = answerQuery("can I skip class and still be safe", context);
    expect(answer.skipRows!.find((r) => r.subjectId === cs101.id)!.sessionsAssumedSkipped).toBe(1);
    expect(answer.assumptionNote).toMatch(/assuming 1 session/i);
  });

  it("scopes to a named subject", () => {
    const answer = answerQuery("can I skip 1 class in MA101", context);
    expect(answer.skipRows).toHaveLength(1);
    expect(answer.skipRows![0].subjectId).toBe(ma101.id);
  });

  it("answers a plain status question", () => {
    const answer = answerQuery("what's my attendance", context);
    expect(answer.intent).toBe("current-status");
    expect(answer.statusRows).toHaveLength(2);
  });

  it("answers a recovery-target question", () => {
    const answer = answerQuery("how many sessions do I need to reach 90%", context);
    expect(answer.intent).toBe("recovery-target");
    expect(answer.recoveryRows!.every((r) => r.targetPercent === 90)).toBe(true);
  });

  it("gives a grounded fallback (not a generic error) for an unparseable query", () => {
    const answer = answerQuery("hello there", context);
    expect(answer.intent).toBe("fallback");
    expect(answer.statusRows).toBeDefined();
    expect(answer.summary.length).toBeGreaterThan(0);
  });
});
