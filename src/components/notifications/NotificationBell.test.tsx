import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotificationBell from "./NotificationBell";
import type { NotificationItem } from "../../mock/types";

function makeNotifications(): NotificationItem[] {
  return [
    {
      id: "n1",
      studentId: "student-1",
      subjectId: "subj-1",
      kind: "threshold",
      message: "Aarav Sharma's CS101 attendance is critical.",
      createdAt: "2026-02-10",
      read: false,
    },
    {
      id: "n2",
      studentId: "student-2",
      subjectId: "subj-1",
      kind: "forecast",
      message: "Diya Mehta's recent CS101 attendance is down 20 pts from their earlier pattern.",
      createdAt: "2026-02-09",
      read: false,
    },
    {
      id: "n3",
      subjectId: "subj-1",
      kind: "system",
      message: "CS101 session on 2026-02-08 was cancelled.",
      createdAt: "2026-02-08",
      read: false,
    },
  ];
}

describe("NotificationBell", () => {
  it("starts closed and shows the unread count badge", () => {
    render(<NotificationBell notifications={makeNotifications()} />);
    expect(screen.queryByRole("region", { name: /notifications/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /3 unread/i })).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("hides the badge when there are no notifications", () => {
    render(<NotificationBell notifications={[]} />);
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
  });

  it("opens the panel and lists every notification", async () => {
    const user = userEvent.setup();
    render(<NotificationBell notifications={makeNotifications()} />);

    await user.click(screen.getByRole("button", { name: /unread/i }));
    const panel = screen.getByRole("region", { name: /notifications/i });
    expect(panel).toBeInTheDocument();
    expect(screen.getByText(/Aarav Sharma's CS101/)).toBeInTheDocument();
    expect(screen.getByText(/Diya Mehta's recent CS101/)).toBeInTheDocument();
    expect(screen.getByText(/CS101 session on 2026-02-08/)).toBeInTheDocument();
  });

  it("shows an empty state when there are no notifications", async () => {
    const user = userEvent.setup();
    render(<NotificationBell notifications={[]} />);
    await user.click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByText(/no notifications yet/i)).toBeInTheDocument();
  });

  it("marks a single notification read on click and decrements the badge", async () => {
    const user = userEvent.setup();
    render(<NotificationBell notifications={makeNotifications()} />);

    await user.click(screen.getByRole("button", { name: /3 unread/i }));
    await user.click(screen.getByText(/Aarav Sharma's CS101/));

    expect(screen.getByRole("button", { name: /2 unread/i })).toBeInTheDocument();
  });

  it(
    "marks every notification read and shows a transient success confirmation",
    async () => {
      const user = userEvent.setup();
      render(<NotificationBell notifications={makeNotifications()} />);

      await user.click(screen.getByRole("button", { name: /3 unread/i }));
      await user.click(screen.getByRole("button", { name: /mark all as read/i }));

      expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();

      await waitFor(
        () =>
          expect(
            screen.getByRole("button", { name: /mark all as read/i }),
          ).toBeInTheDocument(),
        { timeout: 3000 },
      );
    },
    6000,
  );

  it(
    "disables 'mark all as read' once everything is already read",
    async () => {
      const user = userEvent.setup();
      render(<NotificationBell notifications={makeNotifications()} />);
      await user.click(screen.getByRole("button", { name: /3 unread/i }));
      await user.click(screen.getByRole("button", { name: /mark all as read/i }));

      await waitFor(
        () =>
          expect(screen.getByRole("button", { name: /mark all as read/i })).toBeDisabled(),
        { timeout: 3000 },
      );
    },
    6000,
  );

  it("closes the panel on Escape and returns focus to the toggle", async () => {
    const user = userEvent.setup();
    render(<NotificationBell notifications={makeNotifications()} />);

    const toggle = screen.getByRole("button", { name: /unread/i });
    await user.click(toggle);
    expect(screen.getByRole("region", { name: /notifications/i })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: /notifications/i })).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });

  it("closes the panel on an outside click", async () => {
    const user = userEvent.setup();
    render(<NotificationBell notifications={makeNotifications()} />);

    await user.click(screen.getByRole("button", { name: /unread/i }));
    expect(screen.getByRole("region", { name: /notifications/i })).toBeInTheDocument();

    await user.click(document.body);
    expect(screen.queryByRole("region", { name: /notifications/i })).not.toBeInTheDocument();
  });

  it("renders skeleton rows and no badge while loading", () => {
    render(<NotificationBell notifications={makeNotifications()} status="loading" />);
    expect(screen.queryByText("3")).not.toBeInTheDocument();
  });

  it("renders an error message in the panel body when status is error", async () => {
    const user = userEvent.setup();
    render(<NotificationBell notifications={makeNotifications()} status="error" />);
    await user.click(screen.getByRole("button", { name: /unread/i }));
    expect(screen.getByText(/couldn.t load notifications/i)).toBeInTheDocument();
  });

  it("does not open when disabled", async () => {
    const user = userEvent.setup();
    render(<NotificationBell notifications={makeNotifications()} disabled />);
    await user.click(screen.getByRole("button", { name: /unread/i }));
    expect(screen.queryByRole("region", { name: /notifications/i })).not.toBeInTheDocument();
  });

  it("caps the visible list and notes how many more exist", async () => {
    const many: NotificationItem[] = Array.from({ length: 12 }, (_, i) => ({
      id: `n-${i}`,
      studentId: `student-${i}`,
      subjectId: "subj-1",
      kind: "threshold",
      message: `Student ${i}'s CS101 attendance is at risk.`,
      createdAt: `2026-02-${String(20 - i).padStart(2, "0")}`,
      read: false,
    }));
    const user = userEvent.setup();
    render(<NotificationBell notifications={many} />);
    await user.click(screen.getByRole("button", { name: /12 unread/i }));
    expect(screen.getByText("9+")).toBeInTheDocument();
    expect(screen.getByText("+4 more")).toBeInTheDocument();
  });
});
