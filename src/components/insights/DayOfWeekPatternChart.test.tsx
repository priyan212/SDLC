import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import DayOfWeekPatternChart from "./DayOfWeekPatternChart";
import type { DayOfWeekPatternEntry } from "../../lib/attendance-calculations";

describe("DayOfWeekPatternChart", () => {
  it("shows an empty state when there is no pattern data", () => {
    render(<DayOfWeekPatternChart pattern={[]} />);
    expect(screen.getByText(/no sessions yet/i)).toBeInTheDocument();
  });

  it("renders one bar per real day the subject meets on, with its own percentage", () => {
    const pattern: DayOfWeekPatternEntry[] = [
      { dayOfWeek: 1, dayLabel: "Monday", percent: 62, sessionCount: 9 },
      { dayOfWeek: 3, dayLabel: "Wednesday", percent: 88, sessionCount: 9 },
    ];
    render(<DayOfWeekPatternChart pattern={pattern} />);
    expect(screen.getByTestId("day-bar-1")).toHaveTextContent("Monday");
    expect(screen.getByTestId("day-bar-1")).toHaveTextContent("62%");
    expect(screen.getByTestId("day-bar-3")).toHaveTextContent("Wednesday");
    expect(screen.getByTestId("day-bar-3")).toHaveTextContent("88%");
  });
});
