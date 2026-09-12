import { generateDataset } from "./generate";
import type { User } from "./types";

export * from "./types";

const dataset = generateDataset();

export const students = dataset.students;
export const staff = dataset.staff;
export const subjects = dataset.subjects;
export const classSessions = dataset.classSessions;
export const attendanceRecords = dataset.attendanceRecords;
export const policies = dataset.policies;

/** Every account that can log in — students plus faculty/admin staff. */
export const allUsers: User[] = [...dataset.students, ...dataset.staff];

/** The student a fresh demo login defaults to when quick-logging in as "a student". */
export const defaultDemoStudentId = dataset.currentUserId;
