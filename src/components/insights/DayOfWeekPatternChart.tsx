import type { DayOfWeekPatternEntry } from "../../lib/attendance-calculations";

export default function DayOfWeekPatternChart({
  pattern,
}: {
  pattern: DayOfWeekPatternEntry[];
}) {
  if (pattern.length === 0) {
    return (
      <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
        No sessions yet to show a day-of-week pattern for.
      </p>
    );
  }

  return (
    <ul
      aria-label="Attendance percentage by day of week"
      className="flex flex-col gap-[var(--space-sm)]"
    >
      {pattern.map((entry) => (
        <li
          key={entry.dayOfWeek}
          data-testid={`day-bar-${entry.dayOfWeek}`}
          className="flex items-center gap-[var(--space-sm)] rounded-[var(--radius-sm)] px-[var(--space-2xs)] py-[var(--space-3xs)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:bg-[var(--color-paper-2)]"
        >
          <span className="w-16 shrink-0 text-[length:var(--text-xs)] text-[var(--color-ink-2)] sm:w-20 sm:text-[length:var(--text-sm)]">
            {entry.dayLabel}
          </span>
          <div
            className="h-5 min-w-8 flex-1 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--color-paper-2)]"
            role="presentation"
          >
            <div
              className="h-full rounded-r-[4px] bg-[var(--color-accent)] transition-[width] duration-[var(--dur-long)] ease-[var(--ease-out)]"
              style={{ width: `${entry.percent}%` }}
            />
          </div>
          <span className="w-11 shrink-0 text-right font-[var(--font-outlier)] text-[length:var(--text-xs)] font-medium text-[var(--color-ink)] sm:w-14 sm:text-[length:var(--text-sm)]">
            {entry.percent}%
          </span>
          <span className="hidden shrink-0 text-[length:var(--text-xs)] text-[var(--color-neutral)] sm:block sm:w-24">
            {entry.sessionCount} session{entry.sessionCount === 1 ? "" : "s"}
          </span>
        </li>
      ))}
    </ul>
  );
}
