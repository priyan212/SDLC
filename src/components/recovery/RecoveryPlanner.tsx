import { useState } from "react";
import type { AttendanceRecord, ClassSession, RiskScore } from "../../mock/types";
import {
  calculatePercentage,
  calculateRiskScore,
  calculateStreak,
  sessionsNeededForTarget,
} from "../../lib/attendance-calculations";
import RiskBandPill from "../shared/RiskBandPill";

interface Props {
  pastRecords: AttendanceRecord[];
  /** Every session for this subject — past and upcoming. Upcoming ones drive the plan; the full list is needed to resolve dates for the streak/risk-band calculations. */
  sessions: ClassSession[];
  defaultTargetPercent: number;
}

const BAND_BAR_CLASS: Record<RiskScore["band"], string> = {
  safe: "bg-[var(--color-success)]",
  watch: "bg-[var(--color-warning)]",
  risk: "bg-[var(--color-risk)]",
  critical: "bg-[var(--color-danger)]",
};

function ProgressBar({
  currentPercent,
  targetPercent,
  band,
}: {
  currentPercent: number;
  targetPercent: number;
  band: RiskScore["band"];
}) {
  const clampedTarget = Math.min(Math.max(targetPercent, 0), 100);
  return (
    <div className="flex flex-col gap-[var(--space-2xs)]" data-testid="recovery-progress-bar">
      <div
        className="relative h-5 w-full overflow-hidden rounded-[var(--radius-sm)] bg-[var(--color-paper-2)]"
        role="presentation"
      >
        <div
          className={`h-full rounded-r-[4px] transition-[width] duration-[var(--dur-long)] ease-[var(--ease-out)] ${BAND_BAR_CLASS[band]}`}
          style={{ width: `${Math.min(currentPercent, 100)}%` }}
        />
        <div
          className="absolute inset-y-0 w-0.5 bg-[var(--color-ink)]"
          style={{ left: `${clampedTarget}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="flex justify-between text-[length:var(--text-xs)] text-[var(--color-neutral)]">
        <span>0%</span>
        <span>
          Target <span className="font-[var(--font-outlier)]">{clampedTarget}%</span>
        </span>
        <span>100%</span>
      </div>
    </div>
  );
}

interface MilestoneRow {
  target: number;
  isPolicyMinimum: boolean;
  sessionsNeeded: number;
  achievable: boolean;
  maxPossiblePercent: number;
}

function MilestoneTable({ rows, available }: { rows: MilestoneRow[]; available: number }) {
  return (
    <ul className="flex flex-col gap-[var(--space-2xs)]" data-testid="recovery-milestones">
      {rows.map((row) => (
        <li
          key={row.target}
          className="flex items-center justify-between gap-[var(--space-sm)] rounded-[var(--radius-sm)] border border-[var(--color-rule)] px-[var(--space-sm)] py-[var(--space-2xs)] text-[length:var(--text-sm)]"
        >
          <span className="flex items-center gap-[var(--space-2xs)] text-[var(--color-ink-2)]">
            <span className="font-[var(--font-outlier)] font-medium text-[var(--color-ink)]">
              {row.target}%
            </span>
            {row.isPolicyMinimum && (
              <span className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">
                (policy minimum)
              </span>
            )}
          </span>
          <span
            className={
              row.sessionsNeeded === 0
                ? "text-[var(--color-success)]"
                : !row.achievable
                  ? "text-[var(--color-danger)]"
                  : "text-[var(--color-ink-2)]"
            }
          >
            {row.sessionsNeeded === 0
              ? "already met"
              : !row.achievable
                ? `not reachable (caps at ${row.maxPossiblePercent}%)`
                : `${row.sessionsNeeded} of ${available}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function RecoveryPlanner({ pastRecords, sessions, defaultTargetPercent }: Props) {
  const [targetPercent, setTargetPercent] = useState(defaultTargetPercent);

  const upcomingSessions = sessions.filter((s) => s.status === "upcoming");
  const currentPercent = calculatePercentage(pastRecords);
  const { band } = calculateRiskScore(pastRecords, sessions, defaultTargetPercent);
  const streak = calculateStreak(pastRecords, sessions);
  const plan = sessionsNeededForTarget(pastRecords, upcomingSessions, targetPercent);
  const available = upcomingSessions.length;

  const milestoneTargets = Array.from(
    new Set([defaultTargetPercent, 80, 90, 100].filter((t) => t >= 0 && t <= 100)),
  ).sort((a, b) => a - b);
  const milestoneRows: MilestoneRow[] = milestoneTargets.map((target) => {
    const milestonePlan = sessionsNeededForTarget(pastRecords, upcomingSessions, target);
    return {
      target,
      isPolicyMinimum: target === defaultTargetPercent,
      sessionsNeeded: milestonePlan.sessionsNeeded,
      achievable: milestonePlan.achievable,
      maxPossiblePercent: milestonePlan.maxPossiblePercent,
    };
  });

  return (
    <div className="flex flex-col gap-[var(--space-md)]" data-testid="recovery-planner">
      <div
        className="flex flex-wrap items-center gap-[var(--space-sm)]"
        data-testid="recovery-standing"
      >
        <RiskBandPill band={band} />
        <span className="text-[length:var(--text-sm)] text-[var(--color-ink-2)]">
          {streak.length} {streak.status} streak
        </span>
      </div>

      <ProgressBar currentPercent={currentPercent} targetPercent={targetPercent} band={band} />

      <label className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-sm)]">
        <span className="text-[var(--color-ink-2)]">Target attendance</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={targetPercent}
          onChange={(e) => setTargetPercent(Number(e.target.value))}
          className="min-h-11 w-20 rounded-[var(--radius-sm)] border border-[var(--color-rule-2)] bg-[var(--color-surface)] px-[var(--space-xs)] text-right font-[var(--font-outlier)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:border-[var(--color-neutral)]"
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

      {available > 0 && (
        <div className="flex flex-col gap-[var(--space-xs)]">
          <h3 className="text-[length:var(--text-sm)] font-bold text-[var(--color-ink)]">
            At a glance
          </h3>
          <MilestoneTable rows={milestoneRows} available={available} />
        </div>
      )}
    </div>
  );
}
