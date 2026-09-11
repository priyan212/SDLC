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
        upcomingSessions={upcomingSessions(2)}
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
        upcomingSessions={upcomingSessions(4)}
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
        upcomingSessions={upcomingSessions(2)}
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
      <RecoveryPlanner pastRecords={pastRecords} upcomingSessions={[]} defaultTargetPercent={75} />,
    );
    expect(screen.getByTestId("recovery-message")).toHaveTextContent(/nothing left to recover/i);
  });
});
