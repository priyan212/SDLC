import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import FlaggedForReview, { type FlaggedRow } from "./FlaggedForReview";
import type { User } from "../../mock/types";

function student(id: string, name: string): User {
  return { id, name, role: "student", email: `${id}@campus.edu` };
}

describe("FlaggedForReview", () => {
  it("shows a calm empty state when nothing is flagged", () => {
    render(<FlaggedForReview rows={[]} />);
    expect(screen.getByText(/no notable recent changes/i)).toBeInTheDocument();
  });

  it("renders each flagged student's real baseline vs. recent percentages, with neutral framing", () => {
    const rows: FlaggedRow[] = [
      {
        student: student("s1", "Kabir Rao"),
        anomaly: {
          recentPercent: 20,
          baselinePercent: 90,
          delta: 70,
          recentSessionCount: 6,
          baselineSessionCount: 12,
        },
      },
    ];
    render(<FlaggedForReview rows={rows} />);
    expect(screen.getByTestId("flag-s1")).toHaveTextContent("Kabir Rao");
    expect(screen.getByTestId("flag-s1")).toHaveTextContent("20%");
    expect(screen.getByTestId("flag-s1")).toHaveTextContent("90%");
    expect(screen.getByTestId("flag-s1")).toHaveTextContent("Worth a check-in");
    // Never use accusatory language.
    const text = screen.getByTestId("flag-s1").textContent ?? "";
    expect(text).not.toMatch(/skip|cheat|suspicious|problem|fail/i);
  });
});
