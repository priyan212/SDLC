import { describe, expect, it } from "vitest";
import type {
  AttendanceRecord,
  ClassSession,
  Policy,
  Subject,
  User,
} from "../mock/types";
import { generateNotifications } from "./notifications";

const subject: Subject = {
  id: "subj-1",
  code: "CS101",
  name: "Data Structures",
  facultyId: "faculty-1",
  minAttendancePercent: 75,
};

const policy: Policy = { id: "policy-1", subjectId: "subj-1", minPercent: 75 };

function makeStudent(id: string, name = "Test Student"): User {
  return { id, name, role: "student", email: `${id}@campus.edu` };
}

function makeSessions(count: number, status: ClassSession["status"] = "past"): ClassSession[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `session-${i + 1}`,
    subjectId: subject.id,
    date: `2026-01-${String(i + 1).padStart(2, "0")}`,
    slot: "09:00",
    status,
  }));
}

function makeRecords(
  studentId: string,
  sessions: ClassSession[],
  statuses: AttendanceRecord["status"][],
): AttendanceRecord[] {
  return sessions.map((s, i) => ({
    id: `record-${studentId}-${s.id}`,
    studentId,
    sessionId: s.id,
    subjectId: subject.id,
    status: statuses[i],
    recordedAt: `${s.date}T09:00:00Z`,
    recordedBy: "faculty-1",
    source: "faculty-entry",
  }));
}

describe("generateNotifications", () => {
  it("returns an empty list for an empty dataset", () => {
    expect(
      generateNotifications({
        students: [],
        subjects: [],
        classSessions: [],
        attendanceRecords: [],
        policies: [],
      }),
    ).toEqual([]);
  });

  it("emits a threshold notification for a student in the risk/critical band", () => {
    const student = makeStudent("student-1");
    const sessions = makeSessions(10);
    // Mostly absent -> well below the 75% policy line.
    const records = makeRecords(student.id, sessions, Array(10).fill("absent"));

    const result = generateNotifications({
      students: [student],
      subjects: [subject],
      classSessions: sessions,
      attendanceRecords: records,
      policies: [policy],
    });

    const threshold = result.find((n) => n.kind === "threshold");
    expect(threshold).toBeDefined();
    expect(threshold?.studentId).toBe(student.id);
    expect(threshold?.subjectId).toBe(subject.id);
    expect(threshold?.message).toContain(student.name);
  });

  it("does not emit a threshold notification for a student in the safe band", () => {
    const student = makeStudent("student-1");
    const sessions = makeSessions(10);
    const records = makeRecords(student.id, sessions, Array(10).fill("present"));

    const result = generateNotifications({
      students: [student],
      subjects: [subject],
      classSessions: sessions,
      attendanceRecords: records,
      policies: [policy],
    });

    expect(result.find((n) => n.kind === "threshold")).toBeUndefined();
  });

  it("emits a forecast notification when there is a genuine recent decline", () => {
    const student = makeStudent("student-1");
    const sessions = makeSessions(12);
    // Present for the baseline, absent for the recent window -> a real decline.
    const statuses: AttendanceRecord["status"][] = [
      ...Array(6).fill("present"),
      ...Array(6).fill("absent"),
    ];
    const records = makeRecords(student.id, sessions, statuses);

    const result = generateNotifications({
      students: [student],
      subjects: [subject],
      classSessions: sessions,
      attendanceRecords: records,
      policies: [policy],
    });

    const forecast = result.find((n) => n.kind === "forecast");
    expect(forecast).toBeDefined();
    expect(forecast?.message).toMatch(/down \d+(\.\d+)? pts/);
  });

  it("does not emit a forecast notification when attendance is stable", () => {
    const student = makeStudent("student-1");
    const sessions = makeSessions(12);
    const records = makeRecords(student.id, sessions, Array(12).fill("present"));

    const result = generateNotifications({
      students: [student],
      subjects: [subject],
      classSessions: sessions,
      attendanceRecords: records,
      policies: [policy],
    });

    expect(result.find((n) => n.kind === "forecast")).toBeUndefined();
  });

  it("emits one system notification per cancelled session, with no studentId", () => {
    const cancelledSessions = makeSessions(2, "cancelled");
    const result = generateNotifications({
      students: [],
      subjects: [subject],
      classSessions: cancelledSessions,
      attendanceRecords: [],
      policies: [policy],
    });

    expect(result).toHaveLength(2);
    for (const n of result) {
      expect(n.kind).toBe("system");
      expect(n.studentId).toBeUndefined();
      expect(n.subjectId).toBe(subject.id);
    }
  });

  it("falls back to a 75% minimum when a subject has no matching policy", () => {
    const student = makeStudent("student-1");
    const sessions = makeSessions(10);
    const records = makeRecords(student.id, sessions, Array(10).fill("absent"));

    const result = generateNotifications({
      students: [student],
      subjects: [subject],
      classSessions: sessions,
      attendanceRecords: records,
      policies: [], // no policy at all
    });

    expect(result.find((n) => n.kind === "threshold")).toBeDefined();
  });

  it("sorts notifications newest first", () => {
    const early = makeStudent("student-early");
    const late = makeStudent("student-late");
    const earlySessions = makeSessions(10);
    const lateSessions: ClassSession[] = earlySessions.map((s, i) => ({
      ...s,
      id: `late-${s.id}`,
      date: `2026-02-${String(i + 1).padStart(2, "0")}`,
    }));

    const result = generateNotifications({
      students: [early, late],
      subjects: [subject],
      classSessions: [...earlySessions, ...lateSessions],
      attendanceRecords: [
        ...makeRecords(early.id, earlySessions, Array(10).fill("absent")),
        ...makeRecords(late.id, lateSessions, Array(10).fill("absent")),
      ],
      policies: [policy],
    });

    expect(result[0].studentId).toBe(late.id);
    expect(result[result.length - 1].studentId).toBe(early.id);
  });

  it("is deterministic across repeated calls with the same input", () => {
    const student = makeStudent("student-1");
    const sessions = makeSessions(10);
    const records = makeRecords(student.id, sessions, Array(10).fill("absent"));
    const input = {
      students: [student],
      subjects: [subject],
      classSessions: sessions,
      attendanceRecords: records,
      policies: [policy],
    };

    expect(generateNotifications(input)).toEqual(generateNotifications(input));
  });
});
