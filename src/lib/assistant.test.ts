import { describe, expect, it } from "vitest";
import type {
  AttendanceRecord,
  ClassSession,
  Policy,
  Subject,
  User,
} from "../mock/types";
import {
  answerConversationally,
  answerQuery,
  detectIntent,
  extractSessionCount,
  extractSubject,
  extractTargetPercent,
  extractWeekday,
  getDayPatternRows,
  getRecoveryRows,
  getSessionsRemainingRows,
  getStatusRows,
  getStreakRows,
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
const cs104: Subject = {
  id: "subj-cs104",
  code: "CS104",
  name: "Software Engineering",
  facultyId: "faculty-6",
  minAttendancePercent: 80,
};
const cs102: Subject = {
  id: "subj-cs102",
  code: "CS102",
  name: "Database Systems",
  facultyId: "faculty-2",
  minAttendancePercent: 75,
};
const cs103: Subject = {
  id: "subj-cs103",
  code: "CS103",
  name: "Operating Systems",
  facultyId: "faculty-3",
  minAttendancePercent: 75,
};

const policies: Policy[] = [
  { id: "policy-cs101", subjectId: cs101.id, minPercent: 75 },
  { id: "policy-ma101", subjectId: ma101.id, minPercent: 75 },
  { id: "policy-cs104", subjectId: cs104.id, minPercent: 80 },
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

  it("answers which subject is most at risk, ranked", () => {
    const answer = answerQuery("which subject am I most at risk in?", context);
    expect(answer.intent).toBe("worst-subject");
    expect(answer.statusRows).toHaveLength(2);
    // ma101 has only 1 present record (100%); cs101 has 8 present (100% too) —
    // both safe here, so just confirm the ranked-list shape of the summary.
    expect(answer.summary).toMatch(/most at-risk subject is/i);
  });
});

describe("extractSessionCount — informal quantities", () => {
  it("reads 'a couple of' as 2", () => {
    expect(extractSessionCount("skip a couple of classes")).toBe(2);
  });

  it("reads 'a few' as 3", () => {
    expect(extractSessionCount("miss a few sessions")).toBe(3);
  });
});

describe("extractSubject — by full name", () => {
  it("matches a subject by its full name when no code is present", () => {
    expect(extractSubject("what's my attendance in Data Structures", [cs101, ma101])?.id).toBe(
      cs101.id,
    );
  });
});

describe("extractSubject — single significant word fallback", () => {
  it("matches a subject by one distinctive word from its name", () => {
    expect(extractSubject("how many software classes left", [cs101, cs104])?.id).toBe(cs104.id);
  });

  it("does not guess when the word is shared by more than one subject", () => {
    // Both "Database Systems" and "Operating Systems" contain "systems" — ambiguous, so null.
    expect(extractSubject("how many systems classes left", [cs102, cs103])).toBeNull();
  });

  it("still prefers the full-name match over the single-word fallback", () => {
    expect(extractSubject("database systems attendance", [cs102, cs103])?.id).toBe(cs102.id);
  });

  it("ignores short, non-distinctive words", () => {
    // "and", "of" etc. are <= 3 chars and never used for matching.
    expect(extractSubject("how many classes left", [cs101, ma101])).toBeNull();
  });
});

describe("extractWeekday", () => {
  it("reads a singular weekday name", () => {
    expect(extractWeekday("should I skip Friday")).toBe(5);
  });

  it("reads a plural weekday name", () => {
    expect(extractWeekday("what about Mondays")).toBe(1);
  });

  it("returns null when no weekday is mentioned", () => {
    expect(extractWeekday("what's my attendance")).toBeNull();
  });
});

describe("detectIntent — expanded coverage", () => {
  it("routes a subject-comparison question to worst-subject even though it also says 'risk'", () => {
    expect(detectIntent("which subject am I most at risk in")).toBe("worst-subject");
  });

  it("routes a streak question to streak-check", () => {
    expect(detectIntent("what's my current streak")).toBe("streak-check");
  });

  it("routes a 'which day' question to day-pattern even though it also says 'miss'", () => {
    expect(detectIntent("which day do I miss the most")).toBe("day-pattern");
  });

  it("routes a weekday + skip verb to skip-projection (weekday-scoped)", () => {
    expect(detectIntent("should I skip Fridays")).toBe("skip-projection");
  });

  it("routes a bare weekday mention (no skip verb) to day-pattern", () => {
    expect(detectIntent("what's my attendance on Fridays")).toBe("day-pattern");
  });

  it("routes 'how many ... classes left' to sessions-remaining", () => {
    expect(detectIntent("how many software classes left")).toBe("sessions-remaining");
  });

  it("routes 'sessions remaining' to sessions-remaining", () => {
    expect(detectIntent("sessions remaining in CS101")).toBe("sessions-remaining");
  });

  it("still routes a percentage recovery question to recovery-target, not sessions-remaining", () => {
    expect(detectIntent("how many sessions do I need to reach 80%")).toBe("recovery-target");
  });
});

describe("getSessionsRemainingRows", () => {
  it("reports the number of upcoming sessions per subject", () => {
    const past = [pastSession(cs101, 1)];
    const upcoming = [upcomingSession(cs101, 1), upcomingSession(cs101, 2)];
    const sessions = [...past, ...upcoming];
    const records = past.map((s) => attendedRecord(cs101, s));

    const [row] = getSessionsRemainingRows(student, [cs101], sessions, records, policies, null);
    expect(row.upcomingAvailable).toBe(2);
  });

  it("reports zero when a subject has no upcoming sessions left", () => {
    const past = [pastSession(cs101, 1)];
    const records = past.map((s) => attendedRecord(cs101, s));

    const [row] = getSessionsRemainingRows(student, [cs101], past, records, policies, null);
    expect(row.upcomingAvailable).toBe(0);
  });
});

describe("answerQuery — sessions-remaining end-to-end", () => {
  it("answers the reported gap: 'how many software classes left'", () => {
    const past = [pastSession(cs104, 1)];
    const upcoming = [upcomingSession(cs104, 1), upcomingSession(cs104, 2), upcomingSession(cs104, 3)];
    const sessions = [...past, ...upcoming];
    const records = past.map((s) => attendedRecord(cs104, s));
    const context = { student, subjects: [cs101, cs104], sessions, records, policies };

    const answer = answerQuery("how many software classes left", context);

    expect(answer.intent).toBe("sessions-remaining");
    expect(answer.sessionsRemainingRows).toHaveLength(1);
    expect(answer.sessionsRemainingRows![0].subjectId).toBe(cs104.id);
    expect(answer.sessionsRemainingRows![0].upcomingAvailable).toBe(3);
    expect(answer.summary).toContain("CS104");
    expect(answer.summary).toContain("3");
  });
});

describe("getStreakRows", () => {
  it("reports the current streak length and direction", () => {
    const sessions = Array.from({ length: 5 }, (_, i) => pastSession(cs101, i + 1));
    const records: AttendanceRecord[] = sessions.map((s, i) => ({
      ...attendedRecord(cs101, s),
      status: i < 3 ? "absent" : "present", // most recent 2 are present -> present streak of 2
    }));
    const [row] = getStreakRows(student, [cs101], sessions, records, policies, null);
    expect(row.streakStatus).toBe("present");
    expect(row.streakLength).toBe(2);
  });
});

describe("getDayPatternRows", () => {
  it("aggregates day-of-week attendance across the student's own records", () => {
    // 2026-01-05 = Monday, 2026-01-09 = Friday (per the mock generator's semester anchor).
    const monday: ClassSession = { ...pastSession(cs101, 1), date: "2026-01-05" };
    const friday: ClassSession = { ...pastSession(cs101, 2), date: "2026-01-09" };
    const sessions = [monday, friday];
    const records: AttendanceRecord[] = [
      { ...attendedRecord(cs101, monday), status: "present" },
      { ...attendedRecord(cs101, friday), status: "absent" },
    ];
    const rows = getDayPatternRows(student, [cs101], sessions, records, null);
    expect(rows.find((r) => r.dayLabel === "Monday")?.percent).toBe(100);
    expect(rows.find((r) => r.dayLabel === "Friday")?.percent).toBe(0);
  });
});

describe("projectSkipImpact — weekday-scoped", () => {
  it("only counts sessions on the named weekday toward the skip, but recovery still considers every remaining day", () => {
    const monday1: ClassSession = { ...upcomingSession(cs101, 1), date: "2026-04-06" }; // Monday
    const friday1: ClassSession = { ...upcomingSession(cs101, 2), date: "2026-04-10" }; // Friday
    const friday2: ClassSession = { ...upcomingSession(cs101, 3), date: "2026-04-17" }; // Friday
    const past = Array.from({ length: 8 }, (_, i) => pastSession(cs101, i + 1));
    const sessions = [...past, monday1, friday1, friday2];
    const records = past.map((s) => attendedRecord(cs101, s));

    const fridayIndex = 5;
    const [row] = projectSkipImpact(
      student,
      [cs101],
      sessions,
      records,
      policies,
      1,
      null,
      fridayIndex,
    );

    expect(row.weekdayLabel).toBe("Friday");
    expect(row.upcomingAvailable).toBe(2); // 2 Fridays
    expect(row.sessionsAssumedSkipped).toBe(1); // only skip 1 of them
    expect(row.recoveryPoolAvailable).toBe(2); // Monday + the other Friday remain
  });
});

describe("answerConversationally", () => {
  const past = Array.from({ length: 8 }, (_, i) => pastSession(cs101, i + 1));
  const ma101Past = [pastSession(ma101, 1)];
  const sessions = [...past, ...ma101Past];
  const records: AttendanceRecord[] = [
    ...past.map((s) => attendedRecord(cs101, s)),
    attendedRecord(ma101, ma101Past[0]),
  ];
  const context = { student, subjects: [cs101, ma101], sessions, records, policies };

  it("carries the subject forward into a bare follow-up", () => {
    const first = answerConversationally("what's my attendance in CS101", context, null);
    expect(first.memory.subjectId).toBe(cs101.id);

    const second = answerConversationally("what about MA101?", context, first.memory);
    expect(second.answer.intent).toBe("current-status");
    expect(second.answer.statusRows).toHaveLength(1);
    expect(second.answer.statusRows![0].subjectId).toBe(ma101.id);
  });

  it("notes when a subject is inherited rather than named this turn", () => {
    const first = answerConversationally("what's my attendance in CS101", context, null);
    const second = answerConversationally("am I on a streak?", context, first.memory);
    expect(second.answer.intent).toBe("streak-check");
    expect(second.answer.contextNote).toMatch(/still talking about cs101/i);
    expect(second.answer.streakRows![0].subjectId).toBe(cs101.id);
  });

  it("carries the skip count forward across a subject switch", () => {
    const first = answerConversationally("can I skip 3 classes in CS101?", context, null);
    expect(first.memory.skipCount).toBe(3);

    const second = answerConversationally("what about MA101?", context, first.memory);
    expect(second.answer.intent).toBe("skip-projection");
    expect(second.answer.skipRows![0].sessionsAssumedSkipped).toBeLessThanOrEqual(3);
    expect(second.answer.assumptionNote).toBeUndefined();
  });

  it("resets to all subjects when the user asks for the overall picture", () => {
    const first = answerConversationally("what's my attendance in CS101", context, null);
    const second = answerConversationally("what's my attendance overall?", context, first.memory);
    expect(second.memory.subjectId).toBeNull();
    expect(second.answer.statusRows).toHaveLength(2);
    expect(second.answer.contextNote).toBeUndefined();
  });

  it("starts fresh with no memory on the first turn", () => {
    const { answer, memory } = answerConversationally("hello", context, null);
    expect(answer.intent).toBe("fallback");
    expect(memory.subjectId).toBeNull();
  });
});
