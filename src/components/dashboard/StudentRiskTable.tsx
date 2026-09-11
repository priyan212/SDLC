import type { RiskScore, User } from "../../mock/types";
import type { StreakResult } from "../../lib/attendance-calculations";
import RiskBandPill from "../shared/RiskBandPill";

export interface StudentRiskRow {
  student: User;
  percent: number;
  streak: StreakResult;
  score: number;
  band: RiskScore["band"];
}

export default function StudentRiskTable({ rows }: { rows: StudentRiskRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="py-[var(--space-2xl)] text-center text-[length:var(--text-sm)] text-[var(--color-neutral)]">
        No students to show for this selection.
      </p>
    );
  }

  return (
    <>
      {/* Table layout for >=768px */}
      <table className="hidden w-full text-left text-[length:var(--text-sm)] md:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Student</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Attendance</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Streak</th>
            <th className="py-[var(--space-xs)] font-medium">Risk</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ student, percent, streak, band }) => (
            <tr key={student.id} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{student.name}</td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {percent}%
              </td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] text-[var(--color-ink-2)]">
                {streak.length} {streak.status}
              </td>
              <td className="py-[var(--space-xs)]">
                <RiskBandPill band={band} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Stacked card layout for <768px */}
      <ul className="flex flex-col gap-[var(--space-sm)] md:hidden">
        {rows.map(({ student, percent, streak, band }) => (
          <li
            key={student.id}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{student.name}</span>
              <RiskBandPill band={band} />
            </div>
            <div className="mt-[var(--space-3xs)] text-[length:var(--text-sm)] text-[var(--color-ink-2)]">
              <span className="font-[var(--font-outlier)]">{percent}%</span> · {streak.length}{" "}
              {streak.status} streak
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
