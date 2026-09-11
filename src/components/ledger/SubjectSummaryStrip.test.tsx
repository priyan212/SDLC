import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import SubjectSummaryStrip from "./SubjectSummaryStrip";
import type { AttendanceRecord, Policy, Subject } from "../../mock/types";

const subjects: Subject[] = [
  { id: "subj-1", code: "CS101", name: "Data Structures", facultyId: "faculty-1", minAttendancePercent: 75 },
];
const policies: Policy[] = [{ id: "p1", subjectId: "subj-1", minPercent: 75 }];

function record(status: AttendanceRecord["status"], id: string): AttendanceRecord {
  return {
    id, studentId: "student-1", sessionId: id, subjectId: "subj-1", status,
    recordedAt: "2026-01-01T09:00:00Z", recordedBy: "faculty-1", source: "faculty-entry",
  };
}

describe("SubjectSummaryStrip", () => {
  it("computes the displayed percentage from real records, not a hardcoded value", () => {
    const records = [record("present", "r1"), record("present", "r2"), record("absent", "r3")];
    render(<SubjectSummaryStrip subjects={subjects} records={records} policies={policies} />);
    // 2/3 = 66.7%
    expect(screen.getByTestId("summary-subj-1")).toHaveTextContent("66.7%");
    expect(screen.getByTestId("summary-subj-1")).toHaveTextContent(/below/i);
  });

  it("flags a subject as meeting policy once the percentage clears the minimum", () => {
    const records = [record("present", "r1"), record("present", "r2"), record("present", "r3")];
    render(<SubjectSummaryStrip subjects={subjects} records={records} policies={policies} />);
    expect(screen.getByTestId("summary-subj-1")).toHaveTextContent("100%");
    expect(screen.getByTestId("summary-subj-1")).toHaveTextContent(/meets/i);
  });
});
