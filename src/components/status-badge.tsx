import { ArrowDown, ArrowUp, Check, CircleAlert, Minus } from "lucide-react";
import type { TestStatus } from "@/lib/extract/types";
import { cn } from "@/lib/utils";

const STYLES: Record<TestStatus, { className: string; icon: typeof ArrowUp; label: string }> = {
  High: { className: "bg-high/12 text-high ring-high/25", icon: ArrowUp, label: "High" },
  Low: { className: "bg-low/12 text-low ring-low/25", icon: ArrowDown, label: "Low" },
  Abnormal: { className: "bg-abnormal/14 text-abnormal ring-abnormal/30", icon: CircleAlert, label: "Abnormal" },
  Normal: { className: "bg-normal/10 text-normal ring-normal/20", icon: Check, label: "Normal" },
  Unknown: { className: "bg-muted text-muted-foreground ring-border", icon: Minus, label: "No range" },
};

/** Status chip with an icon and a word, so colour is never the only signal. */
export function StatusBadge({
  status,
  className,
  compact = false,
}: {
  status: TestStatus;
  className?: string;
  compact?: boolean;
}) {
  const s = STYLES[status];
  const Icon = s.icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        s.className,
        className,
      )}
      title={status === "Unknown" ? "No reference range to compare with" : status}
    >
      <Icon className="size-3" aria-hidden="true" />
      {compact ? <span className="sr-only">{s.label}</span> : s.label}
    </span>
  );
}

/** Text colour for a result value. */
export function statusTextClass(status: TestStatus): string {
  switch (status) {
    case "High":
      return "text-high";
    case "Low":
      return "text-low";
    case "Abnormal":
      return "text-abnormal";
    default:
      return "";
  }
}
