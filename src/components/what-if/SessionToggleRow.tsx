import type { AttendanceStatus, ClassSession } from "../../mock/types";
import StatusPill from "../shared/StatusPill";

type Display =
  | { kind: "toggle"; hypotheticalStatus: "present" | "absent"; onToggle: (sessionId: string) => void }
  | { kind: "recorded"; status: AttendanceStatus }
  | { kind: "cancelled" };

interface Props {
  session: ClassSession;
  display: Display;
}

export default function SessionToggleRow({ session, display }: Props) {
  return (
    <li className="flex items-center justify-between gap-[var(--space-sm)] rounded-[var(--radius-md)] border border-[var(--color-rule)] p-[var(--space-sm)]">
      <div>
        <div className="text-[length:var(--text-sm)] font-medium">
          {session.date} · {session.slot}
        </div>
        {display.kind === "cancelled" && (
          <div className="text-[length:var(--text-xs)] text-[var(--color-neutral)]">
            Cancelled — not simulated
          </div>
        )}
      </div>

      {display.kind === "toggle" && (
        <button
          type="button"
          role="switch"
          aria-checked={display.hypotheticalStatus === "absent"}
          aria-label={`Mark ${session.date} session as ${
            display.hypotheticalStatus === "absent" ? "present" : "absent"
          }`}
          onClick={() => display.onToggle(session.id)}
          data-state={display.hypotheticalStatus}
          className={`rounded-[var(--radius-pill)] px-[var(--space-sm)] py-[var(--space-2xs)] text-[length:var(--text-xs)] font-medium transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] active:translate-y-px ${
            display.hypotheticalStatus === "absent"
              ? "bg-[var(--color-danger-soft)] text-[var(--color-danger)] hover:bg-[color-mix(in_oklch,var(--color-danger-soft)_70%,var(--color-danger)_10%)]"
              : "bg-[var(--color-success-soft)] text-[var(--color-success)] hover:bg-[color-mix(in_oklch,var(--color-success-soft)_70%,var(--color-success)_10%)]"
          }`}
        >
          {display.hypotheticalStatus === "absent" ? "Absent" : "Present"}
        </button>
      )}

      {display.kind === "recorded" && <StatusPill status={display.status} />}

      {display.kind === "cancelled" && (
        <span className="rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] px-[var(--space-xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium text-[var(--color-neutral)]">
          Cancelled
        </span>
      )}
    </li>
  );
}
