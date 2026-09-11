import { useState } from "react";
import type { AttendanceRecord, ClassSession } from "../../mock/types";
import { calculatePercentage, sessionsNeededForTarget } from "../../lib/attendance-calculations";

interface Props {
  pastRecords: AttendanceRecord[];
  upcomingSessions: ClassSession[];
  defaultTargetPercent: number;
}

export default function RecoveryPlanner({
  pastRecords,
  upcomingSessions,
  defaultTargetPercent,
}: Props) {
  const [targetPercent, setTargetPercent] = useState(defaultTargetPercent);

  const currentPercent = calculatePercentage(pastRecords);
  const plan = sessionsNeededForTarget(pastRecords, upcomingSessions, targetPercent);
  const available = upcomingSessions.length;

  return (
    <div className="flex flex-col gap-[var(--space-md)]" data-testid="recovery-planner">
      <label className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-sm)]">
        <span className="text-[var(--color-ink-2)]">Target attendance</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={targetPercent}
          onChange={(e) => setTargetPercent(Number(e.target.value))}
          className="w-20 rounded-[var(--radius-sm)] border border-[var(--color-rule-2)] bg-[var(--color-surface)] px-[var(--space-xs)] py-[var(--space-3xs)] text-right font-[var(--font-outlier)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:border-[var(--color-neutral)]"
          aria-label="Target attendance percentage"
        />
        <span className="text-[var(--color-ink-2)]">%</span>
      </label>

      <div
        className="rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-md)]"
        data-testid="recovery-result"
      >
        <div className="flex items-baseline gap-[var(--space-sm)]">
          <div>
            <div className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">
              Current
            </div>
            <div className="font-[var(--font-outlier)] text-[length:var(--text-lg)] font-medium text-[var(--color-ink-2)]">
              {currentPercent}%
            </div>
          </div>
          <div className="text-[var(--color-rule-2)]" aria-hidden="true">
            →
          </div>
          <div>
            <div className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">
              Target
            </div>
            <div className="font-[var(--font-outlier)] text-[length:var(--text-lg)] font-medium text-[var(--color-ink-2)]">
              {targetPercent}%
            </div>
          </div>
        </div>

        {available === 0 ? (
          <p
            className="mt-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--color-neutral)]"
            data-testid="recovery-message"
          >
            No upcoming sessions for this subject — nothing left to recover with.
          </p>
        ) : plan.sessionsNeeded === 0 ? (
          <p
            className="mt-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--color-success)]"
            data-testid="recovery-message"
          >
            You already meet this target. No sessions need to be attended specifically.
          </p>
        ) : plan.achievable ? (
          <p
            className="mt-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--color-ink)]"
            data-testid="recovery-message"
          >
            Attend at least <strong>{plan.sessionsNeeded}</strong> of your next {available}{" "}
            session{available === 1 ? "" : "s"} to reach {targetPercent}%.
          </p>
        ) : (
          <p
            className="mt-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--color-danger)]"
            data-testid="recovery-message"
          >
            Not reachable — attending all {available} remaining session
            {available === 1 ? "" : "s"} caps you at {plan.maxPossiblePercent}%.
          </p>
        )}
      </div>
    </div>
  );
}
