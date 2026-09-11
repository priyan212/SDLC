import type { RiskScore } from "../../mock/types";

const LABELS: Record<RiskScore["band"], string> = {
  safe: "Safe",
  watch: "Watch",
  risk: "At risk",
  critical: "Critical",
};

const CLASSES: Record<RiskScore["band"], string> = {
  safe: "bg-[var(--color-success-soft)] text-[var(--color-success)]",
  watch: "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
  risk: "bg-[var(--color-risk-soft)] text-[var(--color-risk)]",
  critical: "bg-[var(--color-danger-soft)] text-[var(--color-danger)]",
};

export default function RiskBandPill({ band }: { band: RiskScore["band"] }) {
  return (
    <span
      data-band={band}
      className={`inline-flex items-center rounded-[var(--radius-pill)] px-[var(--space-xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium ${CLASSES[band]}`}
    >
      {LABELS[band]}
    </span>
  );
}
