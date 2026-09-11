import type { User } from "../../mock/types";
import type { AttendanceAnomaly } from "../../lib/attendance-calculations";

export interface FlaggedRow {
  student: User;
  anomaly: AttendanceAnomaly;
}

export default function FlaggedForReview({ rows }: { rows: FlaggedRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
        No notable recent changes in attendance patterns for this subject.
      </p>
    );
  }

  return (
    <ul aria-label="Students with a notable recent attendance change" className="flex flex-col gap-[var(--space-sm)]">
      {rows.map(({ student, anomaly }) => (
        <li
          key={student.id}
          data-testid={`flag-${student.id}`}
          className="rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-md)]"
        >
          <div className="flex items-center justify-between gap-[var(--space-sm)]">
            <span className="font-medium text-[var(--color-ink)]">{student.name}</span>
            <span className="whitespace-nowrap rounded-[var(--radius-pill)] bg-[var(--color-info-soft)] px-[var(--space-xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium text-[var(--color-info)]">
              Worth a check-in
            </span>
          </div>
          <p className="mt-[var(--space-xs)] text-[length:var(--text-sm)] text-[var(--color-ink-2)]">
            Attendance over the last {anomaly.recentSessionCount} sessions (
            <span className="font-[var(--font-outlier)]">{anomaly.recentPercent}%</span>) is
            notably lower than the earlier{" "}
            <span className="font-[var(--font-outlier)]">{anomaly.baselinePercent}%</span>{" "}
            pattern from this subject&rsquo;s first {anomaly.baselineSessionCount} sessions.
          </p>
        </li>
      ))}
    </ul>
  );
}
