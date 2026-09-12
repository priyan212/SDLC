import { useMemo, useState } from "react";
import RiskBandSummary from "../components/dashboard/RiskBandSummary";
import StudentRiskTable, { type StudentRiskRow } from "../components/dashboard/StudentRiskTable";
import { useAuth } from "../lib/auth-context";
import { calculatePercentage, calculateRiskScore, calculateStreak } from "../lib/attendance-calculations";
import { attendanceRecords, classSessions, policies, students, subjects as allSubjects } from "../mock";

export default function DashboardPage() {
  const { user } = useAuth();
  // Faculty only see the subjects they teach; admins see the full catalog.
  const subjects = useMemo(
    () => (user?.role === "faculty" ? allSubjects.filter((s) => s.facultyId === user.id) : allSubjects),
    [user],
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0].id);

  const rows = useMemo<StudentRiskRow[]>(() => {
    const policy = policies.find((p) => p.subjectId === selectedSubjectId);
    const minPercent = policy?.minPercent ?? 75;
    const subjectSessions = classSessions.filter((s) => s.subjectId === selectedSubjectId);
    const recordsBySubject = attendanceRecords.filter((r) => r.subjectId === selectedSubjectId);

    return students
      .map((student) => {
        const studentRecords = recordsBySubject.filter((r) => r.studentId === student.id);
        const percent = calculatePercentage(studentRecords);
        const streak = calculateStreak(studentRecords, subjectSessions);
        const { score, band } = calculateRiskScore(studentRecords, subjectSessions, minPercent);
        return { student, percent, streak, score, band };
      })
      .sort((a, b) => b.score - a.score);
  }, [selectedSubjectId]);

  return (
    <div className="flex flex-col gap-[var(--space-lg)]">
      <div>
        <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">
          Risk Dashboard
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Cohort attendance risk, computed from real records — deterministic, never estimated.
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

      <RiskBandSummary bands={rows.map((r) => r.band)} />

      <StudentRiskTable rows={rows} />
    </div>
  );
}
