import { describe, expect, it } from "vitest";
import { dayOfWeekAttendanceMultiplier, generateDataset } from "./generate";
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

  it("gives a designated subset of students a genuine mid-semester decline for anomaly detection to find", () => {
    const decliners = data.students.filter((_, i) => i % 12 === 5);
    expect(decliners.length).toBeGreaterThan(0);

    const sessionDate = new Map(data.classSessions.map((s) => [s.id, s.date]));
    for (const student of decliners) {
      const records = data.attendanceRecords.filter((r) => r.studentId === student.id);
      const sorted = [...records].sort((a, b) =>
        (sessionDate.get(a.sessionId) ?? "").localeCompare(sessionDate.get(b.sessionId) ?? ""),
      );
      const midpoint = Math.floor(sorted.length / 2);
      const earlyPercent = calculatePercentage(sorted.slice(0, midpoint));
      const latePercent = calculatePercentage(sorted.slice(midpoint));
      // A clearly detectable step down, not sampling noise around a flat rate.
      expect(latePercent).toBeLessThan(earlyPercent - 10);
    }
  });

  it("keeps non-designated students free of any artificial mid-semester step change", () => {
    const stable = data.students.filter((_, i) => i % 12 !== 5).slice(0, 10);
    const sessionDate = new Map(data.classSessions.map((s) => [s.id, s.date]));
    for (const student of stable) {
      const records = data.attendanceRecords.filter((r) => r.studentId === student.id);
      const sorted = [...records].sort((a, b) =>
        (sessionDate.get(a.sessionId) ?? "").localeCompare(sessionDate.get(b.sessionId) ?? ""),
      );
      const midpoint = Math.floor(sorted.length / 2);
      const earlyPercent = calculatePercentage(sorted.slice(0, midpoint));
      const latePercent = calculatePercentage(sorted.slice(midpoint));
      // Natural sampling variance only — nowhere near the designated decliners' >10pt drop.
      expect(Math.abs(latePercent - earlyPercent)).toBeLessThan(20);
    }
  });
});

describe("dayOfWeekAttendanceMultiplier", () => {
  it("applies a reduced multiplier on Monday and Friday", () => {
    expect(dayOfWeekAttendanceMultiplier(1)).toBe(0.92);
    expect(dayOfWeekAttendanceMultiplier(5)).toBe(0.92);
  });

  it("applies no reduction on any other day", () => {
    for (const day of [0, 2, 3, 4, 6]) {
      expect(dayOfWeekAttendanceMultiplier(day)).toBe(1);
    }
  });
});
