import type { RiskScore } from "../../mock/types";

const BAND_ORDER: RiskScore["band"][] = ["safe", "watch", "risk", "critical"];

const LABELS: Record<RiskScore["band"], string> = {
  safe: "Safe",
  watch: "Watch",
  risk: "At risk",
  critical: "Critical",
};

const TEXT_CLASSES: Record<RiskScore["band"], string> = {
  safe: "text-[var(--color-success)]",
  watch: "text-[var(--color-warning)]",
  risk: "text-[var(--color-risk)]",
  critical: "text-[var(--color-danger)]",
};

interface Props {
  bands: RiskScore["band"][];
}

export default function RiskBandSummary({ bands }: Props) {
  const counts = bands.reduce(
    (acc, band) => {
      acc[band]++;
      return acc;
    },
    { safe: 0, watch: 0, risk: 0, critical: 0 } as Record<RiskScore["band"], number>,
  );

  return (
    <div
      role="list"
      aria-label="Cohort risk band summary"
      className="grid grid-cols-2 gap-[var(--space-sm)] sm:grid-cols-4"
    >
      {BAND_ORDER.map((band) => (
        <div
          key={band}
          role="listitem"
          data-testid={`band-count-${band}`}
          className="rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-md)]"
        >
          <div className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
            {LABELS[band]}
          </div>
          <div
            className={`font-[var(--font-outlier)] text-[length:var(--text-2xl)] font-bold ${TEXT_CLASSES[band]}`}
          >
            {counts[band]}
          </div>
        </div>
      ))}
    </div>
  );
}
