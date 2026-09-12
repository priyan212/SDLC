import type {
  AttendanceRecord,
  AttendanceStatus,
  ClassSession,
  Policy,
  Subject,
  User,
} from "./types";

// Deterministic PRNG (mulberry32) so the dataset is reproducible across runs/tests.
function mulberry32(seed: number) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEED = 20260101;
const rng = mulberry32(SEED);

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function weightedPick<T extends string>(weights: Record<T, number>): T {
  const entries = Object.entries(weights) as [T, number][];
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return key;
  }
  return entries[entries.length - 1][0];
}

const FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditi", "Diya", "Ishaan", "Ananya", "Kabir", "Meera",
  "Rohan", "Saanvi", "Arjun", "Priya", "Vihaan", "Anika", "Reyansh", "Myra",
  "Sai", "Kiara", "Aryan", "Riya", "Dhruv", "Navya", "Yash", "Aisha",
  "Karan", "Simran", "Rahul", "Pooja", "Vikram", "Neha", "Aman", "Tara",
  "Nikhil", "Ira", "Siddharth", "Zara", "Manav", "Kavya", "Om", "Sara",
  "Devansh", "Anvi", "Raghav", "Amyra", "Harsh", "Nitya", "Kunal", "Alia",
  "Varun", "Ishita", "Aditya", "Trisha", "Rudra", "Vanya", "Shaurya", "Lakshmi",
  "Advait", "Radha", "Pranav", "Disha",
];
const LAST_NAMES = [
  "Sharma", "Verma", "Gupta", "Mehta", "Patel", "Iyer", "Nair", "Singh",
  "Kapoor", "Malhotra", "Rao", "Reddy", "Joshi", "Chawla", "Kulkarni", "Bose",
  "Mukherjee", "Desai", "Pillai", "Chopra",
];

const SUBJECTS: Array<Omit<Subject, "minAttendancePercent"> & { minAttendancePercent?: number }> = [
  { id: "subj-cs101", code: "CS101", name: "Data Structures", facultyId: "faculty-1" },
  { id: "subj-cs102", code: "CS102", name: "Database Systems", facultyId: "faculty-2" },
  { id: "subj-cs103", code: "CS103", name: "Operating Systems", facultyId: "faculty-3" },
  { id: "subj-ma101", code: "MA101", name: "Discrete Mathematics", facultyId: "faculty-4" },
  { id: "subj-hs101", code: "HS101", name: "Technical Communication", facultyId: "faculty-5" },
  { id: "subj-cs104", code: "CS104", name: "Software Engineering", facultyId: "faculty-6", minAttendancePercent: 80 },
];

const TOTAL_WEEKS = 14;
const ANCHOR_WEEK = 10; // sessions before this week are "past", after are "upcoming"
const SLOT_TIMES = ["09:00", "11:00", "14:00", "16:00"];

// Weeks from this point on use a student's post-decline rate, for the
// designated "decliners" below. Kept well inside ANCHOR_WEEK so both a
// meaningful "before" and "after" window land in past (observed) records —
// this is what gives the iteration-4 anomaly detector real before/after
// signal to find, distinct from the iteration-3 risk score's flat threshold.
const DECLINE_PIVOT_WEEK = 6;

/**
 * A student attends every (student x past session) pair, so a real-world
 * day-of-week effect (e.g. long-weekend Monday/Friday absences) has to be
 * baked into the generator itself — deterministically, not randomly per
 * viewer — for the iteration-4 day-of-week pattern view to have a genuine,
 * discoverable signal instead of pure noise.
 */
export function dayOfWeekAttendanceMultiplier(dayOfWeek: number): number {
  return dayOfWeek === 1 || dayOfWeek === 5 ? 0.92 : 1;
}

// Monday of week 1 of the semester.
const SEMESTER_START = new Date("2026-01-05T00:00:00Z");

function dateForWeekDay(week: number, dayOfWeek: number): string {
  const d = new Date(SEMESTER_START);
  d.setUTCDate(d.getUTCDate() + (week - 1) * 7 + dayOfWeek);
  return d.toISOString().slice(0, 10);
}

export interface GeneratedDataset {
  students: User[];
  staff: User[];
  subjects: Subject[];
  classSessions: ClassSession[];
  attendanceRecords: AttendanceRecord[];
  policies: Policy[];
  currentUserId: string;
}

const FACULTY_NAMES: Record<string, string> = {
  "faculty-1": "Devika Rao",
  "faculty-2": "Anil Krishnan",
  "faculty-3": "Meenakshi Pillai",
  "faculty-4": "Ravi Shastri",
  "faculty-5": "Lata Menon",
  "faculty-6": "Sunil Bhatia",
};

export function generateDataset(): GeneratedDataset {
  // ---- Students (2 cohorts, 30 each) ----
  const students: User[] = [];
  const usedNames = new Set<string>();
  for (let i = 1; i <= 60; i++) {
    let name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    while (usedNames.has(name)) name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    usedNames.add(name);
    const cohort = i <= 30 ? "A" : "B";
    students.push({
      id: `student-${String(i).padStart(2, "0")}`,
      name,
      role: "student",
      email: `${name.toLowerCase().replace(/\s+/g, ".")}.${cohort.toLowerCase()}@campus.edu`,
    });
  }

  // ---- Staff: one faculty account per subject, plus one admin ----
  const staff: User[] = SUBJECTS.map((s) => ({
    id: s.facultyId,
    name: FACULTY_NAMES[s.facultyId] ?? s.facultyId,
    role: "faculty",
    email: `${FACULTY_NAMES[s.facultyId].toLowerCase().replace(/\s+/g, ".")}@campus.edu`,
  }));
  staff.push({
    id: "admin-1",
    name: "Kavita Subramaniam",
    role: "admin",
    email: "kavita.subramaniam@campus.edu",
  });

  // ---- Subjects & policies ----
  const subjects: Subject[] = SUBJECTS.map((s) => ({
    ...s,
    minAttendancePercent: s.minAttendancePercent ?? 75,
  }));
  const policies: Policy[] = subjects.map((s, i) => ({
    id: `policy-${s.id}`,
    subjectId: s.id,
    minPercent: s.minAttendancePercent,
    graceSessions: i % 3 === 0 ? 2 : undefined,
  }));

  // ---- Class sessions: 2-3 sessions/week per subject across the semester ----
  const classSessions: ClassSession[] = [];
  const sessionWeek = new Map<string, number>();
  subjects.forEach((subject, subjIndex) => {
    const sessionsPerWeek = subjIndex % 2 === 0 ? 3 : 2;
    const weekdayOffsets = [1, 3, 5, 0, 2].slice(0, sessionsPerWeek); // Tue/Thu/Sat or Mon/Wed
    const slot = SLOT_TIMES[subjIndex % SLOT_TIMES.length];

    let sessionCounter = 0;
    for (let week = 1; week <= TOTAL_WEEKS; week++) {
      for (const dayOffset of weekdayOffsets) {
        sessionCounter++;
        const isCancelled = rng() < 0.04;
        const status: ClassSession["status"] = isCancelled
          ? "cancelled"
          : week < ANCHOR_WEEK
            ? "past"
            : week > ANCHOR_WEEK
              ? "upcoming"
              : dayOffset <= 3
                ? "past"
                : "upcoming";

        const sessionId = `session-${subject.id}-${sessionCounter}`;
        classSessions.push({
          id: sessionId,
          subjectId: subject.id,
          date: dateForWeekDay(week, dayOffset),
          slot,
          status,
        });
        sessionWeek.set(sessionId, week);
      }
    }
  });

  // ---- Per-student attendance-rate bias, spread across bands on purpose ----
  const studentRate = new Map<string, number>();
  students.forEach((student, i) => {
    const band = i % 5;
    // 2/5 high performers, 2/5 straddling the policy line, 1/5 at risk.
    const rate =
      band <= 1 ? 0.88 + rng() * 0.1 : // >90-98%
      band <= 3 ? 0.68 + rng() * 0.15 : // 68-83%, straddles 75%/80% policy lines
      0.45 + rng() * 0.2; // 45-65%, at risk
    studentRate.set(student.id, rate);
  });

  // A handful of students (spread across the performance bands, so a
  // decline isn't just re-deriving the risk score's static threshold) whose
  // rate drops meaningfully partway through the semester — a real
  // before/after behavioral change for iteration-4's anomaly detector to
  // find, on top of the flat per-student baseline above.
  const decliningStudentIds = new Set(
    students.filter((_, i) => i % 12 === 5).map((s) => s.id),
  );

  // ---- Attendance records: every (student x past/non-cancelled session) pair ----
  const attendanceRecords: AttendanceRecord[] = [];
  const pastSessionsBySubject = new Map<string, ClassSession[]>();
  for (const session of classSessions) {
    if (session.status !== "past") continue;
    const list = pastSessionsBySubject.get(session.subjectId) ?? [];
    list.push(session);
    pastSessionsBySubject.set(session.subjectId, list);
  }

  let recordCounter = 0;
  for (const subject of subjects) {
    const sessions = pastSessionsBySubject.get(subject.id) ?? [];
    for (const student of students) {
      const baseRate = studentRate.get(student.id)!;
      const isDecliner = decliningStudentIds.has(student.id);
      for (const session of sessions) {
        const week = sessionWeek.get(session.id) ?? 1;
        const preDeclineRate = isDecliner && week >= DECLINE_PIVOT_WEEK
          ? Math.max(0.15, baseRate - 0.35)
          : baseRate;
        const dayOfWeek = new Date(`${session.date}T00:00:00Z`).getUTCDay();
        const rate = preDeclineRate * dayOfWeekAttendanceMultiplier(dayOfWeek);

        recordCounter++;
        const attended = rng() < rate;
        const status: AttendanceStatus = attended
          ? "present"
          : weightedPick({ absent: 70, late: 15, excused: 15 });
        const source = weightedPick({
          "faculty-entry": 80,
          "system-import": 15,
          "self-report": 5,
        } as const);

        attendanceRecords.push({
          id: `record-${recordCounter}`,
          studentId: student.id,
          sessionId: session.id,
          subjectId: subject.id,
          status,
          recordedAt: `${session.date}T${session.slot}:00Z`,
          recordedBy:
            source === "faculty-entry"
              ? subject.facultyId
              : source === "system-import"
                ? "system"
                : student.id,
          source,
          note: status === "excused" ? "Medical leave on file" : undefined,
        });
      }
    }
  }

  // Designated "current user": a straddling-band student (id ending in the
  // straddling bands, i.e. i % 5 is 2 or 3) so Ledger/What-If have something
  // interesting to show near the policy line.
  const currentUser = students.find((_, i) => i % 5 === 2) ?? students[0];

  return {
    students,
    staff,
    subjects,
    classSessions,
    attendanceRecords,
    policies,
    currentUserId: currentUser.id,
  };
}
