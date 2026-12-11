"use client";

import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { parseReference, type Reference } from "@/lib/extract/values";
import { formatDateTime, formatNumber, formatShortDate } from "@/lib/data/format";
import type { ResultRow } from "@/lib/data/types";
import type { TestStatus } from "@/lib/extract/types";
import { cn } from "@/lib/utils";

const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

const STATUS_FILL: Record<TestStatus, string> = {
  High: "var(--status-high)",
  Low: "var(--status-low)",
  Abnormal: "var(--status-abnormal)",
  Normal: "var(--status-normal)",
  Unknown: "var(--muted-foreground)",
};

interface Point {
  t: number;
  row: ResultRow;
  [series: string]: number | ResultRow | null;
}

function timestamp(r: ResultRow): number {
  return Date.parse(`${r.report_date}T${r.report_time ?? "12:00"}:00Z`);
}

/** The single shared numeric range of a series, if every point agrees on it. */
type NumericReference = Extract<Reference, { kind: "range" | "upper" | "lower" }>;

function sharedRange(rows: ResultRow[]): NumericReference | null {
  let shared: NumericReference | null = null;
  for (const r of rows) {
    const ref = r.reference_value ? parseReference(r.reference_value) : null;
    if (!ref || ref.kind === "qualitative" || ref.kind === "sex") return null;
    if (!shared) shared = ref;
    else if (JSON.stringify(shared) !== JSON.stringify(ref)) return null;
  }
  return shared;
}

export function TrendChart({ rows, className, compact = false }: { rows: ResultRow[]; className?: string; compact?: boolean }) {
  const model = useMemo(() => {
    const numeric = rows.filter((r) => r.numeric_value !== null).sort((a, b) => timestamp(a) - timestamp(b));
    const units = [...new Set(numeric.map((r) => r.unit ?? ""))];
    const config: ChartConfig = {};
    units.forEach((u, i) => {
      config[`s${i}`] = { label: u || "No unit", color: SERIES_COLORS[i % SERIES_COLORS.length] };
    });
    const data: Point[] = numeric.map((r) => {
      const p: Point = { t: timestamp(r), row: r };
      units.forEach((u, i) => {
        p[`s${i}`] = (r.unit ?? "") === u ? r.numeric_value : null;
      });
      return p;
    });
    const range = units.length === 1 ? sharedRange(numeric) : null;
    return { data, units, config, range };
  }, [rows]);

  if (model.data.length === 0) {
    return (
      <div className={cn("flex h-40 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground", className)}>
        No numeric results to chart.
      </div>
    );
  }

  const { data, units, config, range } = model;
  const single = data.length === 1;

  return (
    <div className={className}>
      <ChartContainer config={config} className={cn("w-full", compact ? "aspect-[3/1]" : "aspect-[2/1] sm:aspect-[5/2]")}>
        <LineChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: compact ? 0 : 4 }} accessibilityLayer>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={single ? [data[0].t - 86_400_000 * 15, data[0].t + 86_400_000 * 15] : ["dataMin", "dataMax"]}
            tickFormatter={(t: number) => formatShortDate(new Date(t).toISOString().slice(0, 10))}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            tickMargin={8}
            hide={compact}
          />
          <YAxis
            width={compact ? 0 : 44}
            tickLine={false}
            axisLine={false}
            tickMargin={4}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => formatNumber(v)}
            hide={compact}
          />
          {range?.kind === "range" && (
            <ReferenceArea y1={range.low} y2={range.high} fill="var(--status-normal)" fillOpacity={0.09} ifOverflow="extendDomain" />
          )}
          {range?.kind === "upper" && (
            <ReferenceLine y={range.high} stroke="var(--status-high)" strokeDasharray="4 4" strokeOpacity={0.6} ifOverflow="extendDomain" />
          )}
          {range?.kind === "lower" && (
            <ReferenceLine y={range.low} stroke="var(--status-low)" strokeDasharray="4 4" strokeOpacity={0.6} ifOverflow="extendDomain" />
          )}
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const point = active ? (payload?.[0]?.payload as Point | undefined) : undefined;
              if (!point) return null;
              const r = point.row;
              return (
                <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
                  <div className="text-muted-foreground">{formatDateTime(r.report_date, r.report_time)}</div>
                  <div className="mt-0.5 text-sm font-semibold tabular">
                    {r.result_value} <span className="font-normal text-muted-foreground">{r.unit}</span>
                  </div>
                  <div className="mt-0.5" style={{ color: STATUS_FILL[r.status] }}>
                    {r.status === "Unknown" ? "No range" : r.status}
                  </div>
                  <div className="mt-1 max-w-48 truncate text-muted-foreground">{r.hospital_name}</div>
                </div>
              );
            }}
          />
          {units.map((u, i) => (
            <Line
              key={u || "none"}
              dataKey={`s${i}`}
              name={u || "No unit"}
              type="monotone"
              stroke={`var(--color-s${i})`}
              strokeWidth={2}
              connectNulls
              isAnimationActive={!compact}
              dot={(props: { cx?: number; cy?: number; payload?: Point; index?: number }) => {
                const { cx, cy, payload, index } = props;
                if (cx === undefined || cy === undefined || !payload || payload[`s${i}`] === null) {
                  return <g key={`d${i}-${index}`} />;
                }
                return (
                  <circle
                    key={`d${i}-${index}`}
                    cx={cx}
                    cy={cy}
                    r={compact ? 2.5 : 4}
                    fill={STATUS_FILL[payload.row.status]}
                    stroke="var(--background)"
                    strokeWidth={1.5}
                  />
                );
              }}
              activeDot={{ r: 6 }}
            />
          ))}
        </LineChart>
      </ChartContainer>
      {!compact && units.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {units.map((u, i) => (
            <span key={u || "none"} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} />
              {u || "No unit"}
            </span>
          ))}
          <span>Different units are drawn as separate lines.</span>
        </div>
      )}
    </div>
  );
}
