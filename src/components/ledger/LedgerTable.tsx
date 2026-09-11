import type { AttendanceRecord, ClassSession, Subject } from "../../mock/types";
import StatusPill from "../shared/StatusPill";

export interface LedgerRow {
  record: AttendanceRecord;
  session: ClassSession;
  subject: Subject;
}

export function buildLedgerRows(
  records: AttendanceRecord[],
  sessions: ClassSession[],
  subjects: Subject[],
): LedgerRow[] {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  return records
    .map((record) => {
      const session = sessionById.get(record.sessionId);
      const subject = subjectById.get(record.subjectId);
      if (!session || !subject) return null;
      return { record, session, subject };
    })
    .filter((row): row is LedgerRow => row !== null)
    .sort((a, b) => b.session.date.localeCompare(a.session.date));
}

const SOURCE_LABELS: Record<AttendanceRecord["source"], string> = {
  "faculty-entry": "Faculty entry",
  "system-import": "System import",
  "self-report": "Self-reported",
};

export default function LedgerTable({ rows }: { rows: LedgerRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="py-[var(--space-2xl)] text-center text-[length:var(--text-sm)] text-[var(--color-neutral)]">
        No attendance records for this selection yet.
      </p>
    );
  }

  return (
    <>
      {/* Table layout for >=768px */}
      <table className="hidden w-full text-left text-[length:var(--text-sm)] md:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Date</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Subject</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Slot</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Status</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Recorded by</th>
            <th className="py-[var(--space-xs)] font-medium">Note</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ record, session, subject }) => (
            <tr key={record.id} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] whitespace-nowrap">
                {session.date}
              </td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{subject.code}</td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] whitespace-nowrap">
                {session.slot}
              </td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">
                <StatusPill status={record.status} />
              </td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] text-[var(--color-ink-2)]">
                {SOURCE_LABELS[record.source]}
              </td>
              <td className="py-[var(--space-xs)] text-[var(--color-ink-2)]">
                {record.note ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Stacked card layout for <768px */}
      <ul className="flex flex-col gap-[var(--space-sm)] md:hidden">
        {rows.map(({ record, session, subject }) => (
          <li
            key={record.id}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{subject.code}</span>
              <StatusPill status={record.status} />
            </div>
            <div className="mt-[var(--space-3xs)] text-[length:var(--text-sm)] text-[var(--color-ink-2)]">
              {session.date} · {session.slot}
            </div>
            <div className="mt-[var(--space-3xs)] text-[length:var(--text-xs)] text-[var(--color-neutral)]">
              {SOURCE_LABELS[record.source]}
              {record.note ? ` · ${record.note}` : ""}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
