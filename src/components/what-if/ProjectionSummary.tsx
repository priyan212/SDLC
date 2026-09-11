interface Props {
  currentPercent: number;
  projectedPercent: number;
  minPercent: number;
}

export default function ProjectionSummary({
  currentPercent,
  projectedPercent,
  minPercent,
}: Props) {
  const meetsPolicy = projectedPercent >= minPercent;

  return (
    <div
      className="rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-md)]"
      data-testid="projection-summary"
    >
      <div className="flex items-baseline gap-[var(--space-sm)]">
        <div>
          <div className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">Current</div>
          <div className="font-[var(--font-outlier)] text-[length:var(--text-lg)] font-medium text-[var(--color-ink-2)]">
            {currentPercent}%
          </div>
        </div>
        <div className="text-[var(--color-rule-2)]" aria-hidden="true">
          →
        </div>
        <div>
          <div className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">
            Projected
          </div>
          <div
            className="font-[var(--font-outlier)] text-[length:var(--text-2xl)] font-bold text-[var(--color-ink)]"
            data-testid="projected-percent"
          >
            {projectedPercent}%
          </div>
        </div>
      </div>

      <div
        data-testid="policy-badge"
        className={`mt-[var(--space-xs)] inline-block rounded-[var(--radius-pill)] px-[var(--space-xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium ${
          meetsPolicy
            ? "bg-[var(--color-success-soft)] text-[var(--color-success)]"
            : "bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
        }`}
      >
        {meetsPolicy
          ? `Meets the ${minPercent}% minimum`
          : `Below the ${minPercent}% minimum`}
      </div>
    </div>
  );
}
