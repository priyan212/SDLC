export type UserRole = "student" | "faculty" | "admin";

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  facultyId: string;
  minAttendancePercent: number;
}

export type SessionStatus = "past" | "upcoming" | "cancelled";

export interface ClassSession {
  id: string;
  subjectId: string;
  date: string;
  slot: string;
  status: SessionStatus;
}

export type AttendanceStatus = "present" | "absent" | "excused" | "late";

export interface AttendanceRecord {
  id: string;
  studentId: string;
  sessionId: string;
  subjectId: string;
  status: AttendanceStatus;
  recordedAt: string;
  recordedBy: string;
  source: "faculty-entry" | "self-report" | "system-import";
  note?: string;
}

export interface Policy {
  id: string;
  subjectId: string;
  minPercent: number;
  graceSessions?: number;
}

// Forward stubs for later iterations — kept here so the model doesn't need reshaping then.
export interface RiskScore {
  id: string;
  studentId: string;
  subjectId: string;
  score: number;
  band: "safe" | "watch" | "risk" | "critical";
  computedAt: string;
}

export interface NotificationItem {
  id: string;
  /** Absent for a "system" notification not tied to any one student (e.g. a cancelled session). */
  studentId?: string;
  subjectId?: string;
  kind: "threshold" | "forecast" | "system";
  message: string;
  createdAt: string;
  read: boolean;
}

// What-If is an overlay only — never persisted into AttendanceRecord[].
export interface WhatIfChoice {
  sessionId: string;
  hypotheticalStatus: Extract<AttendanceStatus, "present" | "absent">;
}
