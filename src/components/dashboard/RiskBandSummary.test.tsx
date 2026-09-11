import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import RiskBandSummary from "./RiskBandSummary";

describe("RiskBandSummary", () => {
  it("counts each band from the real per-student bands passed in, not a hardcoded split", () => {
    const bands: Array<"safe" | "watch" | "risk" | "critical"> = [
      "safe",
      "safe",
      "watch",
      "critical",
    ];
    render(<RiskBandSummary bands={bands} />);
    expect(screen.getByTestId("band-count-safe")).toHaveTextContent("2");
    expect(screen.getByTestId("band-count-watch")).toHaveTextContent("1");
    expect(screen.getByTestId("band-count-risk")).toHaveTextContent("0");
    expect(screen.getByTestId("band-count-critical")).toHaveTextContent("1");
  });

  it("renders all four bands with a zero count when none of a band is present", () => {
    render(<RiskBandSummary bands={["safe"]} />);
    expect(screen.getByTestId("band-count-watch")).toHaveTextContent("0");
    expect(screen.getByTestId("band-count-risk")).toHaveTextContent("0");
    expect(screen.getByTestId("band-count-critical")).toHaveTextContent("0");
  });
});
