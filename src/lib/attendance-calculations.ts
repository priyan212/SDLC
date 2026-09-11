import type {
  AttendanceRecord,
  ClassSession,
  RiskScore,
  WhatIfChoice,
} from "../mock/types";

/** Statuses that count as "attended" for percentage/streak purposes. */
const ATTENDED_STATUSES = new Set(["present", "late"]);

function isAttended(status: AttendanceRecord["status"]): boolean {
  return ATTENDED_STATUSES.has(status);
}

/**
 * Percentage of records that count as attended. Excused absences are
 * excluded from both numerator and denominator (they don't count against
 * the student, but don't count as attendance either).
 */
export function calculatePercentage(records: AttendanceRecord[]): number {
  const counted = records.filter((r) => r.status !== "excused");
  if (counted.length === 0) return 100;
  const attended = counted.filter((r) => isAttended(r.status)).length;
  return Math.round((attended / counted.length) * 1000) / 10;
}

export interface StreakResult {
  status: "present" | "absent";
  length: number;
}

/**
 * Current streak, computed from records ordered by their session date
 * (most recent first). Excused records are skipped — they neither extend
 * nor break a streak.
 */
export function calculateStreak(
  records: AttendanceRecord[],
  sessions: ClassSession[],
): StreakResult {
  const sessionDate = new Map(sessions.map((s) => [s.id, s.date]));
  const ordered = [...records]
    .filter((r) => r.status !== "excused" && sessionDate.has(r.sessionId))
    .sort((a, b) =>
      (sessionDate.get(b.sessionId) ?? "").localeCompare(
        sessionDate.get(a.sessionId) ?? "",
      ),
    );

  if (ordered.length === 0) return { status: "present", length: 0 };

  const streakStatus: StreakResult["status"] = isAttended(ordered[0].status)
    ? "present"
    : "absent";

  let length = 0;
  for (const record of ordered) {
    const attended = isAttended(record.status);
    const matches = streakStatus === "present" ? attended : !attended;
    if (!matches) break;
    length++;
  }

  return { status: streakStatus, length };
}

/**
 * Projects the attendance percentage if the given What-If choices for
 * upcoming sessions were to happen, on top of the real past records.
 * Never mutates or reads from anything beyond its arguments — callers are
 * responsible for keeping this separate from the official ledger.
 */
export function projectPercentage(
  pastRecords: AttendanceRecord[],
  futureSessions: ClassSession[],
  whatIfChoices: WhatIfChoice[],
): number {
  const choiceBySession = new Map(
    whatIfChoices.map((c) => [c.sessionId, c.hypotheticalStatus]),
  );

  const counted = pastRecords.filter((r) => r.status !== "excused");
  let attended = counted.filter((r) => isAttended(r.status)).length;
  let total = counted.length;

  for (const session of futureSessions) {
    const hypothetical = choiceBySession.get(session.id) ?? "present";
    total++;
    if (hypothetical === "present") attended++;
  }

  if (total === 0) return 100;
  return Math.round((attended / total) * 1000) / 10;
}

export interface RecoveryPlan {
  /** Minimum upcoming sessions to attend, clamped to the number available. */
  sessionsNeeded: number;
  /** Whether attending `sessionsNeeded` (out of what's available) actually reaches the target. */
  achievable: boolean;
  /** Best percentage reachable if every remaining upcoming session is attended. */
  maxPossiblePercent: number;
}

/**
 * Minimum number of upcoming sessions a student must attend to reach
 * `targetPercent`, assuming every unattended upcoming session counts against
 * them (mirrors `projectPercentage`'s denominator: every upcoming session
 * lands in the record, only attendance of it is a choice).
 */
export function sessionsNeededForTarget(
  pastRecords: AttendanceRecord[],
  upcomingSessions: ClassSession[],
  targetPercent: number,
): RecoveryPlan {
  const counted = pastRecords.filter((r) => r.status !== "excused");
  const attended = counted.filter((r) => isAttended(r.status)).length;
  const total = counted.length;
  const available = upcomingSessions.length;
  const finalTotal = total + available;

  const maxPossiblePercent =
    finalTotal === 0
      ? 100
      : Math.round(((attended + available) / finalTotal) * 1000) / 10;

  if (finalTotal === 0) {
    return { sessionsNeeded: 0, achievable: true, maxPossiblePercent };
  }

  const requiredAttended = (targetPercent / 100) * finalTotal;
  const rawNeeded = Math.ceil(requiredAttended - attended);
  const sessionsNeeded = Math.min(Math.max(rawNeeded, 0), available);

  return {
    sessionsNeeded,
    achievable: maxPossiblePercent >= targetPercent,
    maxPossiblePercent,
  };
}

/**
 * Deterministic risk score (0-100, higher = more at risk) from real computed
 * inputs only — current percentage vs. the policy threshold, plus the
 * direction and length of the current streak. No randomness, no invented
 * numbers: same inputs always produce the same score.
 */
export function calculateRiskScore(
  records: AttendanceRecord[],
  sessions: ClassSession[],
  minPercent: number,
): Pick<RiskScore, "score" | "band"> {
  const percent = calculatePercentage(records);
  const streak = calculateStreak(records, sessions);
  const deficit = minPercent - percent;

  // At exactly the policy line (deficit 0) with no streak, this centers in
  // "watch" (25-49) rather than "risk" — meeting the minimum isn't itself
  // a crisis, but it leaves no margin.
  let score = 40 + deficit * 2;

  const streakWeight = Math.min(streak.length, 5);
  score += streak.status === "absent" ? streakWeight * 4 : -streakWeight * 2;

  score = Math.max(0, Math.min(100, Math.round(score)));

  const band: RiskScore["band"] =
    score >= 75 ? "critical" : score >= 50 ? "risk" : score >= 25 ? "watch" : "safe";

  return { score, band };
}

const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export interface DayOfWeekPatternEntry {
  dayOfWeek: number; // 0 (Sunday) - 6 (Saturday), ISO-ish JS Date.getUTCDay()
  dayLabel: string;
  percent: number;
  sessionCount: number;
}

/**
 * Attendance percentage broken down by the day of week the session fell on.
 * Only returns days the subject actually meets on — never fabricates a row
 * for a day with zero sessions. Session dates are plain `YYYY-MM-DD`
 * strings, parsed as UTC so the weekday can't drift with the viewer's
 * timezone.
 */
export function calculateDayOfWeekPattern(
  records: AttendanceRecord[],
  sessions: ClassSession[],
): DayOfWeekPatternEntry[] {
  const sessionDay = new Map(
    sessions.map((s) => [s.id, new Date(`${s.date}T00:00:00Z`).getUTCDay()]),
  );

  const byDay = new Map<number, AttendanceRecord[]>();
  for (const record of records) {
    const day = sessionDay.get(record.sessionId);
    if (day === undefined) continue;
    const list = byDay.get(day) ?? [];
    list.push(record);
    byDay.set(day, list);
  }

  return Array.from(byDay.entries())
    .map(([dayOfWeek, dayRecords]) => ({
      dayOfWeek,
      dayLabel: DAY_LABELS[dayOfWeek],
      percent: calculatePercentage(dayRecords),
      sessionCount: dayRecords.length,
    }))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}

/** Most recent sessions treated as "current behavior" for anomaly detection. */
const ANOMALY_RECENT_WINDOW = 6;
/** Earlier sessions needed to trust the baseline isn't just noise. */
const ANOMALY_MIN_BASELINE_SESSIONS = 4;
/** Minimum baseline-vs-recent drop, in percentage points, to flag at all. */
const ANOMALY_DECLINE_THRESHOLD = 15;

export interface AttendanceAnomaly {
  recentPercent: number;
  baselinePercent: number;
  /** baselinePercent - recentPercent — always positive when a flag is returned. */
  delta: number;
  recentSessionCount: number;
  baselineSessionCount: number;
}

/**
 * Flags a genuine, neutral behavioral change: the student's most recent
 * sessions run meaningfully below their own earlier baseline for this
 * subject. Deliberately one-directional — an improvement is never flagged,
 * this exists to surface "something changed," not to police attendance.
 * Returns null when there's too little history to trust a comparison, or
 * when there's no meaningful decline. Callers pass records/sessions already
 * scoped to one student + one subject.
 */
export function detectAttendanceAnomaly(
  records: AttendanceRecord[],
  sessions: ClassSession[],
): AttendanceAnomaly | null {
  const sessionDate = new Map(sessions.map((s) => [s.id, s.date]));
  const sorted = [...records]
    .filter((r) => sessionDate.has(r.sessionId))
    .sort((a, b) =>
      (sessionDate.get(a.sessionId) ?? "").localeCompare(
        sessionDate.get(b.sessionId) ?? "",
      ),
    );

  if (sorted.length < ANOMALY_RECENT_WINDOW + ANOMALY_MIN_BASELINE_SESSIONS) {
    return null;
  }

  const recent = sorted.slice(-ANOMALY_RECENT_WINDOW);
  const baseline = sorted.slice(0, -ANOMALY_RECENT_WINDOW);

  const recentPercent = calculatePercentage(recent);
  const baselinePercent = calculatePercentage(baseline);
  const delta = Math.round((baselinePercent - recentPercent) * 10) / 10;

  if (delta < ANOMALY_DECLINE_THRESHOLD) return null;

  return {
    recentPercent,
    baselinePercent,
    delta,
    recentSessionCount: recent.length,
    baselineSessionCount: baseline.length,
  };
}

