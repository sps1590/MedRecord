import type { ResultRow } from "@/lib/data/types";

/** Tiny dependency-free trend line for lists (uses the test's most common unit). */
export function Sparkline({ rows, className }: { rows: ResultRow[]; className?: string }) {
  const counts = new Map<string, number>();
  for (const r of rows) if (r.numeric_value !== null) counts.set(r.unit ?? "", (counts.get(r.unit ?? "") ?? 0) + 1);
  const unit = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (unit === undefined) return <span className={className} aria-hidden="true" />;

  const points = rows
    .filter((r) => r.numeric_value !== null && (r.unit ?? "") === unit)
    .sort((a, b) => (a.report_date + (a.report_time ?? "")).localeCompare(b.report_date + (b.report_time ?? "")));
  const values = points.map((p) => p.numeric_value as number);
  const w = 88;
  const h = 28;
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xy = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (values.length - 1);
    const y = max === min ? h / 2 : h - pad - ((v - min) / span) * (h - pad * 2);
    return [x, y] as const;
  });
  const last = points[points.length - 1];
  const color =
    last.status === "High"
      ? "var(--status-high)"
      : last.status === "Low"
        ? "var(--status-low)"
        : last.status === "Abnormal"
          ? "var(--status-abnormal)"
          : "var(--primary)";

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className={className} aria-hidden="true">
      {xy.length > 1 && (
        <polyline
          points={xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
          fill="none"
          stroke="var(--muted-foreground)"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      <circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r={3} fill={color} />
    </svg>
  );
}
