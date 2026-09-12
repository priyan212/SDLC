/* Hallmark · component: brand mark · genre: modern-minimal · theme: Coral
 * states: static (decorative, non-interactive)
 * contrast: pass (accent-ink ring/dot on accent fill, 46-50)
 */
export default function Logo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle cx="48" cy="48" r="48" fill="var(--color-accent)" />
      <circle
        cx="48"
        cy="48"
        r="28"
        fill="none"
        stroke="var(--color-accent-ink)"
        strokeWidth="9"
        strokeDasharray="130 46"
        strokeLinecap="round"
        transform="rotate(-40 48 48)"
      />
      <circle cx="74.5" cy="61" r="8.5" fill="var(--color-accent-ink)" />
    </svg>
  );
}
