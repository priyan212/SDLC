import { useMemo, useState } from "react";
import SubjectSummaryStrip from "../components/ledger/SubjectSummaryStrip";
import LedgerTable, { buildLedgerRows } from "../components/ledger/LedgerTable";
import { useAuth } from "../lib/auth-context";
import { attendanceRecords, classSessions, policies, subjects } from "../mock";

export default function LedgerPage() {
  const { user: currentUser } = useAuth();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");

  const myRecords = useMemo(
    () => attendanceRecords.filter((r) => r.studentId === currentUser?.id),
    [currentUser],
  );

  const filteredRecords = useMemo(
    () =>
      selectedSubjectId === "all"
        ? myRecords
        : myRecords.filter((r) => r.subjectId === selectedSubjectId),
    [myRecords, selectedSubjectId],
  );

  const rows = useMemo(
    () => buildLedgerRows(filteredRecords, classSessions, subjects),
    [filteredRecords],
  );

  if (!currentUser) return null;

  return (
    <div className="flex flex-col gap-[var(--space-lg)]">
      <div>
        <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">
          Attendance Ledger
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          {currentUser.name}&rsquo;s official attendance record.
        </p>
      </div>

      <SubjectSummaryStrip subjects={subjects} records={myRecords} policies={policies} />

      <div className="flex flex-col gap-[var(--space-sm)]">
        <label className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-sm)]">
          <span className="text-[var(--color-ink-2)]">Subject</span>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="rounded-[var(--radius-sm)] border border-[var(--color-rule-2)] bg-[var(--color-surface)] px-[var(--space-xs)] py-[var(--space-3xs)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:border-[var(--color-neutral)]"
          >
            <option value="all">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </label>

        <LedgerTable rows={rows} />
      </div>
    </div>
  );
}
