import type {
  AttendanceRecord,
  ClassSession,
  Policy,
  RiskScore,
  Subject,
  User,
} from "../mock/types";
import {
  calculateDayOfWeekPattern,
  calculatePercentage,
  calculateRiskScore,
  calculateStreak,
  projectPercentage,
  sessionsNeededForTarget,
  type DayOfWeekPatternEntry,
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
  couple: 2,
  few: 3,
};

const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const SKIP_KEYWORDS = /\b(skip|skipping|skipped|miss|missing|bunk|bunking|absent)\b/i;
const RISK_KEYWORDS = /\b(risk|risky|dangerous|danger|safe)\b/i;
const STATUS_KEYWORDS = /\b(attendance|percentage|percent|how am i|status|doing)\b/i;
const RECOVERY_KEYWORDS = /\b(how many|need to attend|reach|hit|get to|recover)\b/i;
const WORST_SUBJECT_KEYWORDS =
  /\b(which subject|what subject|which class|which course|worst subject|most at risk|where should i (worry|focus))\b/i;
const STREAK_KEYWORDS = /\b(streak|in a row|consecutively|consecutive)\b/i;
const DAY_QUESTION_PHRASE = /\b(which day|what day|day of the week)\b/i;
const REMAINING_WORD = /\b(left|remain|remaining|remains)\b/i;
const CLASS_UNIT_WORD = /\b(class|classes|session|sessions|lecture|lectures)\b/i;

/** Requires the number to sit directly beside a day/class/session unit (an optional "of" allowed between, for "a couple of days") — so a bare ordinal like "6th" is never mistaken for a count. */
const COUNT_WITH_UNIT =
  /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|couple|few)\s+(?:of\s+)?(day|days|class|classes|session|sessions|lecture|lectures)\b/i;

const PERCENT_PATTERN = /(\d{1,3})\s*%/;

export type AssistantIntent =
  | "skip-projection"
  | "current-status"
  | "risk-check"
  | "recovery-target"
  | "streak-check"
  | "day-pattern"
  | "worst-subject"
  | "sessions-remaining"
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
  /** Set only when the question was scoped to one weekday (e.g. "should I skip Fridays"). */
  weekdayLabel: string | null;
  /** Sessions available to skip from — the weekday pool when weekday-scoped, otherwise all upcoming. */
  upcomingAvailable: number;
  sessionsAssumedSkipped: number;
  /** All remaining upcoming sessions (any day) left to recover with after the skip. */
  recoveryPoolAvailable: number;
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

export interface StreakRow extends StatusRow {
  streakLength: number;
  streakStatus: "present" | "absent";
}

export interface SessionsRemainingRow extends StatusRow {
  upcomingAvailable: number;
}

export interface AssistantAnswer {
  intent: AssistantIntent;
  summary: string;
  statusRows?: StatusRow[];
  skipRows?: SkipImpactRow[];
  recoveryRows?: RecoveryRow[];
  streakRows?: StreakRow[];
  dayPatternRows?: DayOfWeekPatternEntry[];
  sessionsRemainingRows?: SessionsRemainingRow[];
  assumptionNote?: string;
  /** Set when a subject was inherited from an earlier turn rather than named in this one. */
  contextNote?: string;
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

/**
 * Finds the subject named in the query — by code, by its full name, or by a
 * single significant word from its name (e.g. "software" for "Software
 * Engineering"). The word fallback only fires when that word belongs to
 * exactly one subject in scope — an ambiguous word shared by two subject
 * names (e.g. two "... Systems" courses) is never used to guess between them.
 */
export function extractSubject(query: string, subjects: Subject[]): Subject | null {
  const upper = query.toUpperCase();
  const byCode = subjects.find((s) => upper.includes(s.code.toUpperCase()));
  if (byCode) return byCode;

  const lower = query.toLowerCase();
  const byFullName = subjects.find((s) => lower.includes(s.name.toLowerCase()));
  if (byFullName) return byFullName;

  const subjectsByWord = new Map<string, Subject[]>();
  for (const subject of subjects) {
    for (const word of subject.name.toLowerCase().split(/\s+/)) {
      if (word.length <= 3) continue;
      const matches = subjectsByWord.get(word) ?? [];
      matches.push(subject);
      subjectsByWord.set(word, matches);
    }
  }
  for (const [word, matches] of subjectsByWord) {
    if (matches.length === 1 && new RegExp(`\\b${word}\\b`).test(lower)) {
      return matches[0];
    }
  }
  return null;
}

/** Extracts a weekday name (singular or plural, e.g. "Friday"/"Fridays"). Returns 0 (Sunday) - 6 (Saturday), or null. */
export function extractWeekday(query: string): number | null {
  const lower = query.toLowerCase();
  for (let day = 0; day < WEEKDAY_LABELS.length; day++) {
    if (new RegExp(`\\b${WEEKDAY_LABELS[day].toLowerCase()}s?\\b`).test(lower)) return day;
  }
  return null;
}

export function detectIntent(query: string): AssistantIntent {
  if (WORST_SUBJECT_KEYWORDS.test(query)) return "worst-subject";
  if (STREAK_KEYWORDS.test(query)) return "streak-check";

  const weekday = extractWeekday(query);
  const hasSkipWord = SKIP_KEYWORDS.test(query);
  if (DAY_QUESTION_PHRASE.test(query) || (weekday !== null && !hasSkipWord)) return "day-pattern";
  if (hasSkipWord) return "skip-projection";

  if (REMAINING_WORD.test(query) && CLASS_UNIT_WORD.test(query)) return "sessions-remaining";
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

export function getStreakRows(
  student: User,
  subjects: Subject[],
  sessions: ClassSession[],
  records: AttendanceRecord[],
  policies: Policy[],
  subjectFilter: Subject | null,
): StreakRow[] {
  return subjectsInScope(subjects, subjectFilter).map((subject) => {
    const subjectSessions = sessions.filter((s) => s.subjectId === subject.id);
    const pastRecords = records.filter(
      (r) => r.studentId === student.id && r.subjectId === subject.id,
    );
    const minPercent = minPercentFor(subject.id, policies);
    const currentPercent = calculatePercentage(pastRecords);
    const { band } = calculateRiskScore(pastRecords, subjectSessions, minPercent);
    const streak = calculateStreak(pastRecords, subjectSessions);
    return {
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      currentPercent,
      minPercent,
      band,
      streakLength: streak.length,
      streakStatus: streak.status,
    };
  });
}

export function getSessionsRemainingRows(
  student: User,
  subjects: Subject[],
  sessions: ClassSession[],
  records: AttendanceRecord[],
  policies: Policy[],
  subjectFilter: Subject | null,
): SessionsRemainingRow[] {
  return subjectsInScope(subjects, subjectFilter).map((subject) => {
    const subjectSessions = sessions.filter((s) => s.subjectId === subject.id);
    const pastRecords = records.filter(
      (r) => r.studentId === student.id && r.subjectId === subject.id,
    );
    const minPercent = minPercentFor(subject.id, policies);
    const currentPercent = calculatePercentage(pastRecords);
    const { band } = calculateRiskScore(pastRecords, subjectSessions, minPercent);
    const upcomingAvailable = subjectSessions.filter((s) => s.status === "upcoming").length;
    return {
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      currentPercent,
      minPercent,
      band,
      upcomingAvailable,
    };
  });
}

/**
 * Day-of-week attendance pattern for this student, scoped to one subject or
 * aggregated across every subject in scope. Reuses the same deterministic
 * calculation the Insights dashboard uses cohort-wide — here computed over
 * just this student's own records.
 */
export function getDayPatternRows(
  student: User,
  subjects: Subject[],
  sessions: ClassSession[],
  records: AttendanceRecord[],
  subjectFilter: Subject | null,
): DayOfWeekPatternEntry[] {
  const scopedSubjects = subjectsInScope(subjects, subjectFilter);
  const subjectIds = new Set(scopedSubjects.map((s) => s.id));
  const scopedSessions = sessions.filter((s) => subjectIds.has(s.subjectId));
  const scopedRecords = records.filter(
    (r) => r.studentId === student.id && subjectIds.has(r.subjectId),
  );
  return calculateDayOfWeekPattern(scopedRecords, scopedSessions);
}

export function projectSkipImpact(
  student: User,
  subjects: Subject[],
  sessions: ClassSession[],
  records: AttendanceRecord[],
  policies: Policy[],
  skipCount: number,
  subjectFilter: Subject | null,
  weekdayFilter: number | null = null,
): SkipImpactRow[] {
  return subjectsInScope(subjects, subjectFilter).map((subject) => {
    const subjectSessions = sessions.filter((s) => s.subjectId === subject.id);
    const pastRecords = records.filter(
      (r) => r.studentId === student.id && r.subjectId === subject.id,
    );
    const upcomingAll = subjectSessions
      .filter((s) => s.status === "upcoming")
      .sort((a, b) => a.date.localeCompare(b.date));
    const weekdayPool =
      weekdayFilter === null
        ? upcomingAll
        : upcomingAll.filter(
            (s) => new Date(`${s.date}T00:00:00Z`).getUTCDay() === weekdayFilter,
          );

    const minPercent = minPercentFor(subject.id, policies);
    const currentPercent = calculatePercentage(pastRecords);

    const appliedSkip = Math.min(skipCount, weekdayPool.length);
    const skipTargets = weekdayPool.slice(0, appliedSkip);
    const skipIds = new Set(skipTargets.map((s) => s.id));
    const remainingUpcoming = upcomingAll.filter((s) => !skipIds.has(s.id));

    const projectedPercentAfterSkip = projectPercentage(
      pastRecords,
      upcomingAll,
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
      weekdayLabel: weekdayFilter === null ? null : WEEKDAY_LABELS[weekdayFilter],
      upcomingAvailable: weekdayPool.length,
      sessionsAssumedSkipped: appliedSkip,
      recoveryPoolAvailable: remainingUpcoming.length,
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
  return rows.reduce((worst, row) => (BAND_RANK[row.band] > BAND_RANK[worst.band] ? row : worst));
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
  const unitWord = headline.weekdayLabel ? `${headline.weekdayLabel} session` : "session";
  const cappedNote =
    headline.sessionsAssumedSkipped < requestedCount
      ? ` (only ${headline.upcomingAvailable} ${unitWord}${headline.upcomingAvailable === 1 ? "" : "s"} remain in ${headline.subjectCode}, so that’s the most I can model there)`
      : "";

  const recoveryClause =
    headline.recoveryPoolAvailable <= 0
      ? "there would be no sessions left afterward to recover with"
      : headline.sessionsNeededToRecover === 0
        ? "you would still be comfortably above the minimum"
        : headline.recoveryAchievable
          ? `you would need to attend at least ${headline.sessionsNeededToRecover} of your remaining ${headline.recoveryPoolAvailable} session${headline.recoveryPoolAvailable === 1 ? "" : "s"} in ${headline.subjectCode} to recover to ${headline.minPercent}%`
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
    `Skipping ${headline.sessionsAssumedSkipped} ${unitWord}${headline.sessionsAssumedSkipped === 1 ? "" : "s"} in ${headline.subjectCode}${cappedNote} would ` +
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
  const headline = rows.reduce((worst, row) => (row.sessionsNeeded > worst.sessionsNeeded ? row : worst));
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

function buildWorstSubjectSummary(rows: StatusRow[]): string {
  if (rows.length === 1) {
    const only = rows[0];
    return `${only.subjectCode} is the only subject in scope — you’re at ${only.currentPercent}% (${BAND_LABEL[only.band]}) against a ${only.minPercent}% minimum.`;
  }
  const sorted = [...rows].sort(
    (a, b) => BAND_RANK[b.band] - BAND_RANK[a.band] || a.currentPercent - b.currentPercent,
  );
  const worst = sorted[0];
  const rest = sorted
    .slice(1)
    .map((r) => r.subjectCode)
    .join(", ");
  return (
    `Your most at-risk subject is ${worst.subjectCode} at ${worst.currentPercent}% (${BAND_LABEL[worst.band]}) ` +
    `against a ${worst.minPercent}% minimum. Ranked after that: ${rest}.`
  );
}

function buildStreakSummary(rows: StreakRow[]): string {
  const worstAbsent = rows
    .filter((r) => r.streakStatus === "absent" && r.streakLength > 0)
    .reduce<StreakRow | null>(
      (worst, r) => (!worst || r.streakLength > worst.streakLength ? r : worst),
      null,
    );
  if (worstAbsent) {
    return `Your longest current miss-streak is ${worstAbsent.streakLength} session${worstAbsent.streakLength === 1 ? "" : "s"} in a row in ${worstAbsent.subjectCode}.`;
  }
  const bestPresent = rows.reduce((best, r) => (r.streakLength > best.streakLength ? r : best));
  return `No active miss-streaks — you’re on a ${bestPresent.streakLength}-session attendance streak in ${bestPresent.subjectCode}.`;
}

function buildSessionsRemainingSummary(rows: SessionsRemainingRow[]): string {
  if (rows.length === 1) {
    const only = rows[0];
    return `${only.subjectCode} has ${only.upcomingAvailable} session${only.upcomingAvailable === 1 ? "" : "s"} left this semester.`;
  }
  const total = rows.reduce((sum, r) => sum + r.upcomingAvailable, 0);
  const breakdown = rows.map((r) => `${r.subjectCode}: ${r.upcomingAvailable}`).join(", ");
  return `You have ${total} session${total === 1 ? "" : "s"} left across your subjects — ${breakdown}.`;
}

function buildDayPatternSummary(
  rows: DayOfWeekPatternEntry[],
  subjectFilter: Subject | null,
): string {
  if (rows.length === 0) {
    return "There isn’t enough session history yet to see a day-of-week pattern.";
  }
  const scopeLabel = subjectFilter ? ` in ${subjectFilter.code}` : " across your subjects";
  const worst = rows.reduce((w, r) => (r.percent < w.percent ? r : w));
  const best = rows.reduce((b, r) => (r.percent > b.percent ? r : b));
  if (worst.dayOfWeek === best.dayOfWeek) {
    return `${worst.dayLabel} is your only real data point${scopeLabel} so far, at ${worst.percent}%.`;
  }
  return (
    `${worst.dayLabel} is your weakest day${scopeLabel}, at ${worst.percent}% attendance — ` +
    `${best.dayLabel} is your strongest, at ${best.percent}%.`
  );
}

const FALLBACK_SUMMARY =
  "I can only answer from your real attendance record — try asking things like " +
  "“can I skip 2 classes and still be safe”, “what’s my attendance”, “which subject am I most at risk in”, " +
  "“how many classes are left in Software Engineering”, or “how many sessions do I need to reach 80%”.";

export interface AssistantContext {
  student: User;
  subjects: Subject[];
  sessions: ClassSession[];
  records: AttendanceRecord[];
  policies: Policy[];
}

function buildAnswer(
  context: AssistantContext,
  intent: AssistantIntent,
  subjectFilter: Subject | null,
  skipCount: number,
  targetPercent: number | null,
  weekday: number | null,
  contextNote: string | undefined,
): AssistantAnswer {
  const { student, subjects, sessions, records, policies } = context;

  if (intent === "skip-projection") {
    const rows = projectSkipImpact(
      student,
      subjects,
      sessions,
      records,
      policies,
      skipCount,
      subjectFilter,
      weekday,
    );
    return { intent, summary: buildSkipSummary(rows, skipCount), skipRows: rows, contextNote };
  }

  if (intent === "recovery-target") {
    const rows = getRecoveryRows(
      student,
      subjects,
      sessions,
      records,
      policies,
      targetPercent,
      subjectFilter,
    );
    return { intent, summary: buildRecoverySummary(rows), recoveryRows: rows, contextNote };
  }

  if (intent === "streak-check") {
    const rows = getStreakRows(student, subjects, sessions, records, policies, subjectFilter);
    return { intent, summary: buildStreakSummary(rows), streakRows: rows, contextNote };
  }

  if (intent === "day-pattern") {
    const rows = getDayPatternRows(student, subjects, sessions, records, subjectFilter);
    return {
      intent,
      summary: buildDayPatternSummary(rows, subjectFilter),
      dayPatternRows: rows,
      contextNote,
    };
  }

  if (intent === "worst-subject") {
    const rows = getStatusRows(student, subjects, sessions, records, policies, subjectFilter);
    return { intent, summary: buildWorstSubjectSummary(rows), statusRows: rows, contextNote };
  }

  if (intent === "sessions-remaining") {
    const rows = getSessionsRemainingRows(
      student,
      subjects,
      sessions,
      records,
      policies,
      subjectFilter,
    );
    return {
      intent,
      summary: buildSessionsRemainingSummary(rows),
      sessionsRemainingRows: rows,
      contextNote,
    };
  }

  if (intent === "risk-check" || intent === "current-status") {
    const rows = getStatusRows(student, subjects, sessions, records, policies, subjectFilter);
    return { intent, summary: buildStatusSummary(rows, intent), statusRows: rows, contextNote };
  }

  return {
    intent: "fallback",
    summary: FALLBACK_SUMMARY,
    statusRows: getStatusRows(student, subjects, sessions, records, policies, subjectFilter),
    contextNote,
  };
}

/** Stateless single-shot answer — every entity is (re-)extracted from this query alone. */
export function answerQuery(query: string, context: AssistantContext): AssistantAnswer {
  const intent = detectIntent(query);
  const subjectFilter = extractSubject(query, context.subjects);
  const requestedCount = extractSessionCount(query);
  const targetPercent = extractTargetPercent(query);
  const weekday = extractWeekday(query);

  const answer = buildAnswer(
    context,
    intent,
    subjectFilter,
    requestedCount ?? 1,
    targetPercent,
    weekday,
    undefined,
  );

  if (intent === "skip-projection" && requestedCount === null) {
    answer.assumptionNote = "No specific count found — assuming 1 session.";
  }
  return answer;
}

/**
 * What a follow-up carries forward from the previous turn: which subject,
 * skip count, and recovery target were last established, plus the last
 * intent (so a bare fragment like "what about MA101?" resolves to "the same
 * question, different subject" rather than falling back to a generic reply).
 */
export interface AssistantMemory {
  intent: AssistantIntent;
  subjectId: string | null;
  skipCount: number | null;
  targetPercent: number | null;
}

const SCOPE_RESET_KEYWORDS =
  /\b(all subjects|overall|in general|every subject|across (all )?subjects|any subject)\b/i;

/**
 * Conversation-aware answer: a query that doesn't independently name a
 * subject, count, or intent inherits those from the previous turn, so short
 * follow-ups ("what about MA101?", "and CS102?") work without repeating the
 * whole question. Entities named explicitly in the new query always win.
 */
export function answerConversationally(
  query: string,
  context: AssistantContext,
  memory: AssistantMemory | null,
): { answer: AssistantAnswer; memory: AssistantMemory } {
  const rawIntent = detectIntent(query);
  const rawSubject = extractSubject(query, context.subjects);
  const rawCount = extractSessionCount(query);
  const rawTarget = extractTargetPercent(query);
  const weekday = extractWeekday(query);
  const resetScope = SCOPE_RESET_KEYWORDS.test(query);

  const intent: AssistantIntent = rawIntent !== "fallback" ? rawIntent : (memory?.intent ?? "fallback");

  const carriedSubject = !rawSubject && !resetScope && memory?.subjectId != null;
  const subjectId = resetScope ? null : (rawSubject?.id ?? memory?.subjectId ?? null);
  const subjectFilter = subjectId ? (context.subjects.find((s) => s.id === subjectId) ?? null) : null;

  const resolvedSkipCount = rawCount ?? memory?.skipCount ?? null;
  const targetPercent = rawTarget ?? memory?.targetPercent ?? null;

  const contextNote =
    carriedSubject && subjectFilter
      ? `Still talking about ${subjectFilter.code} — name another subject to switch.`
      : undefined;

  const answer = buildAnswer(
    context,
    intent,
    subjectFilter,
    resolvedSkipCount ?? 1,
    targetPercent,
    weekday,
    contextNote,
  );

  if (intent === "skip-projection" && resolvedSkipCount === null) {
    answer.assumptionNote = "No specific count found — assuming 1 session.";
  }

  return {
    answer,
    memory: { intent, subjectId, skipCount: resolvedSkipCount, targetPercent },
  };
}
