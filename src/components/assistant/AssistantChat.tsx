import { useState, type FormEvent } from "react";
import RiskBandPill from "../shared/RiskBandPill";
import {
  answerConversationally,
  type AssistantAnswer,
  type AssistantContext,
  type AssistantMemory,
  type RecoveryRow,
  type SessionsRemainingRow,
  type SkipImpactRow,
  type StatusRow,
  type StreakRow,
} from "../../lib/assistant";
import type { DayOfWeekPatternEntry } from "../../lib/attendance-calculations";

const SUGGESTIONS = [
  "Skip 2 classes — still safe?",
  "What’s my attendance?",
  "Reach 80% attendance?",
  "Most at-risk subject?",
  "My current streak?",
  "Worst day of the week?",
  "Classes left this term?",
];

interface ConversationEntry {
  id: string;
  query: string;
  answer: AssistantAnswer;
}

function StatusTable({ rows }: { rows: StatusRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="hidden w-full text-left text-[length:var(--text-sm)] sm:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Subject</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Current</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Minimum</th>
            <th className="py-[var(--space-xs)] font-medium">Band</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.subjectId} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{row.subjectCode}</td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.currentPercent}%
              </td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] font-[var(--font-outlier)] text-[var(--color-neutral)]">
                {row.minPercent}%
              </td>
              <td className="py-[var(--space-xs)]">
                <RiskBandPill band={row.band} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="flex flex-col gap-[var(--space-2xs)] sm:hidden">
        {rows.map((row) => (
          <li
            key={row.subjectId}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)] text-[length:var(--text-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{row.subjectCode}</span>
              <RiskBandPill band={row.band} />
            </div>
            <div className="mt-[var(--space-3xs)] text-[var(--color-ink-2)]">
              <span className="font-[var(--font-outlier)]">{row.currentPercent}%</span> of{" "}
              <span className="font-[var(--font-outlier)]">{row.minPercent}%</span> minimum
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SkipImpactTable({ rows }: { rows: SkipImpactRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="hidden w-full text-left text-[length:var(--text-sm)] sm:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Subject</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Skipping</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Projected</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Band after</th>
            <th className="py-[var(--space-xs)] font-medium">To recover</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.subjectId} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{row.subjectCode}</td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.sessionsAssumedSkipped} of {row.upcomingAvailable}
              </td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.projectedPercentAfterSkip}%
              </td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">
                <RiskBandPill band={row.bandAfterSkip} />
              </td>
              <td className="py-[var(--space-xs)] text-[var(--color-ink-2)]">
                {row.upcomingAvailable - row.sessionsAssumedSkipped <= 0
                  ? "—"
                  : row.recoveryAchievable
                    ? `${row.sessionsNeededToRecover} of ${row.upcomingAvailable - row.sessionsAssumedSkipped}`
                    : `not reachable (caps at ${row.maxPossiblePercentAfterSkip}%)`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="flex flex-col gap-[var(--space-2xs)] sm:hidden">
        {rows.map((row) => (
          <li
            key={row.subjectId}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)] text-[length:var(--text-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{row.subjectCode}</span>
              <RiskBandPill band={row.bandAfterSkip} />
            </div>
            <div className="mt-[var(--space-3xs)] text-[var(--color-ink-2)]">
              Skip {row.sessionsAssumedSkipped} of {row.upcomingAvailable} →{" "}
              <span className="font-[var(--font-outlier)]">{row.projectedPercentAfterSkip}%</span>
            </div>
            <div className="mt-[var(--space-3xs)] text-[var(--color-neutral)]">
              {row.upcomingAvailable - row.sessionsAssumedSkipped <= 0
                ? "No sessions left afterward to recover with."
                : row.recoveryAchievable
                  ? `Recover: attend ${row.sessionsNeededToRecover} of the remaining ${row.upcomingAvailable - row.sessionsAssumedSkipped}.`
                  : `Not reachable — caps at ${row.maxPossiblePercentAfterSkip}%.`}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RecoveryTable({ rows }: { rows: RecoveryRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="hidden w-full text-left text-[length:var(--text-sm)] sm:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Subject</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Target</th>
            <th className="py-[var(--space-xs)] font-medium">Needed</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.subjectId} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{row.subjectCode}</td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.targetPercent}%
              </td>
              <td className="py-[var(--space-xs)] text-[var(--color-ink-2)]">
                {row.upcomingAvailable === 0
                  ? "no sessions left"
                  : !row.achievable
                    ? `not reachable (caps at ${row.maxPossiblePercent}%)`
                    : `${row.sessionsNeeded} of ${row.upcomingAvailable}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="flex flex-col gap-[var(--space-2xs)] sm:hidden">
        {rows.map((row) => (
          <li
            key={row.subjectId}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)] text-[length:var(--text-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{row.subjectCode}</span>
              <span className="font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.targetPercent}%
              </span>
            </div>
            <div className="mt-[var(--space-3xs)] text-[var(--color-neutral)]">
              {row.upcomingAvailable === 0
                ? "No sessions left."
                : !row.achievable
                  ? `Not reachable — caps at ${row.maxPossiblePercent}%.`
                  : `Attend ${row.sessionsNeeded} of ${row.upcomingAvailable}.`}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StreakTable({ rows }: { rows: StreakRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="hidden w-full text-left text-[length:var(--text-sm)] sm:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Subject</th>
            <th className="py-[var(--space-xs)] font-medium">Current streak</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.subjectId} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{row.subjectCode}</td>
              <td className="py-[var(--space-xs)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.streakLength} {row.streakStatus}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="flex flex-col gap-[var(--space-2xs)] sm:hidden">
        {rows.map((row) => (
          <li
            key={row.subjectId}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)] text-[length:var(--text-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{row.subjectCode}</span>
              <span className="font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.streakLength} {row.streakStatus}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SessionsRemainingTable({ rows }: { rows: SessionsRemainingRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="hidden w-full text-left text-[length:var(--text-sm)] sm:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Subject</th>
            <th className="py-[var(--space-xs)] font-medium">Sessions left</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.subjectId} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{row.subjectCode}</td>
              <td className="py-[var(--space-xs)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.upcomingAvailable}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="flex flex-col gap-[var(--space-2xs)] sm:hidden">
        {rows.map((row) => (
          <li
            key={row.subjectId}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)] text-[length:var(--text-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{row.subjectCode}</span>
              <span className="font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.upcomingAvailable} left
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DayPatternTable({ rows }: { rows: DayOfWeekPatternEntry[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <table className="hidden w-full text-left text-[length:var(--text-sm)] sm:table">
        <thead>
          <tr className="border-b border-[var(--color-rule)] text-[var(--color-neutral)]">
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Day</th>
            <th className="py-[var(--space-xs)] pr-[var(--space-md)] font-medium">Attendance</th>
            <th className="py-[var(--space-xs)] font-medium">Sessions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.dayOfWeek} className="border-b border-[var(--color-rule-2)]">
              <td className="py-[var(--space-xs)] pr-[var(--space-md)]">{row.dayLabel}</td>
              <td className="py-[var(--space-xs)] pr-[var(--space-md)] font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.percent}%
              </td>
              <td className="py-[var(--space-xs)] font-[var(--font-outlier)] text-[var(--color-neutral)]">
                {row.sessionCount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="flex flex-col gap-[var(--space-2xs)] sm:hidden">
        {rows.map((row) => (
          <li
            key={row.dayOfWeek}
            className="rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)] text-[length:var(--text-sm)]"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">{row.dayLabel}</span>
              <span className="font-[var(--font-outlier)] text-[var(--color-ink-2)]">
                {row.percent}%
              </span>
            </div>
            <div className="mt-[var(--space-3xs)] text-[var(--color-neutral)]">
              {row.sessionCount} session{row.sessionCount === 1 ? "" : "s"}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AnswerBody({ answer }: { answer: AssistantAnswer }) {
  return (
    <div className="flex flex-col gap-[var(--space-sm)]">
      <p className="text-[length:var(--text-sm)] text-[var(--color-ink)]">{answer.summary}</p>
      {answer.contextNote && (
        <p className="text-[length:var(--text-xs)] text-[var(--color-accent)]">
          {answer.contextNote}
        </p>
      )}
      {answer.assumptionNote && (
        <p className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">
          {answer.assumptionNote}
        </p>
      )}
      {answer.skipRows && <SkipImpactTable rows={answer.skipRows} />}
      {answer.recoveryRows && <RecoveryTable rows={answer.recoveryRows} />}
      {answer.streakRows && <StreakTable rows={answer.streakRows} />}
      {answer.dayPatternRows && <DayPatternTable rows={answer.dayPatternRows} />}
      {answer.sessionsRemainingRows && (
        <SessionsRemainingTable rows={answer.sessionsRemainingRows} />
      )}
      {answer.statusRows && <StatusTable rows={answer.statusRows} />}
    </div>
  );
}

export default function AssistantChat({ context }: { context: AssistantContext }) {
  const [inputValue, setInputValue] = useState("");
  const [entries, setEntries] = useState<ConversationEntry[]>([]);
  const [memory, setMemory] = useState<AssistantMemory | null>(null);

  function ask(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;
    const { answer, memory: nextMemory } = answerConversationally(trimmed, context, memory);
    setMemory(nextMemory);
    setEntries((prev) => [
      ...prev,
      { id: `entry-${prev.length}-${Date.now()}`, query: trimmed, answer },
    ]);
    setInputValue("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(inputValue);
  }

  return (
    <div className="flex flex-col gap-[var(--space-md)]" data-testid="assistant-chat">
      {entries.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-md)]">
          <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
            Ask about your attendance — answers are computed from your real record, never guessed.
            Follow-ups work too (try a subject on its own, like “what about MA101?” after an
            answer). Try one of these:
          </p>
          <ul className="mt-[var(--space-sm)] flex flex-wrap gap-[var(--space-2xs)]">
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  onClick={() => ask(suggestion)}
                  className="flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius-pill)] border border-[var(--color-rule-2)] px-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--color-ink-2)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="flex flex-col gap-[var(--space-md)]" data-testid="assistant-conversation">
          {entries.map((entry) => (
            <li
              key={entry.id}
              data-testid="conversation-entry"
              className="flex flex-col gap-[var(--space-xs)]"
            >
              <p className="self-end rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] px-[var(--space-sm)] py-[var(--space-2xs)] text-[length:var(--text-sm)] font-medium text-[var(--color-accent)]">
                {entry.query}
              </p>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-sm)]">
                <AnswerBody answer={entry.answer} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="flex gap-[var(--space-xs)]">
        <label className="sr-only" htmlFor="assistant-input">
          Ask about your attendance
        </label>
        <input
          id="assistant-input"
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="e.g. can I skip 2 classes and still be safe?"
          className="min-h-11 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--color-rule-2)] bg-[var(--color-surface)] px-[var(--space-sm)] text-[length:var(--text-sm)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:border-[var(--color-neutral)] focus-visible:border-[var(--color-ink-2)]"
        />
        <button
          type="submit"
          disabled={!inputValue.trim()}
          className="min-h-11 shrink-0 rounded-[var(--radius-sm)] bg-[var(--color-accent)] px-[var(--space-md)] text-[length:var(--text-sm)] font-medium text-[var(--color-accent-ink)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 active:scale-95"
        >
          Ask
        </button>
      </form>
    </div>
  );
}
