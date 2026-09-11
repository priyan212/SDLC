import { NavLink, Outlet } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/ledger", label: "Ledger" },
  { to: "/what-if", label: "What-If" },
  { to: "/recovery", label: "Recovery" },
  { to: "/dashboard", label: "Dashboard" },
];

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  [
    "whitespace-nowrap rounded-[var(--radius-pill)] px-3 py-1.5 text-sm font-medium transition-colors",
    "duration-[var(--dur-short)] ease-[var(--ease-out)]",
    isActive
      ? "bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
      : "text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)]",
  ].join(" ");

export default function AppLayout() {
  return (
    <div className="min-h-dvh bg-[var(--color-paper)] text-[var(--color-ink)]">
      <header className="sticky top-0 z-[var(--z-sticky)] flex justify-center px-[var(--space-md)] pt-[var(--space-md)]">
        <nav
          aria-label="Primary"
          className="inline-flex max-w-full items-center gap-[var(--space-xs)] rounded-[var(--radius-pill)] border border-[var(--color-rule)] bg-[color-mix(in_oklch,var(--color-paper)_82%,transparent)] px-[var(--space-sm)] py-[var(--space-2xs)] shadow-[var(--shadow-nav)] backdrop-blur-md"
        >
          <span
            aria-hidden="true"
            className="whitespace-nowrap px-[var(--space-xs)] font-[var(--font-outlier)] text-sm font-medium tracking-[-0.01em] text-[var(--color-ink)] sm:hidden"
          >
            AI
          </span>
          <span className="hidden whitespace-nowrap px-[var(--space-xs)] font-[var(--font-outlier)] text-sm font-medium tracking-[-0.01em] text-[var(--color-ink)] sm:inline">
            Attendance Intelligence
          </span>
          <div className="h-4 w-px shrink-0 bg-[var(--color-rule)]" aria-hidden="true" />
          <ul className="flex items-center gap-[var(--space-3xs)]">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className={NAV_LINK_CLASS}>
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
