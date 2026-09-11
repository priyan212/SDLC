import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import LedgerTable, { buildLedgerRows } from "./LedgerTable";
import type { AttendanceRecord, ClassSession, Subject } from "../../mock/types";

const subject: Subject = {
  id: "subj-1", code: "CS101", name: "Data Structures", facultyId: "faculty-1", minAttendancePercent: 75,
};
const sessions: ClassSession[] = [
  { id: "s1", subjectId: "subj-1", date: "2026-01-01", slot: "09:00", status: "past" },
  { id: "s2", subjectId: "subj-1", date: "2026-01-03", slot: "09:00", status: "past" },
];
const records: AttendanceRecord[] = [
  {
    id: "r1", studentId: "student-1", sessionId: "s1", subjectId: "subj-1", status: "present",
    recordedAt: "2026-01-01T09:00:00Z", recordedBy: "faculty-1", source: "faculty-entry",
  },
  {
    id: "r2", studentId: "student-1", sessionId: "s2", subjectId: "subj-1", status: "absent",
    recordedAt: "2026-01-03T09:00:00Z", recordedBy: "faculty-1", source: "faculty-entry",
  },
];

describe("buildLedgerRows", () => {
  it("joins records with their session and subject, newest first", () => {
    const rows = buildLedgerRows(records, sessions, [subject]);
    expect(rows).toHaveLength(2);
    expect(rows[0].session.date).toBe("2026-01-03");
    expect(rows[0].subject.code).toBe("CS101");
  });

  it("drops records whose session or subject is missing (no fabricated rows)", () => {
    const orphanRecord: AttendanceRecord = {
      ...records[0],
      id: "r3",
      sessionId: "does-not-exist",
    };
    const rows = buildLedgerRows([orphanRecord], sessions, [subject]);
    expect(rows).toHaveLength(0);
  });
});

describe("LedgerTable", () => {
  it("shows an empty state when there are no rows", () => {
    render(<LedgerTable rows={[]} />);
    expect(screen.getByText(/no attendance records/i)).toBeInTheDocument();
  });

  it("renders a status pill and recorded-by info for each row", () => {
    const rows = buildLedgerRows(records, sessions, [subject]);
    render(<LedgerTable rows={rows} />);
    expect(screen.getAllByText("Present")).toHaveLength(2); // table row + card row (both rendered, one hidden responsively)
    expect(screen.getAllByText("Absent")).toHaveLength(2);
    expect(screen.getAllByText("Faculty entry")).toHaveLength(4);
  });
});
