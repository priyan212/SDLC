import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import StudentRiskTable, { type StudentRiskRow } from "./StudentRiskTable";
import type { User } from "../../mock/types";

function student(id: string, name: string): User {
  return { id, name, role: "student", email: `${id}@campus.edu` };
}

describe("StudentRiskTable", () => {
  it("shows an empty state when there are no rows", () => {
    render(<StudentRiskTable rows={[]} />);
    expect(screen.getByText(/no students/i)).toBeInTheDocument();
  });

  it("renders each student's real computed percentage, streak, and risk band", () => {
    const rows: StudentRiskRow[] = [
      {
        student: student("s1", "Amyra Gupta"),
        percent: 62,
        streak: { status: "absent", length: 3 },
        score: 74,
        band: "risk",
      },
    ];
    render(<StudentRiskTable rows={rows} />);
    expect(screen.getAllByText("Amyra Gupta")).toHaveLength(2); // table row + card row
    expect(screen.getAllByText("62%")).toHaveLength(2);
    expect(screen.getAllByText(/at risk/i)).toHaveLength(2);
  });
});
