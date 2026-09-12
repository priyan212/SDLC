import { useState } from "react";
import RecoveryPlanner from "../components/recovery/RecoveryPlanner";
import { useAuth } from "../lib/auth-context";
import { attendanceRecords, classSessions, policies, subjects } from "../mock";

export default function RecoveryPage() {
  const { user: currentUser } = useAuth();
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0].id);

  if (!currentUser) return null;

  const pastRecords = attendanceRecords.filter(
    (r) => r.studentId === currentUser.id && r.subjectId === selectedSubjectId,
  );
  const subjectSessions = classSessions.filter((s) => s.subjectId === selectedSubjectId);
  const policy = policies.find((p) => p.subjectId === selectedSubjectId);

  return (
    <div className="flex flex-col gap-[var(--space-lg)]">
      <div>
        <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">
          Recovery Planner
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Work out the minimum sessions you need to attend to hit a target attendance rate.
        </p>
      </div>

      <label className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-sm)]">
        <span className="text-[var(--color-ink-2)]">Subject</span>
        <select
          value={selectedSubjectId}
          onChange={(e) => setSelectedSubjectId(e.target.value)}
          className="rounded-[var(--radius-sm)] border border-[var(--color-rule-2)] bg-[var(--color-surface)] px-[var(--space-xs)] py-[var(--space-3xs)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:border-[var(--color-neutral)]"
        >
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} — {s.name}
            </option>
          ))}
        </select>
      </label>

      {/* Remounts (and so resets the target input) whenever the subject changes. */}
      <RecoveryPlanner
        key={selectedSubjectId}
        pastRecords={pastRecords}
        sessions={subjectSessions}
        defaultTargetPercent={policy?.minPercent ?? 75}
      />
    </div>
  );
}
