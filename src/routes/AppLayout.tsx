import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import NotificationBell from "../components/notifications/NotificationBell";
import { generateNotifications } from "../lib/notifications";
import { attendanceRecords, classSessions, policies, students, subjects } from "../mock";

const NAV_ITEMS = [
  { to: "/ledger", label: "Ledger" },
  { to: "/what-if", label: "What-If" },
  { to: "/recovery", label: "Recovery" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/insights", label: "Insights" },
  { to: "/assistant", label: "Assistant" },
];

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  [
    "whitespace-nowrap rounded-[var(--radius-pill)] px-3 py-1.5 text-sm font-medium transition-colors",
    "duration-[var(--dur-short)] ease-[var(--ease-out)]",
    isActive
      ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
      : "text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)]",
  ].join(" ");

const MOBILE_NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  [
    "block rounded-[var(--radius-sm)] px-[var(--space-sm)] py-[var(--space-xs)] text-sm font-medium transition-colors",
    "duration-[var(--dur-short)] ease-[var(--ease-out)]",
    isActive
      ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
      : "text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)]",
  ].join(" ");

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {open ? (
        <path d="M4 4 L14 14 M14 4 L4 14" />
      ) : (
        <path d="M2.5 5 H15.5 M2.5 9 H15.5 M2.5 13 H15.5" />
      )}
    </svg>
  );
}

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const notifications = useMemo(
    () =>
      generateNotifications({
        students,
        subjects,
        classSessions,
        attendanceRecords,
        policies,
      }),
    [],
  );

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (!navRef.current?.contains(event.target as Node)) setMenuOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="min-h-dvh bg-[var(--color-paper)] text-[var(--color-ink)]">
      <header className="sticky top-0 z-[var(--z-sticky)] flex justify-center px-[var(--space-md)] pt-[var(--space-md)]">
        <nav
          ref={navRef}
          aria-label="Primary"
          className={`inline-flex max-w-full flex-col items-stretch border border-[var(--color-rule)] bg-[color-mix(in_oklch,var(--color-paper)_82%,transparent)] shadow-[var(--shadow-nav)] backdrop-blur-md transition-[border-radius] duration-[var(--dur-short)] ease-[var(--ease-out)] ${
            menuOpen ? "rounded-[var(--radius-panel)]" : "rounded-[var(--radius-pill)]"
          }`}
        >
          <div className="flex items-center gap-[var(--space-xs)] px-[var(--space-sm)] py-[var(--space-2xs)]">
            <span
              aria-hidden="true"
              className="whitespace-nowrap px-[var(--space-xs)] font-[var(--font-outlier)] text-sm font-medium tracking-[-0.01em] text-[var(--color-ink)] sm:hidden"
            >
              AI
            </span>
            <span className="hidden whitespace-nowrap px-[var(--space-xs)] font-[var(--font-outlier)] text-sm font-medium tracking-[-0.01em] text-[var(--color-ink)] sm:inline">
              Attendance Intelligence
            </span>
            <div
              className="hidden h-4 w-px shrink-0 bg-[var(--color-rule)] sm:block"
              aria-hidden="true"
            />

            {/* >=sm: every route fits inline in the pill */}
            <ul className="hidden items-center gap-[var(--space-3xs)] sm:flex">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={NAV_LINK_CLASS}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>

            <div className="ml-auto flex items-center gap-[var(--space-2xs)]">
              <NotificationBell notifications={notifications} />

              {/* <sm: the same link list would overflow the pill, so it collapses behind a disclosure */}
              <button
                ref={toggleRef}
                type="button"
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-menu"
                aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                onClick={() => setMenuOpen((open) => !open)}
                className="relative flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink-2)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] before:absolute before:-inset-2 before:content-[''] hover:bg-[var(--color-paper-2)] active:scale-95 sm:hidden"
              >
                <MenuIcon open={menuOpen} />
              </button>
            </div>
          </div>

          <ul
            id="mobile-nav-menu"
            hidden={!menuOpen}
            className="flex flex-col gap-[var(--space-3xs)] border-t border-[var(--color-rule)] px-[var(--space-2xs)] py-[var(--space-xs)] sm:hidden"
          >
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={MOBILE_NAV_LINK_CLASS}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto max-w-[var(--page-max)] px-[var(--page-gutter)] py-[var(--space-xl)] sm:px-[var(--space-lg)]">
        <Outlet />
      </main>
    </div>
  );
}
