import { useState } from "react";
import type { AttendanceRecord, ClassSession, WhatIfChoice } from "../../mock/types";
import {
  calculatePercentage,
  calculateStreak,
  projectPercentage,
} from "../../lib/attendance-calculations";
import SessionToggleRow from "./SessionToggleRow";
import ProjectionSummary from "./ProjectionSummary";

interface Props {
  studentId: string;
  sessions: ClassSession[]; // all sessions for the selected subject
  pastRecords: AttendanceRecord[]; // this student's real past records for the subject
  minPercent: number;
}

function syntheticRecord(
  studentId: string,
  session: ClassSession,
  status: "present" | "absent",
): AttendanceRecord {
  return {
    id: `whatif-${session.id}`,
    studentId,
    sessionId: session.id,
    subjectId: session.subjectId,
    status,
    recordedAt: `${session.date}T00:00:00Z`,
    recordedBy: studentId,
    source: "self-report",
  };
}

export default function WhatIfSimulator({ studentId, sessions, pastRecords, minPercent }: Props) {
  const [choices, setChoices] = useState<WhatIfChoice[]>([]);

  const upcomingSessions = sessions.filter((s) => s.status === "upcoming");
  const otherSessions = sessions.filter((s) => s.status !== "upcoming");
  const recordBySession = new Map(pastRecords.map((r) => [r.sessionId, r]));

  function statusFor(sessionId: string): "present" | "absent" {
    return choices.find((c) => c.sessionId === sessionId)?.hypotheticalStatus ?? "present";
  }

  function handleToggle(sessionId: string) {
    setChoices((prev) => {
      const current = statusFor(sessionId);
      const next = current === "present" ? "absent" : "present";
      const withoutThis = prev.filter((c) => c.sessionId !== sessionId);
      // "present" is the default, so only store an entry when it deviates.
      return next === "present" ? withoutThis : [...withoutThis, { sessionId, hypotheticalStatus: next }];
    });
  }

  function handleReset() {
    setChoices([]);
  }

  const currentPercent = calculatePercentage(pastRecords);
  const projectedPercent = projectPercentage(pastRecords, upcomingSessions, choices);

  const projectedRecords = [
    ...pastRecords,
    ...upcomingSessions.map((s) => syntheticRecord(studentId, s, statusFor(s.id))),
  ];
  const projectedStreak = calculateStreak(projectedRecords, sessions);

  return (
    <div className="flex flex-col gap-[var(--space-md)]" data-testid="what-if-simulator">
      <div className="rounded-[var(--radius-md)] border border-[color-mix(in_oklch,var(--color-warning)_30%,var(--color-warning-soft))] bg-[var(--color-warning-soft)] p-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--color-warning)]">
        This is a simulation — it does not change your official attendance record.
      </div>

      <ProjectionSummary
        currentPercent={currentPercent}
        projectedPercent={projectedPercent}
        minPercent={minPercent}
      />

      <div
        className="text-[length:var(--text-sm)] text-[var(--color-ink-2)]"
        data-testid="projected-streak"
      >
        Projected streak: {projectedStreak.length} {projectedStreak.status}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-[length:var(--text-sm)] font-medium text-[var(--color-ink-2)]">
          Upcoming sessions
        </h2>
        <button
          type="button"
          onClick={handleReset}
          className="text-[length:var(--text-xs)] font-medium text-[var(--color-neutral)] underline transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:text-[var(--color-ink-2)]"
        >
          Reset simulation
        </button>
      </div>

      {upcomingSessions.length === 0 ? (
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          No upcoming sessions for this subject.
        </p>
      ) : (
        <ul className="flex flex-col gap-[var(--space-xs)]">
          {upcomingSessions.map((session) => (
            <SessionToggleRow
              key={session.id}
              session={session}
              display={{
                kind: "toggle",
                hypotheticalStatus: statusFor(session.id),
                onToggle: handleToggle,
              }}
            />
          ))}
        </ul>
      )}

      {otherSessions.length > 0 && (
        <>
          <h2 className="mt-[var(--space-xs)] text-[length:var(--text-sm)] font-medium text-[var(--color-ink-2)]">
            Past &amp; cancelled sessions
          </h2>
          <ul className="flex flex-col gap-[var(--space-xs)]">
            {otherSessions.map((session) => {
              const recorded = recordBySession.get(session.id);
              return (
                <SessionToggleRow
                  key={session.id}
                  session={session}
                  display={recorded ? { kind: "recorded", status: recorded.status } : { kind: "cancelled" }}
                />
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
