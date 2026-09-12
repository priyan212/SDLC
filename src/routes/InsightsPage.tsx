import { useMemo, useState } from "react";
import DayOfWeekPatternChart from "../components/insights/DayOfWeekPatternChart";
import FlaggedForReview, { type FlaggedRow } from "../components/insights/FlaggedForReview";
import { useAuth } from "../lib/auth-context";
import {
  calculateDayOfWeekPattern,
  detectAttendanceAnomaly,
} from "../lib/attendance-calculations";
import { attendanceRecords, classSessions, students, subjects as allSubjects } from "../mock";

export default function InsightsPage() {
  const { user } = useAuth();
  // Faculty only see the subjects they teach; admins see the full catalog.
  const subjects = useMemo(
    () => (user?.role === "faculty" ? allSubjects.filter((s) => s.facultyId === user.id) : allSubjects),
    [user],
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0].id);

  const subjectSessions = useMemo(
    () => classSessions.filter((s) => s.subjectId === selectedSubjectId),
    [selectedSubjectId],
  );
  const subjectRecords = useMemo(
    () => attendanceRecords.filter((r) => r.subjectId === selectedSubjectId),
    [selectedSubjectId],
  );

  const dayPattern = useMemo(
    () => calculateDayOfWeekPattern(subjectRecords, subjectSessions),
    [subjectRecords, subjectSessions],
  );

  const flagged = useMemo<FlaggedRow[]>(() => {
    return students
      .map((student) => {
        const studentRecords = subjectRecords.filter((r) => r.studentId === student.id);
        const anomaly = detectAttendanceAnomaly(studentRecords, subjectSessions);
        return anomaly ? { student, anomaly } : null;
      })
      .filter((row): row is FlaggedRow => row !== null)
      .sort((a, b) => b.anomaly.delta - a.anomaly.delta);
  }, [subjectRecords, subjectSessions]);

  return (
    <div className="flex flex-col gap-[var(--space-lg)]">
      <div>
        <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">
          Behavioral Insight
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Attendance patterns and recent changes, computed from real records — no guesswork.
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

      <section className="flex flex-col gap-[var(--space-sm)]">
        <h2 className="text-[length:var(--text-md)] font-bold text-[var(--color-ink)]">
          Attendance by day
        </h2>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Cohort-wide attendance percentage on each day this subject meets.
        </p>
        <DayOfWeekPatternChart pattern={dayPattern} />
      </section>

      <section className="flex flex-col gap-[var(--space-sm)]">
        <h2 className="text-[length:var(--text-md)] font-bold text-[var(--color-ink)]">
          Flagged for review
        </h2>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Students whose recent sessions run notably below their own earlier pattern — a
          neutral signal something changed, not a judgment.
        </p>
        <FlaggedForReview rows={flagged} />
      </section>
    </div>
  );
}
