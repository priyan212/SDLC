import type { AttendanceRecord, Policy, Subject } from "../../mock/types";
import { calculatePercentage } from "../../lib/attendance-calculations";

interface Props {
  subjects: Subject[];
  records: AttendanceRecord[];
  policies: Policy[];
}

export default function SubjectSummaryStrip({ subjects, records, policies }: Props) {
  return (
    <div
      role="list"
      aria-label="Attendance summary by subject"
      className="grid grid-cols-1 gap-[var(--space-sm)] sm:grid-cols-2 lg:grid-cols-3"
    >
      {subjects.map((subject) => {
        const subjectRecords = records.filter((r) => r.subjectId === subject.id);
        const percent = calculatePercentage(subjectRecords);
        const policy = policies.find((p) => p.subjectId === subject.id);
        const meetsPolicy = policy ? percent >= policy.minPercent : true;

        return (
          <div
            key={subject.id}
            role="listitem"
            data-testid={`summary-${subject.id}`}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-md)]"
          >
            <div className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
              {subject.code}
            </div>
            <div className="font-medium">{subject.name}</div>
            <div className="mt-[var(--space-xs)] flex items-baseline gap-[var(--space-xs)]">
              <span className="text-[length:var(--text-2xl)] font-bold text-[var(--color-ink)]">
                {percent}%
              </span>
              <span
                className={
                  meetsPolicy
                    ? "rounded-[var(--radius-sm)] bg-[var(--color-success-soft)] px-[var(--space-xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium text-[var(--color-success)]"
                    : "rounded-[var(--radius-sm)] bg-[var(--color-danger-soft)] px-[var(--space-xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium text-[var(--color-danger)]"
                }
              >
                {meetsPolicy ? "Meets" : "Below"} {policy?.minPercent ?? 75}% minimum
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
