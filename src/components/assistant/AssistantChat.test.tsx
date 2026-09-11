import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssistantChat from "./AssistantChat";
import type {
  AttendanceRecord,
  ClassSession,
  Policy,
  Subject,
  User,
} from "../../mock/types";
import type { AssistantContext } from "../../lib/assistant";

const student: User = {
  id: "student-1",
  name: "Priya Rao",
  role: "student",
  email: "priya.rao@campus.edu",
};

const cs101: Subject = {
  id: "subj-cs101",
  code: "CS101",
  name: "Data Structures",
  facultyId: "faculty-1",
  minAttendancePercent: 75,
};

const ma101: Subject = {
  id: "subj-ma101",
  code: "MA101",
  name: "Discrete Mathematics",
  facultyId: "faculty-2",
  minAttendancePercent: 75,
};

const cs104: Subject = {
  id: "subj-cs104",
  code: "CS104",
  name: "Software Engineering",
  facultyId: "faculty-6",
  minAttendancePercent: 80,
};

const policies: Policy[] = [
  { id: "policy-cs101", subjectId: cs101.id, minPercent: 75 },
  { id: "policy-ma101", subjectId: ma101.id, minPercent: 75 },
  { id: "policy-cs104", subjectId: cs104.id, minPercent: 80 },
];

function buildContext(): AssistantContext {
  const past: ClassSession[] = Array.from({ length: 8 }, (_, i) => ({
    id: `past-${i + 1}`,
    subjectId: cs101.id,
    date: `2026-01-${String(i + 1).padStart(2, "0")}`,
    slot: "09:00",
    status: "past",
  }));
  const upcoming: ClassSession[] = Array.from({ length: 4 }, (_, i) => ({
    id: `upcoming-${i + 1}`,
    subjectId: cs101.id,
    date: `2026-04-${String(i + 1).padStart(2, "0")}`,
    slot: "09:00",
    status: "upcoming",
  }));
  const records: AttendanceRecord[] = past.map((s) => ({
    id: `record-${s.id}`,
    studentId: student.id,
    sessionId: s.id,
    subjectId: cs101.id,
    status: "present",
    recordedAt: `${s.date}T09:00:00Z`,
    recordedBy: cs101.facultyId,
    source: "faculty-entry",
  }));

  const ma101Session: ClassSession = {
    id: "ma101-past-1",
    subjectId: ma101.id,
    date: "2026-01-01",
    slot: "11:00",
    status: "past",
  };
  const ma101Record: AttendanceRecord = {
    id: "ma101-record-1",
    studentId: student.id,
    sessionId: ma101Session.id,
    subjectId: ma101.id,
    status: "present",
    recordedAt: "2026-01-01T11:00:00Z",
    recordedBy: ma101.facultyId,
    source: "faculty-entry",
  };

  const cs104Past: ClassSession = {
    id: "cs104-past-1",
    subjectId: cs104.id,
    date: "2026-01-01",
    slot: "13:00",
    status: "past",
  };
  const cs104Upcoming: ClassSession[] = Array.from({ length: 3 }, (_, i) => ({
    id: `cs104-upcoming-${i + 1}`,
    subjectId: cs104.id,
    date: `2026-04-${String(i + 10).padStart(2, "0")}`,
    slot: "13:00",
    status: "upcoming",
  }));
  const cs104Record: AttendanceRecord = {
    id: "cs104-record-1",
    studentId: student.id,
    sessionId: cs104Past.id,
    subjectId: cs104.id,
    status: "present",
    recordedAt: "2026-01-01T13:00:00Z",
    recordedBy: cs104.facultyId,
    source: "faculty-entry",
  };

  return {
    student,
    subjects: [cs101, ma101, cs104],
    sessions: [...past, ...upcoming, ma101Session, cs104Past, ...cs104Upcoming],
    records: [...records, ma101Record, cs104Record],
    policies,
  };
}

describe("AssistantChat", () => {
  it("shows suggested prompts before any question is asked", () => {
    render(<AssistantChat context={buildContext()} />);
    expect(screen.getByRole("button", { name: /what.s my attendance/i })).toBeInTheDocument();
  });

  it("answers a typed question and shows the question + answer in the conversation", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    const input = screen.getByLabelText(/ask about your attendance/i);
    await user.type(input, "what's my attendance");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    const conversation = screen.getByTestId("assistant-conversation");
    expect(within(conversation).getByText("what's my attendance")).toBeInTheDocument();
    expect(within(conversation).getAllByText(/CS101/).length).toBeGreaterThan(0);
  });

  it("clears the input after asking", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    const input = screen.getByLabelText(/ask about your attendance/i) as HTMLInputElement;
    await user.type(input, "what's my attendance");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    expect(input.value).toBe("");
  });

  it("asks immediately when a suggestion chip is clicked", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    await user.click(screen.getByRole("button", { name: /what.s my attendance/i }));

    expect(screen.getByTestId("assistant-conversation")).toBeInTheDocument();
  });

  it("disables Ask when the input is empty", () => {
    render(<AssistantChat context={buildContext()} />);
    expect(screen.getByRole("button", { name: /^ask$/i })).toBeDisabled();
  });

  it("renders the skip-impact stats table for a skip question", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    const input = screen.getByLabelText(/ask about your attendance/i);
    await user.type(input, "can I skip 2 classes and still be safe");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    const conversation = screen.getByTestId("assistant-conversation");
    expect(within(conversation).getAllByText(/2 of 4/).length).toBeGreaterThan(0);
  });

  it("supports asking multiple questions in sequence", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    const input = screen.getByLabelText(/ask about your attendance/i);
    await user.type(input, "what's my attendance");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));
    await user.type(input, "how many sessions do I need to reach 90%");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    const conversation = screen.getByTestId("assistant-conversation");
    expect(within(conversation).getAllByText(/CS101/).length).toBeGreaterThan(1);
  });

  it("switches scope to a newly-named subject in a follow-up, dropping the old one", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    const input = screen.getByLabelText(/ask about your attendance/i);
    await user.type(input, "what's my attendance in CS101");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));
    await user.type(input, "what about MA101?");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    const conversation = screen.getByTestId("assistant-conversation");
    const entries = within(conversation).getAllByTestId("conversation-entry");
    const secondEntry = entries[1];
    expect(within(secondEntry).getAllByText(/MA101/).length).toBeGreaterThan(0);
    expect(within(secondEntry).queryByText(/CS101/)).not.toBeInTheDocument();
  });

  it("shows a context note when a subject carries over into a follow-up", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    const input = screen.getByLabelText(/ask about your attendance/i);
    await user.type(input, "what's my attendance in CS101");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));
    await user.type(input, "am I on a streak?");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    const conversation = screen.getByTestId("assistant-conversation");
    expect(within(conversation).getByText(/still talking about cs101/i)).toBeInTheDocument();
  });

  it("offers suggestion chips for the newer intents (streak, worst-subject, day pattern)", () => {
    render(<AssistantChat context={buildContext()} />);
    expect(screen.getByRole("button", { name: /most at-risk subject/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /my current streak/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /worst day of the week/i })).toBeInTheDocument();
  });

  it("offers a suggestion chip for sessions remaining", () => {
    render(<AssistantChat context={buildContext()} />);
    expect(screen.getByRole("button", { name: /classes left this term/i })).toBeInTheDocument();
  });

  it("answers 'how many software classes left' by matching Software Engineering from one word", async () => {
    const user = userEvent.setup();
    render(<AssistantChat context={buildContext()} />);

    const input = screen.getByLabelText(/ask about your attendance/i);
    await user.type(input, "how many software classes left");
    await user.click(screen.getByRole("button", { name: /^ask$/i }));

    const conversation = screen.getByTestId("assistant-conversation");
    expect(within(conversation).getAllByText(/CS104/).length).toBeGreaterThan(0);
    expect(within(conversation).getByText(/3 sessions left/i)).toBeInTheDocument();
  });
});
