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

const policies: Policy[] = [{ id: "policy-cs101", subjectId: cs101.id, minPercent: 75 }];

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

  return {
    student,
    subjects: [cs101],
    sessions: [...past, ...upcoming],
    records,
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
});
