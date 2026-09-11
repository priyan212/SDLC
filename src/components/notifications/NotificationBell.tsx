/* Hallmark · component: dropdown (notification bell) · genre: modern-minimal · theme: Coral
 * states: default · hover · focus · active · disabled · loading · error · success
 * contrast: pass (46-50)
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { NotificationItem } from "../../mock/types";

const MAX_VISIBLE = 8;
const SUCCESS_DISPLAY_MS = 1600;
/** Gap between the toggle and the panel, in px — mirrors --space-xs (0.5rem). */
const PANEL_GAP_PX = 8;
/** Inset from the viewport edge the panel is never allowed to cross — mirrors --page-gutter. */
const VIEWPORT_INSET_PX = 16;

const KIND_LABEL: Record<NotificationItem["kind"], string> = {
  threshold: "Threshold",
  forecast: "Forecast",
  system: "System",
};

const KIND_DOT_CLASS: Record<NotificationItem["kind"], string> = {
  threshold: "bg-[var(--color-danger)]",
  forecast: "bg-[var(--color-warning)]",
  system: "bg-[var(--color-info)]",
};

const dateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function formatDate(isoDate: string): string {
  return dateFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}

function BellIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7.5a5 5 0 0 1 10 0c0 2.6.7 4 1.4 4.7H2.6C3.3 11.5 4 10.1 4 7.5Z" />
      <path d="M7.2 14.5a1.8 1.8 0 0 0 3.6 0" />
    </svg>
  );
}

export interface NotificationBellProps {
  notifications: NotificationItem[];
  /** Data-fetch state for the panel body. Defaults to "default" — the real app never leaves this. */
  status?: "default" | "loading" | "error";
  disabled?: boolean;
}

export default function NotificationBell({
  notifications,
  status = "default",
  disabled = false,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [justMarkedAllRead, setJustMarkedAllRead] = useState(false);
  const [panelPos, setPanelPos] = useState<{ top: number; right: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => {
    if (!open) return;

    function reposition() {
      const toggle = toggleRef.current;
      if (!toggle) return;
      const rect = toggle.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      // Mirrors the panel's own w-[min(22rem, 100vw - 2*page-gutter)] Tailwind class.
      const panelWidth = Math.min(352, viewportWidth - VIEWPORT_INSET_PX * 2);
      const minRight = VIEWPORT_INSET_PX;
      const maxRight = viewportWidth - panelWidth - VIEWPORT_INSET_PX;
      const desiredRight = viewportWidth - rect.right;
      setPanelPos({
        top: rect.bottom + PANEL_GAP_PX,
        right: Math.min(Math.max(desiredRight, minRight), Math.max(maxRight, minRight)),
      });
    }

    reposition();
    window.addEventListener("resize", reposition);
    return () => window.removeEventListener("resize", reposition);
  }, [open]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.has(n.id)).length,
    [notifications, readIds],
  );
  const visible = useMemo(() => notifications.slice(0, MAX_VISIBLE), [notifications]);
  const hiddenCount = notifications.length - visible.length;

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      // The panel renders through a portal (so it can escape the header's
      // backdrop-blur, which would otherwise re-anchor its fixed position) —
      // it's a React descendant but not a DOM descendant of containerRef.
      if (containerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
    };
  }, []);

  function markAllRead() {
    setReadIds(new Set(notifications.map((n) => n.id)));
    setJustMarkedAllRead(true);
    if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
    successTimeoutRef.current = setTimeout(() => setJustMarkedAllRead(false), SUCCESS_DISPLAY_MS);
  }

  const badgeText = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <div ref={containerRef}>
      <button
        ref={toggleRef}
        type="button"
        disabled={disabled}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="notification-panel"
        aria-label={
          unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
        }
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink-2)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] before:absolute before:-inset-1.5 before:content-[''] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)] active:scale-95 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40"
      >
        <BellIcon />
        {status === "default" && unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-danger)] px-[var(--space-3xs)] font-[var(--font-outlier)] text-[9px] font-medium leading-none text-[var(--color-accent-ink)]"
          >
            {badgeText}
          </span>
        )}
      </button>

      {open &&
        panelPos &&
        createPortal(
          <div
            ref={panelRef}
            id="notification-panel"
            role="region"
            aria-label="Notifications"
            style={{ top: panelPos.top, right: panelPos.right }}
            className="fixed z-[var(--z-dropdown)] flex max-h-[70vh] w-[min(22rem,calc(100vw_-_(var(--page-gutter)*2)))] flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--color-rule)] bg-[var(--color-surface)] shadow-[var(--shadow-nav)]"
          >
            <div className="flex items-center justify-between gap-[var(--space-xs)] border-b border-[var(--color-rule)] px-[var(--space-sm)] py-[var(--space-xs)]">
              <span className="text-[length:var(--text-sm)] font-bold text-[var(--color-ink)]">
                Notifications
              </span>
              {status === "default" &&
                (justMarkedAllRead ? (
                  <span className="text-[length:var(--text-xs)] font-medium text-[var(--color-success)]">
                    All caught up
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={markAllRead}
                    disabled={notifications.length === 0 || unreadCount === 0}
                    className="rounded-[var(--radius-sm)] px-[var(--space-2xs)] py-[var(--space-3xs)] text-[length:var(--text-xs)] font-medium text-[var(--color-accent)] transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] hover:bg-[var(--color-accent-soft)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:text-[var(--color-neutral)] disabled:opacity-60"
                  >
                    Mark all as read
                  </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto">
              {status === "loading" && (
                <div role="status" className="flex flex-col gap-[var(--space-xs)] p-[var(--space-sm)]">
                  <span className="sr-only">Loading notifications…</span>
                  <ul aria-hidden="true" className="flex flex-col gap-[var(--space-xs)]">
                    {[0, 1, 2].map((i) => (
                      <li
                        key={i}
                        className="h-10 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-paper-2)]"
                      />
                    ))}
                  </ul>
                </div>
              )}

              {status === "error" && (
                <p className="px-[var(--space-sm)] py-[var(--space-md)] text-[length:var(--text-sm)] text-[var(--color-danger)]">
                  Couldn&rsquo;t load notifications.
                </p>
              )}

              {status === "default" && visible.length === 0 && (
                <p className="px-[var(--space-sm)] py-[var(--space-md)] text-[length:var(--text-sm)] text-[var(--color-neutral)]">
                  No notifications yet.
                </p>
              )}

              {status === "default" && visible.length > 0 && (
                <ul>
                  {visible.map((n) => {
                    const unread = !readIds.has(n.id);
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => setReadIds((prev) => new Set(prev).add(n.id))}
                          className="flex w-full items-center gap-[var(--space-xs)] border-b border-[var(--color-rule)] px-[var(--space-sm)] py-[var(--space-xs)] text-left transition-colors duration-[var(--dur-short)] ease-[var(--ease-out)] last:border-b-0 hover:bg-[var(--color-paper-2)]"
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 shrink-0 rounded-[var(--radius-pill)] ${
                              unread ? KIND_DOT_CLASS[n.kind] : "bg-[var(--color-rule-2)]"
                            }`}
                          />
                          <span className="flex flex-1 flex-col gap-[var(--space-3xs)]">
                            <span
                              className={`text-[length:var(--text-sm)] ${unread ? "font-medium text-[var(--color-ink)]" : "text-[var(--color-neutral)]"}`}
                            >
                              {n.message}
                            </span>
                            <span className="flex items-center gap-[var(--space-2xs)] text-[length:var(--text-xs)] text-[var(--color-muted)]">
                              <span>{KIND_LABEL[n.kind]}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-[var(--font-outlier)]">{formatDate(n.createdAt)}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {status === "default" && hiddenCount > 0 && (
                <p className="border-t border-[var(--color-rule)] px-[var(--space-sm)] py-[var(--space-2xs)] text-[length:var(--text-xs)] text-[var(--color-neutral)]">
                  +{hiddenCount} more
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
