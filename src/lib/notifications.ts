import type {
  AttendanceRecord,
  ClassSession,
  NotificationItem,
  Policy,
  Subject,
  User,
} from "../mock/types";
import { calculateRiskScore, detectAttendanceAnomaly } from "./attendance-calculations";

const DEFAULT_MIN_PERCENT = 75;

const BAND_LABEL: Record<"risk" | "critical", string> = {
  risk: "at risk",
  critical: "critical",
};

/** Latest date among the given sessions, or null if none. Plain `YYYY-MM-DD` strings sort lexically. */
function latestSessionDate(sessions: ClassSession[]): string | null {
  return sessions.reduce<string | null>(
    (latest, s) => (latest === null || s.date > latest ? s.date : latest),
    null,
  );
}

export interface GenerateNotificationsInput {
  students: User[];
  subjects: Subject[];
  classSessions: ClassSession[];
  attendanceRecords: AttendanceRecord[];
  policies: Policy[];
}

/**
 * Deterministic notification feed built entirely from computed, real signals
 * — never fabricated. Three kinds, each derived from an existing calculation:
 *  - "threshold": a student's risk band for a subject is "risk" or "critical"
 *    (calculateRiskScore) — "watch" and "safe" don't warrant an alert.
 *  - "forecast": a genuine recent decline (detectAttendanceAnomaly).
 *  - "system": a class session was cancelled — not tied to any one student.
 * Sorted newest-first by createdAt; ties broken by id for a stable order.
 * Calling this twice with the same input always returns the same result.
 */
export function generateNotifications({
  students,
  subjects,
  classSessions,
  attendanceRecords,
  policies,
}: GenerateNotificationsInput): NotificationItem[] {
  const notifications: NotificationItem[] = [];

  for (const subject of subjects) {
    const minPercent =
      policies.find((p) => p.subjectId === subject.id)?.minPercent ?? DEFAULT_MIN_PERCENT;
    const subjectSessions = classSessions.filter((s) => s.subjectId === subject.id);
    const subjectRecords = attendanceRecords.filter((r) => r.subjectId === subject.id);

    for (const student of students) {
      const studentRecords = subjectRecords.filter((r) => r.studentId === student.id);
      if (studentRecords.length === 0) continue;

      const recordedDate = latestSessionDate(
        subjectSessions.filter((s) =>
          studentRecords.some((r) => r.sessionId === s.id),
        ),
      );
      if (recordedDate === null) continue;

      const { band } = calculateRiskScore(studentRecords, subjectSessions, minPercent);
      if (band === "risk" || band === "critical") {
        notifications.push({
          id: `notif-threshold-${student.id}-${subject.id}`,
          studentId: student.id,
          subjectId: subject.id,
          kind: "threshold",
          message: `${student.name}'s ${subject.code} attendance is ${BAND_LABEL[band]}.`,
          createdAt: recordedDate,
          read: false,
        });
      }

      const anomaly = detectAttendanceAnomaly(studentRecords, subjectSessions);
      if (anomaly) {
        notifications.push({
          id: `notif-forecast-${student.id}-${subject.id}`,
          studentId: student.id,
          subjectId: subject.id,
          kind: "forecast",
          message: `${student.name}'s recent ${subject.code} attendance is down ${anomaly.delta} pts from their earlier pattern.`,
          createdAt: recordedDate,
          read: false,
        });
      }
    }

    for (const session of subjectSessions) {
      if (session.status !== "cancelled") continue;
      notifications.push({
        id: `notif-system-${session.id}`,
        subjectId: subject.id,
        kind: "system",
        message: `${subject.code} session on ${session.date} was cancelled.`,
        createdAt: session.date,
        read: false,
      });
    }
  }

  return notifications.sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
  );
}
