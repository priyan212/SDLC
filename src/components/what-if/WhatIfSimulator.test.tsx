import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WhatIfSimulator from "./WhatIfSimulator";
import type { AttendanceRecord, ClassSession } from "../../mock/types";

const studentId = "student-test";
const subjectId = "subj-test";

function makeSessions(): ClassSession[] {
  return [
    { id: "past-1", subjectId, date: "2026-01-01", slot: "09:00", status: "past" },
    { id: "past-2", subjectId, date: "2026-01-03", slot: "09:00", status: "past" },
    { id: "cancelled-1", subjectId, date: "2026-01-05", slot: "09:00", status: "cancelled" },
    { id: "upcoming-1", subjectId, date: "2026-03-01", slot: "09:00", status: "upcoming" },
    { id: "upcoming-2", subjectId, date: "2026-03-03", slot: "09:00", status: "upcoming" },
  ];
}

function makePastRecords(): AttendanceRecord[] {
  return [
    {
      id: "r1", studentId, sessionId: "past-1", subjectId, status: "present",
      recordedAt: "2026-01-01T09:00:00Z", recordedBy: "faculty-1", source: "faculty-entry",
    },
    {
      id: "r2", studentId, sessionId: "past-2", subjectId, status: "absent",
      recordedAt: "2026-01-03T09:00:00Z", recordedBy: "faculty-1", source: "faculty-entry",
    },
  ];
}

describe("WhatIfSimulator", () => {
  it("defaults every upcoming session to present and projects accordingly", () => {
    render(
      <WhatIfSimulator
        studentId={studentId}
        sessions={makeSessions()}
        pastRecords={makePastRecords()}
        minPercent={75}
      />,
    );
    // past: 1/2 = 50%, + 2 upcoming defaulted present = 3/4 = 75%
    expect(screen.getByTestId("projected-percent")).toHaveTextContent("75%");
  });

  it("updates the projection instantly when a session is toggled to absent", async () => {
    const user = userEvent.setup();
    render(
      <WhatIfSimulator
        studentId={studentId}
        sessions={makeSessions()}
        pastRecords={makePastRecords()}
        minPercent={75}
      />,
    );

    const toggle = screen.getByRole("switch", { name: /mark 2026-03-01 session as absent/i });
    await user.click(toggle);

    // 1 attended past + 1 present upcoming = 2/4 = 50%
    expect(screen.getByTestId("projected-percent")).toHaveTextContent("50%");
    expect(screen.getByTestId("policy-badge")).toHaveTextContent(/below/i);
  });

  it("resets all toggles when the reset button is clicked", async () => {
    const user = userEvent.setup();
    render(
      <WhatIfSimulator
        studentId={studentId}
        sessions={makeSessions()}
        pastRecords={makePastRecords()}
        minPercent={75}
      />,
    );

    await user.click(screen.getByRole("switch", { name: /mark 2026-03-01 session as absent/i }));
    expect(screen.getByTestId("projected-percent")).toHaveTextContent("50%");

    await user.click(screen.getByRole("button", { name: /reset simulation/i }));
    expect(screen.getByTestId("projected-percent")).toHaveTextContent("75%");
  });

  it("does not render toggle switches for past or cancelled sessions", () => {
    render(
      <WhatIfSimulator
        studentId={studentId}
        sessions={makeSessions()}
        pastRecords={makePastRecords()}
        minPercent={75}
      />,
    );
    // Only the 2 upcoming sessions should have interactive switches.
    expect(screen.getAllByRole("switch")).toHaveLength(2);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
  });

  it("remounts with fresh state when given a new key (subject switch)", () => {
    const { rerender } = render(
      <WhatIfSimulator
        key="a"
        studentId={studentId}
        sessions={makeSessions()}
        pastRecords={makePastRecords()}
        minPercent={75}
      />,
    );
    expect(screen.getByTestId("projected-percent")).toHaveTextContent("75%");

    rerender(
      <WhatIfSimulator
        key="b"
        studentId={studentId}
        sessions={makeSessions()}
        pastRecords={[]}
        minPercent={75}
      />,
    );
    // Fresh subject with no past records, 2 upcoming defaulted present = 100%
    expect(screen.getByTestId("projected-percent")).toHaveTextContent("100%");
  });
});
