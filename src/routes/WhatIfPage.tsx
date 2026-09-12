import { useState } from "react";
import WhatIfSimulator from "../components/what-if/WhatIfSimulator";
import { useAuth } from "../lib/auth-context";
import { attendanceRecords, classSessions, policies, subjects } from "../mock";

export default function WhatIfPage() {
  const { user: currentUser } = useAuth();
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0].id);

  if (!currentUser) return null;

  const subjectSessions = classSessions.filter((s) => s.subjectId === selectedSubjectId);
  const pastRecords = attendanceRecords.filter(
    (r) => r.studentId === currentUser.id && r.subjectId === selectedSubjectId,
  );
  const policy = policies.find((p) => p.subjectId === selectedSubjectId);

  return (
    <div className="flex flex-col gap-[var(--space-lg)]">
      <div>
        <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">
          What-If Engine
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Try out future attendance choices and see the projected impact before you make them.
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

      {/* Remounts (and so resets simulation state) whenever the subject changes. */}
      <WhatIfSimulator
        key={selectedSubjectId}
        studentId={currentUser.id}
        sessions={subjectSessions}
        pastRecords={pastRecords}
        minPercent={policy?.minPercent ?? 75}
      />
    </div>
  );
}
