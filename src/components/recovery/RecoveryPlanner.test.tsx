import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RecoveryPlanner from "./RecoveryPlanner";
import type { AttendanceRecord, ClassSession } from "../../mock/types";

const studentId = "student-test";
const subjectId = "subj-test";

function record(id: string, status: AttendanceRecord["status"]): AttendanceRecord {
  return {
    id: `r-${id}`,
    studentId,
    sessionId: id,
    subjectId,
    status,
    recordedAt: "2026-01-01T09:00:00Z",
    recordedBy: "faculty-1",
    source: "faculty-entry",
  };
}

function upcomingSessions(count: number): ClassSession[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `upcoming-${i}`,
    subjectId,
    date: `2026-03-0${i + 1}`,
    slot: "09:00",
    status: "upcoming",
  }));
}

/** Past records paired with matching ClassSession objects, so streak/risk-band calculations
 * (which need to resolve each record's session date) have something to resolve against. */
function pastRecordsWithSessions(
  statuses: AttendanceRecord["status"][],
): { records: AttendanceRecord[]; sessions: ClassSession[] } {
  const sessions: ClassSession[] = statuses.map((_, i) => ({
    id: `past-${i}`,
    subjectId,
    date: `2026-01-${String(i + 1).padStart(2, "0")}`,
    slot: "09:00",
    status: "past",
  }));
  const records: AttendanceRecord[] = statuses.map((status, i) => ({
    id: `r-past-${i}`,
    studentId,
    sessionId: `past-${i}`,
    subjectId,
    status,
    recordedAt: `${sessions[i].date}T09:00:00Z`,
    recordedBy: "faculty-1",
    source: "faculty-entry",
  }));
  return { records, sessions };
}

describe("RecoveryPlanner", () => {
  it("shows the already-met message when even missing every upcoming session keeps the target cleared", () => {
    // 9/10 = 90% now; missing both upcoming sessions still lands at 9/12 = 75%.
    const pastRecords = [
      ...Array.from({ length: 9 }, (_, i) => record(`present-${i}`, "present")),
      record("absent-1", "absent"),
    ];
    render(
      <RecoveryPlanner
        pastRecords={pastRecords}
        sessions={upcomingSessions(2)}
        defaultTargetPercent={75}
      />,
    );
    expect(screen.getByTestId("recovery-message")).toHaveTextContent(/already meet/i);
  });

  it("shows the unreachable message when the target can't be hit even attending every upcoming session", () => {
    const pastRecords = [record("p1", "present"), record("p2", "absent"), record("p3", "absent")];
    render(
      <RecoveryPlanner
        pastRecords={pastRecords}
        sessions={upcomingSessions(4)}
        defaultTargetPercent={75}
      />,
    );
    // 1/3 now; attending all 4 upcoming only reaches 5/7 ≈ 71.4%, short of 75%.
    expect(screen.getByTestId("recovery-message")).toHaveTextContent(/not reachable/i);
  });

  it("recalculates instantly when the target input changes", async () => {
    const user = userEvent.setup();
    const pastRecords = [record("p1", "present"), record("p2", "absent")];
    render(
      <RecoveryPlanner
        pastRecords={pastRecords}
        sessions={upcomingSessions(2)}
        defaultTargetPercent={75}
      />,
    );
    // 1/2 = 50% now, 2 upcoming -> max possible (1+2)/4 = 75%, so 75% target needs both.
    expect(screen.getByTestId("recovery-message")).toHaveTextContent(/attend at least 2/i);

    const input = screen.getByLabelText(/target attendance percentage/i);
    await user.clear(input);
    await user.type(input, "50");

    // Lowering the target to 50% now needs only 1 of the 2 upcoming sessions.
    expect(screen.getByTestId("recovery-message")).toHaveTextContent(/attend at least 1/i);
  });

  it("shows a distinct message when there are no upcoming sessions", () => {
    const pastRecords = [record("p1", "absent")];
    render(
      <RecoveryPlanner pastRecords={pastRecords} sessions={[]} defaultTargetPercent={75} />,
    );
    expect(screen.getByTestId("recovery-message")).toHaveTextContent(/nothing left to recover/i);
  });

  it("shows the current risk band alongside the percentage", () => {
    const { records, sessions } = pastRecordsWithSessions(Array(10).fill("present"));
    render(
      <RecoveryPlanner
        pastRecords={records}
        sessions={[...sessions, ...upcomingSessions(2)]}
        defaultTargetPercent={75}
      />,
    );
    expect(screen.getByTestId("recovery-standing")).toHaveTextContent(/safe/i);
  });

  it("shows the current streak", () => {
    // Most recent 3 sessions present -> a 3-session present streak.
    const { records, sessions } = pastRecordsWithSessions([
      "absent",
      "absent",
      "present",
      "present",
      "present",
    ]);
    render(
      <RecoveryPlanner
        pastRecords={records}
        sessions={[...sessions, ...upcomingSessions(2)]}
        defaultTargetPercent={75}
      />,
    );
    expect(screen.getByTestId("recovery-standing")).toHaveTextContent(/3 present streak/i);
  });

  it("renders a progress bar reflecting the current percentage and target", () => {
    const pastRecords = [record("p1", "present"), record("p2", "absent")];
    render(
      <RecoveryPlanner
        pastRecords={pastRecords}
        sessions={upcomingSessions(2)}
        defaultTargetPercent={75}
      />,
    );
    expect(screen.getByTestId("recovery-progress-bar")).toHaveTextContent(/target 75%/i);
  });

  it("shows a milestone table with the policy minimum flagged and common targets listed", () => {
    const pastRecords = [record("p1", "present"), record("p2", "absent")];
    render(
      <RecoveryPlanner
        pastRecords={pastRecords}
        sessions={upcomingSessions(4)}
        defaultTargetPercent={75}
      />,
    );
    const milestones = screen.getByTestId("recovery-milestones");
    expect(milestones).toHaveTextContent(/75%/);
    expect(milestones).toHaveTextContent(/policy minimum/i);
    expect(milestones).toHaveTextContent(/80%/);
    expect(milestones).toHaveTextContent(/90%/);
    expect(milestones).toHaveTextContent(/100%/);
  });

  it("hides the milestone table when there are no upcoming sessions", () => {
    const pastRecords = [record("p1", "absent")];
    render(<RecoveryPlanner pastRecords={pastRecords} sessions={[]} defaultTargetPercent={75} />);
    expect(screen.queryByTestId("recovery-milestones")).not.toBeInTheDocument();
  });
});
