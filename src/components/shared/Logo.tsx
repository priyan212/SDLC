import logoSrc from "../../assets/logo.png";

export default function Logo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src={logoSrc}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`shrink-0 rounded-[var(--radius-sm)] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
