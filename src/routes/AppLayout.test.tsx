import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AppLayout from "./AppLayout";

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={["/ledger"]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="ledger" element={<p>Ledger content</p>} />
          <Route path="dashboard" element={<p>Dashboard content</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("AppLayout mobile nav disclosure", () => {
  it("starts with the mobile menu closed", () => {
    renderLayout();
    expect(document.getElementById("mobile-nav-menu")).toHaveAttribute("hidden");
  });

  it("opens the mobile menu when the toggle is clicked, and closes it again on a second click", async () => {
    const user = userEvent.setup();
    renderLayout();

    const toggle = screen.getByRole("button", { name: /open navigation menu/i });
    await user.click(toggle);
    expect(document.getElementById("mobile-nav-menu")).not.toHaveAttribute("hidden");

    const closeToggle = screen.getByRole("button", { name: /close navigation menu/i });
    await user.click(closeToggle);
    expect(document.getElementById("mobile-nav-menu")).toHaveAttribute("hidden");
  });

  it("closes the mobile menu when Escape is pressed, and returns focus to the toggle", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByRole("button", { name: /open navigation menu/i }));
    expect(document.getElementById("mobile-nav-menu")).not.toHaveAttribute("hidden");

    await user.keyboard("{Escape}");
    expect(document.getElementById("mobile-nav-menu")).toHaveAttribute("hidden");
    expect(screen.getByRole("button", { name: /open navigation menu/i })).toHaveFocus();
  });

  it("closes the mobile menu after navigating via one of its links", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByRole("button", { name: /open navigation menu/i }));
    const mobileMenu = document.getElementById("mobile-nav-menu")!;
    const dashboardLink = within(mobileMenu).getByRole("link", { name: /dashboard/i });
    await user.click(dashboardLink);

    expect(document.getElementById("mobile-nav-menu")).toHaveAttribute("hidden");
  });

  it("closes the mobile menu on an outside click", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(screen.getByRole("button", { name: /open navigation menu/i }));
    expect(document.getElementById("mobile-nav-menu")).not.toHaveAttribute("hidden");

    await user.click(document.body);
    expect(document.getElementById("mobile-nav-menu")).toHaveAttribute("hidden");
  });
});
