import { generateDataset } from "./generate";

export * from "./types";

const dataset = generateDataset();

export const students = dataset.students;
export const subjects = dataset.subjects;
export const classSessions = dataset.classSessions;
export const attendanceRecords = dataset.attendanceRecords;
export const policies = dataset.policies;

export const currentUser = dataset.students.find(
  (s) => s.id === dataset.currentUserId,
)!;
