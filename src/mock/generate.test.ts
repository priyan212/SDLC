import { describe, expect, it } from "vitest";
import { generateDataset } from "./generate";
import { calculatePercentage } from "../lib/attendance-calculations";

describe("generateDataset", () => {
  const data = generateDataset();

  it("produces 60 students across 2 cohorts and 6 subjects", () => {
    expect(data.students).toHaveLength(60);
    expect(data.subjects).toHaveLength(6);
  });

  it("gives every subject a matching policy", () => {
    expect(data.policies).toHaveLength(data.subjects.length);
    for (const subject of data.subjects) {
      const policy = data.policies.find((p) => p.subjectId === subject.id);
      expect(policy?.minPercent).toBe(subject.minAttendancePercent);
    }
  });

  it("generates a full-semester session count per subject, split past/upcoming/cancelled", () => {
    for (const subject of data.subjects) {
      const sessions = data.classSessions.filter((s) => s.subjectId === subject.id);
      expect(sessions.length).toBeGreaterThanOrEqual(24);
      expect(sessions.length).toBeLessThanOrEqual(45);

      const past = sessions.filter((s) => s.status === "past").length;
      const upcoming = sessions.filter((s) => s.status === "upcoming").length;
      const cancelled = sessions.filter((s) => s.status === "cancelled").length;
      expect(past + upcoming + cancelled).toBe(sessions.length);
      expect(past).toBeGreaterThan(0);
      expect(upcoming).toBeGreaterThan(0);
    }
  });

  it("creates an attendance record for every student x past-session pair (excluding cancelled)", () => {
    const pastSessionCount = data.classSessions.filter((s) => s.status === "past").length;
    expect(data.attendanceRecords).toHaveLength(pastSessionCount * data.students.length);
  });

  it("creates no attendance records for upcoming or cancelled sessions", () => {
    const nonPastSessionIds = new Set(
      data.classSessions.filter((s) => s.status !== "past").map((s) => s.id),
    );
    const leaked = data.attendanceRecords.filter((r) => nonPastSessionIds.has(r.sessionId));
    expect(leaked).toHaveLength(0);
  });

  it("spreads student attendance rates across the full spectrum, not uniformly", () => {
    const percentages = data.students.map((student) => {
      const records = data.attendanceRecords.filter((r) => r.studentId === student.id);
      return calculatePercentage(records);
    });

    const above90 = percentages.filter((p) => p >= 90).length;
    const nearPolicyLine = percentages.filter((p) => p >= 65 && p < 85).length;
    const belowRisk = percentages.filter((p) => p < 65).length;

    expect(above90).toBeGreaterThan(0);
    expect(nearPolicyLine).toBeGreaterThan(0);
    expect(belowRisk).toBeGreaterThan(0);
  });

  it("picks a currentUser that exists in the student list", () => {
    expect(data.students.some((s) => s.id === data.currentUserId)).toBe(true);
  });
});
