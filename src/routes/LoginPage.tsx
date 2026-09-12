import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { homePathForRole } from "../lib/roles";
import Logo from "../components/shared/Logo";
import { staff, students } from "../mock";
import type { User } from "../mock/types";

const DEMO_STUDENTS = students.slice(0, 3);
const DEMO_FACULTY = staff.filter((u) => u.role === "faculty").slice(0, 3);
const DEMO_ADMIN = staff.filter((u) => u.role === "admin");

const ROLE_LABEL: Record<User["role"], string> = {
  student: "Student",
  faculty: "Faculty",
  admin: "Admin",
};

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
    <div className="mx-auto flex min-h-dvh max-w-[26rem] flex-col justify-center gap-[var(--space-xl)] px-[var(--page-gutter)] py-[var(--space-2xl)]">
      <div className="flex flex-col items-center gap-[var(--space-2xs)] text-center">
        <Logo size={40} />
        <span className="font-[var(--font-outlier)] text-sm font-medium tracking-[-0.01em] text-[var(--color-ink)]">
          Attendance Intelligence
        </span>
        <h1 className="text-[length:var(--text-xl)] font-bold text-[var(--color-ink)]">Sign in</h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-neutral)]">
          Prototype login — enter your campus email, or pick a demo account below. No password
          required.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--space-xs)]">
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

      <div className="flex flex-col gap-[var(--space-md)]">
        <div className="flex items-center gap-[var(--space-xs)]" aria-hidden="true">
          <div className="h-px flex-1 bg-[var(--color-rule)]" />
          <span className="text-[length:var(--text-xs)] text-[var(--color-muted)]">
            or continue as a demo account
          </span>
          <div className="h-px flex-1 bg-[var(--color-rule)]" />
        </div>

        {(
          [
            ["student", DEMO_STUDENTS],
            ["faculty", DEMO_FACULTY],
            ["admin", DEMO_ADMIN],
          ] as const
        ).map(([role, accounts]) => (
          <div key={role} className="flex flex-col gap-[var(--space-2xs)]">
            <span className="text-[length:var(--text-xs)] font-medium uppercase tracking-wide text-[var(--color-muted)]">
              {ROLE_LABEL[role]}
            </span>
            <div className="flex flex-col gap-[var(--space-2xs)]">
              {accounts.map((account) => (
                <DemoAccountButton key={account.id} account={account} onSelect={attemptLogin} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
