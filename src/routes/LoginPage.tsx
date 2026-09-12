/* Hallmark · pre-emit critique: P4 H4 E4 S4 R4 V4
 * macrostructure: split-panel auth (custom, app-scope — not a marketing catalog pick)
 * genre: modern-minimal · theme: Coral · enrichment: Tier-A hand-built SVG (tiled brand motif, 8% opacity)
 */
import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { homePathForRole } from "../lib/roles";
import Logo from "../components/shared/Logo";
import { staff, students } from "../mock";
import type { User, UserRole } from "../mock/types";

const DEMO_STUDENTS = students.slice(0, 3);
const DEMO_FACULTY = staff.filter((u) => u.role === "faculty").slice(0, 3);
const DEMO_ADMIN = staff.filter((u) => u.role === "admin");

const ROLE_LABEL: Record<UserRole, string> = {
  student: "Student",
  faculty: "Faculty",
  admin: "Admin",
};

const ROLE_ACCOUNTS: Record<UserRole, User[]> = {
  student: DEMO_STUDENTS,
  faculty: DEMO_FACULTY,
  admin: DEMO_ADMIN,
};

const ROLE_ORDER: UserRole[] = ["student", "faculty", "admin"];

function DemoAccountButton({ account, onSelect }: { account: User; onSelect: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(account.email)}
      className="flex w-full flex-col items-start gap-[var(--space-3xs)] rounded-[var(--radius-md)] border border-[var(--color-rule)] bg-[var(--color-surface)] px-[var(--space-sm)] py-[var(--space-xs)] text-left transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
    >
      <span className="text-[length:var(--text-sm)] font-medium text-[var(--color-ink)]">
        {account.name}
      </span>
      <span className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">
        {account.email}
      </span>
    </button>
  );
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>("student");

  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? homePathForRole(user.role)} replace />;
  }

  function attemptLogin(identifier: string) {
    if (login(identifier)) {
      setError(null);
    } else {
      setError("No account found with that email.");
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    attemptLogin(email);
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* Brand panel — real estate for the mark + product voice; collapses away below lg
          so the form card gets full width on phones/tablets instead of being squeezed. */}
      <div className="relative hidden overflow-hidden bg-[var(--color-ink)] lg:flex lg:flex-col lg:justify-between lg:px-[var(--space-2xl)] lg:py-[var(--space-2xl)]">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.08]"
        >
          <pattern id="login-orbit-tile" width="120" height="120" patternUnits="userSpaceOnUse">
            <circle
              cx="60"
              cy="60"
              r="34"
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="8"
              strokeDasharray="150 65"
              strokeLinecap="round"
              transform="rotate(-40 60 60)"
            />
            <circle cx="93" cy="82" r="9" fill="var(--color-accent)" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#login-orbit-tile)" />
        </svg>

        <div className="relative flex items-center gap-[var(--space-xs)]">
          <Logo size={36} />
          <span className="font-[var(--font-outlier)] text-base font-medium tracking-[-0.01em] text-[var(--color-paper)]">
            Attendance Intelligence
          </span>
        </div>

        <div className="relative flex max-w-[26rem] flex-col gap-[var(--space-xs)]">
          <p className="text-[length:var(--text-lg)] font-medium leading-snug text-[var(--color-paper)]">
            Every ledger entry, risk score, and forecast is computed from real records.
          </p>
          <p className="text-[length:var(--text-sm)] text-[color-mix(in_oklch,var(--color-paper)_65%,transparent)]">
            Deterministic, never estimated — for students, faculty, and admins alike.
          </p>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-[var(--color-paper)] px-[var(--page-gutter)] py-[var(--space-2xl)] sm:px-[var(--space-lg)]">
        <div className="w-full max-w-[26rem] rounded-[var(--radius-panel)] border border-[var(--color-rule)] bg-[var(--color-surface)] p-[var(--space-lg)] shadow-[var(--shadow-nav)] sm:p-[var(--space-xl)]">
          <div className="flex flex-col items-center gap-[var(--space-2xs)] text-center lg:items-start lg:text-left">
            <div className="flex items-center gap-[var(--space-2xs)] lg:hidden">
              <Logo size={32} />
              <span className="font-[var(--font-outlier)] text-sm font-medium tracking-[-0.01em] text-[var(--color-ink)]">
                Attendance Intelligence
              </span>
            </div>
            <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">Sign in</h1>
            <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
              Prototype login — enter your campus email, or pick a demo account below. No password
              required.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-[var(--space-lg)] flex flex-col gap-[var(--space-xs)]">
            <label className="flex flex-col gap-[var(--space-3xs)] text-[length:var(--text-sm)]">
              <span className="text-[var(--color-ink-2)]">Campus email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="rounded-[var(--radius-sm)] border border-[var(--color-rule-2)] bg-[var(--color-surface)] px-[var(--space-sm)] py-[var(--space-xs)] text-[var(--color-ink)] outline-none transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] placeholder:text-[var(--color-muted)] hover:border-[var(--color-neutral)] focus-visible:border-[var(--color-focus)] focus-visible:ring-2 focus-visible:ring-[var(--color-focus)]"
              />
            </label>

            {error && (
              <p role="alert" className="text-[length:var(--text-sm)] text-[var(--color-danger)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="mt-[var(--space-2xs)] rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)] font-medium text-[var(--color-accent-ink)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:opacity-90 active:scale-[0.98]"
            >
              Log in
            </button>
          </form>

          <div className="mt-[var(--space-lg)] flex flex-col gap-[var(--space-sm)]">
            <div className="flex items-center gap-[var(--space-xs)]" aria-hidden="true">
              <div className="h-px flex-1 bg-[var(--color-rule)]" />
              <span className="text-[length:var(--text-xs)] text-[var(--color-muted)]">
                demo accounts
              </span>
              <div className="h-px flex-1 bg-[var(--color-rule)]" />
            </div>

            <div
              role="group"
              aria-label="Demo account role"
              className="flex gap-[var(--space-3xs)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] p-[var(--space-3xs)]"
            >
              {ROLE_ORDER.map((role) => (
                <button
                  key={role}
                  type="button"
                  aria-pressed={activeRole === role}
                  onClick={() => setActiveRole(role)}
                  className={`flex-1 whitespace-nowrap rounded-[var(--radius-pill)] px-[var(--space-xs)] py-[var(--space-2xs)] text-[length:var(--text-xs)] font-medium transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] ${
                    activeRole === role
                      ? "bg-[var(--color-surface)] text-[var(--color-ink)] shadow-[var(--shadow-whisper)]"
                      : "text-[var(--color-ink-2)] hover:text-[var(--color-ink)]"
                  }`}
                >
                  {ROLE_LABEL[role]}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-[var(--space-2xs)]">
              {ROLE_ACCOUNTS[activeRole].map((account) => (
                <DemoAccountButton key={account.id} account={account} onSelect={attemptLogin} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
