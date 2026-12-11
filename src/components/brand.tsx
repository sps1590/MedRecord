import { useId } from "react";
import { cn } from "@/lib/utils";

/** The app mark: a report sheet with a pulse line. */
export function LogoMark({ className }: { className?: string }) {
  // Each copy needs its own gradient id: a copy hidden on small screens would otherwise blank the others.
  const gradient = `rs-g-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8", className)}>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="oklch(0.62 0.12 190)" />
          <stop offset="1" stopColor="oklch(0.5 0.11 215)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradient})`} />
      <path d="M10 7.5h8.5l4 4V24a1.5 1.5 0 0 1-1.5 1.5H10A1.5 1.5 0 0 1 8.5 24V9A1.5 1.5 0 0 1 10 7.5Z" fill="white" opacity=".96" />
      <path d="M18.5 7.5v3a1 1 0 0 0 1 1h3" fill="none" stroke="oklch(0.5 0.11 205)" strokeWidth="1.2" />
      <path
        d="M10.5 18.5h2.6l1.4-3.2 2.2 6 1.6-2.8h2.2"
        fill="none"
        stroke="oklch(0.53 0.12 195)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Brand({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && <span className="text-base font-semibold tracking-tight">Report Store</span>}
    </span>
  );
}
