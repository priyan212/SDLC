import type { AttendanceStatus } from "../../mock/types";

const LABELS: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  excused: "Excused",
  late: "Late",
};

const CLASSES: Record<AttendanceStatus, string> = {
  present: "bg-[var(--color-success-soft)] text-[var(--color-success)]",
  absent: "bg-[var(--color-danger-soft)] text-[var(--color-danger)]",
  excused: "bg-[var(--color-info-soft)] text-[var(--color-info)]",
  late: "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
};

export default function StatusPill({ status }: { status: AttendanceStatus }) {
  return (
    <span
      data-status={status}
      className={`inline-flex items-center rounded-[var(--radius-pill)] px-[var(--space-xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium ${CLASSES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
