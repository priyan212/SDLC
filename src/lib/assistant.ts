import type {
  AttendanceRecord,
  ClassSession,
  Policy,
  RiskScore,
  Subject,
  User,
} from "../mock/types";
import {
  calculatePercentage,
  calculateRiskScore,
  projectPercentage,
  sessionsNeededForTarget,
} from "./attendance-calculations";

const DEFAULT_MIN_PERCENT = 75;

const BAND_LABEL: Record<RiskScore["band"], string> = {
  safe: "safe",
  watch: "watch",
  risk: "at risk",
  critical: "critical",
};

/** Ordinal rank so bands can be compared — higher is worse. */
const BAND_RANK: Record<RiskScore["band"], number> = {
  safe: 0,
  watch: 1,
  risk: 2,
  critical: 3,
};

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const SKIP_KEYWORDS = /\b(skip|skipping|skipped|miss|missing|bunk|bunking|absent)\b/i;
const RISK_KEYWORDS = /\b(risk|risky|dangerous|danger|safe)\b/i;
const STATUS_KEYWORDS = /\b(attendance|percentage|percent|how am i|status|doing)\b/i;
const RECOVERY_KEYWORDS = /\b(how many|need to attend|reach|hit|get to|recover)\b/i;

/** Requires the number to sit directly beside a day/class/session unit — so a bare ordinal like "6th" is never mistaken for a count. */
const COUNT_WITH_UNIT =
  /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(day|days|class|classes|session|sessions|lecture|lectures)\b/i;

const PERCENT_PATTERN = /(\d{1,3})\s*%/;

export type AssistantIntent =
  | "skip-projection"
  | "current-status"
  | "risk-check"
  | "recovery-target"
  | "fallback";

export interface StatusRow {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  currentPercent: number;
  minPercent: number;
  band: RiskScore["band"];
}

export interface SkipImpactRow extends StatusRow {
  upcomingAvailable: number;
  sessionsAssumedSkipped: number;
  projectedPercentAfterSkip: number;
  bandAfterSkip: RiskScore["band"];
  sessionsNeededToRecover: number;
  recoveryAchievable: boolean;
  maxPossiblePercentAfterSkip: number;
}

export interface RecoveryRow extends StatusRow {
  upcomingAvailable: number;
  targetPercent: number;
  sessionsNeeded: number;
  achievable: boolean;
  maxPossiblePercent: number;
}

export interface AssistantAnswer {
  intent: AssistantIntent;
  summary: string;
  statusRows?: StatusRow[];
  skipRows?: SkipImpactRow[];
  recoveryRows?: RecoveryRow[];
  assumptionNote?: string;
}

/** Extracts a session count sitting next to a day/class/session unit word. Returns null when none is found. */
export function extractSessionCount(query: string): number | null {
  const match = query.match(COUNT_WITH_UNIT);
  if (!match) return null;
  const raw = match[1].toLowerCase();
  return /^\d+$/.test(raw) ? Number(raw) : (NUMBER_WORDS[raw] ?? null);
}

/** Extracts a target percentage like "80%" or "reach 90 %". Returns null when none is found. */
export function extractTargetPercent(query: string): number | null {
  const match = query.match(PERCENT_PATTERN);
  if (!match) return null;
  const value = Number(match[1]);
  return value >= 0 && value <= 100 ? value : null;
}

/** Finds the first subject whose code appears in the query, case-insensitively. */
export function extractSubject(query: string, subjects: Subject[]): Subject | null {
  const upper = query.toUpperCase();
  return subjects.find((s) => upper.includes(s.code.toUpperCase())) ?? null;
}

export function detectIntent(query: string): AssistantIntent {
  if (SKIP_KEYWORDS.test(query)) return "skip-projection";
  if (RECOVERY_KEYWORDS.test(query) && PERCENT_PATTERN.test(query)) return "recovery-target";
  if (RISK_KEYWORDS.test(query)) return "risk-check";
  if (STATUS_KEYWORDS.test(query)) return "current-status";
  return "fallback";
}

function minPercentFor(subjectId: string, policies: Policy[]): number {
  return policies.find((p) => p.subjectId === subjectId)?.minPercent ?? DEFAULT_MIN_PERCENT;
}

function subjectsInScope(subjects: Subject[], filter: Subject | null): Subject[] {
  return filter ? [filter] : subjects;
}

export function getStatusRows(
  student: User,
  subjects: Subject[],
  sessions: ClassSession[],
  records: AttendanceRecord[],
  policies: Policy[],
  subjectFilter: Subject | null,
): StatusRow[] {
  return subjectsInScope(subjects, subjectFilter).map((subject) => {
    const subjectSessions = sessions.filter((s) => s.subjectId === subject.id);
    const pastRecords = records.filter(
      (r) => r.studentId === student.id && r.subjectId === subject.id,
    );
    const minPercent = minPercentFor(subject.id, policies);
    const currentPercent = calculatePercentage(pastRecords);
    const { band } = calculateRiskScore(pastRecords, subjectSessions, minPercent);
    return {
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      currentPercent,
      minPercent,
      band,
    };
  });
}

export function projectSkipImpact(
  student: User,
  subjects: Subject[],
  sessions: ClassSession[],
  records: AttendanceRecord[],
  policies: Policy[],
  skipCount: number,
  subjectFilter: Subject | null,
): SkipImpactRow[] {
  return subjectsInScope(subjects, subjectFilter).map((subject) => {
    const subjectSessions = sessions.filter((s) => s.subjectId === subject.id);
    const pastRecords = records.filter(
      (r) => r.studentId === student.id && r.subjectId === subject.id,
    );
    const upcoming = subjectSessions
      .filter((s) => s.status === "upcoming")
      .sort((a, b) => a.date.localeCompare(b.date));
    const minPercent = minPercentFor(subject.id, policies);
    const currentPercent = calculatePercentage(pastRecords);

    const appliedSkip = Math.min(skipCount, upcoming.length);
    const skipTargets = upcoming.slice(0, appliedSkip);
    const remainingUpcoming = upcoming.slice(appliedSkip);

    const projectedPercentAfterSkip = projectPercentage(
      pastRecords,
      upcoming,
      skipTargets.map((s) => ({ sessionId: s.id, hypotheticalStatus: "absent" as const })),
    );

    const syntheticAbsences: AttendanceRecord[] = skipTargets.map((s) => ({
      id: `assistant-projection-${s.id}`,
      studentId: student.id,
      sessionId: s.id,
      subjectId: subject.id,
      status: "absent",
      recordedAt: `${s.date}T00:00:00Z`,
      recordedBy: "assistant-projection",
      source: "system-import",
    }));
    const combinedRecords = [...pastRecords, ...syntheticAbsences];

    const { band: bandAfterSkip } = calculateRiskScore(
      combinedRecords,
      subjectSessions,
      minPercent,
    );
    const recovery = sessionsNeededForTarget(combinedRecords, remainingUpcoming, minPercent);

    return {
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      currentPercent,
      minPercent,
      band: calculateRiskScore(pastRecords, subjectSessions, minPercent).band,
      upcomingAvailable: upcoming.length,
      sessionsAssumedSkipped: appliedSkip,
      projectedPercentAfterSkip,
      bandAfterSkip,
      sessionsNeededToRecover: recovery.sessionsNeeded,
      recoveryAchievable: recovery.achievable,
      maxPossiblePercentAfterSkip: recovery.maxPossiblePercent,
    };
  });
}

export function getRecoveryRows(
  student: User,
  subjects: Subject[],
  sessions: ClassSession[],
  records: AttendanceRecord[],
  policies: Policy[],
  targetPercent: number | null,
  subjectFilter: Subject | null,
): RecoveryRow[] {
  return subjectsInScope(subjects, subjectFilter).map((subject) => {
    const subjectSessions = sessions.filter((s) => s.subjectId === subject.id);
    const pastRecords = records.filter(
      (r) => r.studentId === student.id && r.subjectId === subject.id,
    );
    const upcoming = subjectSessions.filter((s) => s.status === "upcoming");
    const minPercent = minPercentFor(subject.id, policies);
    const target = targetPercent ?? minPercent;
    const currentPercent = calculatePercentage(pastRecords);
    const { band } = calculateRiskScore(pastRecords, subjectSessions, minPercent);
    const plan = sessionsNeededForTarget(pastRecords, upcoming, target);

    return {
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      currentPercent,
      minPercent,
      band,
      upcomingAvailable: upcoming.length,
      targetPercent: target,
      sessionsNeeded: plan.sessionsNeeded,
      achievable: plan.achievable,
      maxPossiblePercent: plan.maxPossiblePercent,
    };
  });
}

function worstStatusRow(rows: StatusRow[]): StatusRow {
  return rows.reduce((worst, row) =>
    BAND_RANK[row.band] > BAND_RANK[worst.band] ? row : worst,
  );
}

function worstSkipRow(rows: SkipImpactRow[]): SkipImpactRow {
  return rows.reduce((worst, row) =>
    BAND_RANK[row.bandAfterSkip] > BAND_RANK[worst.bandAfterSkip]
      ? row
      : row.bandAfterSkip === worst.bandAfterSkip &&
          row.projectedPercentAfterSkip < worst.projectedPercentAfterSkip
        ? row
        : worst,
  );
}

function buildSkipSummary(rows: SkipImpactRow[], requestedCount: number): string {
  const headline = worstSkipRow(rows);
  const cappedNote =
    headline.sessionsAssumedSkipped < requestedCount
      ? ` (only ${headline.upcomingAvailable} session${headline.upcomingAvailable === 1 ? "" : "s"} remain in ${headline.subjectCode}, so that’s the most I can model there)`
      : "";

  const recoveryClause =
    headline.upcomingAvailable - headline.sessionsAssumedSkipped <= 0
      ? "there would be no sessions left afterward to recover with"
      : headline.sessionsNeededToRecover === 0
        ? "you would still be comfortably above the minimum"
        : headline.recoveryAchievable
          ? `you would need to attend at least ${headline.sessionsNeededToRecover} of your remaining ${headline.upcomingAvailable - headline.sessionsAssumedSkipped} session${headline.upcomingAvailable - headline.sessionsAssumedSkipped === 1 ? "" : "s"} in ${headline.subjectCode} to recover to ${headline.minPercent}%`
          : `even attending every remaining session in ${headline.subjectCode} would only reach ${headline.maxPossiblePercentAfterSkip}%, below the ${headline.minPercent}% minimum`;

  const riskWord =
    headline.bandAfterSkip === "safe"
      ? "still safe"
      : headline.bandAfterSkip === "watch"
        ? "in the watch band — no margin for another surprise"
        : headline.bandAfterSkip === "risk"
          ? "at risk"
          : "in the critical band";

  return (
    `Skipping ${headline.sessionsAssumedSkipped} session${headline.sessionsAssumedSkipped === 1 ? "" : "s"} in ${headline.subjectCode}${cappedNote} would ` +
    `project you to ${headline.projectedPercentAfterSkip}% against a ${headline.minPercent}% minimum — that leaves you ${riskWord}. ` +
    `After that, ${recoveryClause}.`
  );
}

function buildStatusSummary(rows: StatusRow[], intent: "current-status" | "risk-check"): string {
  const headline = worstStatusRow(rows);
  const verb = intent === "risk-check" ? "You’re currently" : "Right now you’re at";
  const bandClause =
    intent === "risk-check"
      ? `, which puts you in the ‘${BAND_LABEL[headline.band]}’ band`
      : ` — that’s the ‘${BAND_LABEL[headline.band]}’ band`;
  return `${verb} ${headline.currentPercent}% in ${headline.subjectCode} against a ${headline.minPercent}% minimum${bandClause}.`;
}

function buildRecoverySummary(rows: RecoveryRow[]): string {
  const headline = rows.reduce((worst, row) =>
    row.sessionsNeeded > worst.sessionsNeeded ? row : worst,
  );
  if (headline.upcomingAvailable === 0) {
    return `There are no upcoming sessions left in ${headline.subjectCode} to work with.`;
  }
  if (headline.sessionsNeeded === 0) {
    return `You already meet ${headline.targetPercent}% in ${headline.subjectCode} — no specific sessions required.`;
  }
  if (!headline.achievable) {
    return `${headline.targetPercent}% isn’t reachable in ${headline.subjectCode} anymore — attending every remaining session caps you at ${headline.maxPossiblePercent}%.`;
  }
  return (
    `To reach ${headline.targetPercent}% in ${headline.subjectCode}, attend at least ${headline.sessionsNeeded} of your ` +
    `next ${headline.upcomingAvailable} session${headline.upcomingAvailable === 1 ? "" : "s"}.`
  );
}

const FALLBACK_SUMMARY =
  "I can only answer from your real attendance record — try asking things like " +
  "“can I skip 2 classes and still be safe”, “what’s my attendance”, or “how many sessions do I need to reach 80%”.";

export interface AssistantContext {
  student: User;
  subjects: Subject[];
  sessions: ClassSession[];
  records: AttendanceRecord[];
  policies: Policy[];
}

export function answerQuery(query: string, context: AssistantContext): AssistantAnswer {
  const { student, subjects, sessions, records, policies } = context;
  const intent = detectIntent(query);
  const subjectFilter = extractSubject(query, subjects);

  if (intent === "skip-projection") {
    const requestedCount = extractSessionCount(query) ?? 1;
    const rows = projectSkipImpact(
      student,
      subjects,
      sessions,
      records,
      policies,
      requestedCount,
      subjectFilter,
    );
    const assumptionNote =
      extractSessionCount(query) === null
        ? `No specific count found — assuming ${requestedCount} session.`
        : undefined;
    return {
      intent,
      summary: buildSkipSummary(rows, requestedCount),
      skipRows: rows,
      assumptionNote,
    };
  }

  if (intent === "recovery-target") {
    const targetPercent = extractTargetPercent(query);
    const rows = getRecoveryRows(
      student,
      subjects,
      sessions,
      records,
      policies,
      targetPercent,
      subjectFilter,
    );
    return {
      intent,
      summary: buildRecoverySummary(rows),
      recoveryRows: rows,
    };
  }

  if (intent === "risk-check" || intent === "current-status") {
    const rows = getStatusRows(student, subjects, sessions, records, policies, subjectFilter);
    return {
      intent,
      summary: buildStatusSummary(rows, intent),
      statusRows: rows,
    };
  }

  return {
    intent: "fallback",
    summary: FALLBACK_SUMMARY,
    statusRows: getStatusRows(student, subjects, sessions, records, policies, subjectFilter),
  };
}
