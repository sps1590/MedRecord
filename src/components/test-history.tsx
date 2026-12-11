"use client";

import { ChevronRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { StatusBadge, statusTextClass } from "@/components/status-badge";
import { TrendChart } from "@/components/trend-chart";
import { Badge } from "@/components/ui/badge";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { formatDate, formatTime, plural } from "@/lib/data/format";
import { compareByWhenDesc } from "@/lib/data/sort";
import { toResultRow, type ResultRow } from "@/lib/data/types";
import type { Category } from "@/lib/extract/types";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface Target {
  type: Category;
  name: string;
  /** Rows already loaded by the page; fetched when missing. */
  rows?: ResultRow[];
}

const HistoryContext = createContext<((target: Target) => void) | null>(null);

/** Opens the history drawer for a test: `const openHistory = useTestHistory()`. */
export function useTestHistory(): (target: Target) => void {
  const open = useContext(HistoryContext);
  if (!open) throw new Error("useTestHistory must be used inside <TestHistoryProvider>");
  return open;
}

/** A test name that opens its history when clicked. */
export function TestNameButton({
  type,
  name,
  rows,
  className,
  children,
}: Target & { className?: string; children?: React.ReactNode }) {
  const open = useTestHistory();
  return (
    <button
      type="button"
      onClick={() => open({ type, name, rows })}
      className={cn(
        "rounded-sm text-left font-medium underline-offset-4 hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      {children ?? name}
    </button>
  );
}

function useHistoryRows(target: Target | null): { rows: ResultRow[] | null; error: string | null } {
  const [state, setState] = useState<{ key: string; rows: ResultRow[] | null; error: string | null }>({
    key: "",
    rows: null,
    error: null,
  });
  const key = target ? `${target.type}|${target.name}` : "";

  useEffect(() => {
    if (!target || target.rows) return;
    let cancelled = false;
    const supabase = createClient();
    supabase
      .from("test_results")
      .select("*")
      .eq("test_type", target.type)
      .eq("test_name", target.name)
      .order("report_date", { ascending: true })
      .limit(1000)
      .then(({ data, error }) => {
        if (cancelled) return;
        setState({ key, rows: (data ?? []).map(toResultRow), error: error ? "Could not load the history. Try again." : null });
      });
    return () => {
      cancelled = true;
    };
  }, [target, key]);

  if (!target) return { rows: null, error: null };
  if (target.rows) return { rows: target.rows, error: null };
  return state.key === key ? { rows: state.rows, error: state.error } : { rows: null, error: null };
}

function HistoryBody({ target, rows, error }: { target: Target; rows: ResultRow[] | null; error: string | null }) {
  const newestFirst = useMemo(() => (rows ? [...rows].sort(compareByWhenDesc) : []), [rows]);
  if (error) return <p className="p-4 text-sm text-destructive">{error}</p>;
  if (!rows) {
    return (
      <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading history…
      </div>
    );
  }
  const latest = newestFirst[0];
  return (
    <div className="space-y-5 overflow-y-auto px-4 pb-6">
      {latest && (
        <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
          <div className={cn("text-3xl font-semibold tracking-tight tabular", statusTextClass(latest.status))}>
            {latest.result_value}
          </div>
          <div className="pb-1 text-sm text-muted-foreground">{latest.unit}</div>
          <StatusBadge status={latest.status} className="mb-1.5" />
          <div className="w-full text-xs text-muted-foreground">
            Latest · {formatDate(latest.report_date)}
            {latest.reference_value ? ` · Reference ${latest.reference_value}` : ""}
          </div>
        </div>
      )}
      <TrendChart rows={rows} />
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <caption className="sr-only">All results for {target.name}, newest first</caption>
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Date</th>
              <th scope="col" className="px-3 py-2 font-medium">Result</th>
              <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">Reference</th>
              <th scope="col" className="px-3 py-2 font-medium">Status</th>
              <th scope="col" className="w-8 px-1 py-2"><span className="sr-only">Open report</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {newestFirst.map((r) => (
              <tr key={r.id} className="group align-top hover:bg-muted/40">
                <td className="px-3 py-2.5">
                  <div className="whitespace-nowrap">{formatDate(r.report_date)}</div>
                  <div className="max-w-40 truncate text-xs text-muted-foreground">
                    {[formatTime(r.report_time), r.hospital_name].filter(Boolean).join(" · ")}
                  </div>
                </td>
                <td className={cn("px-3 py-2.5 font-medium tabular", statusTextClass(r.status))}>
                  {r.result_value} <span className="text-xs font-normal text-muted-foreground">{r.unit}</span>
                </td>
                <td className="hidden px-3 py-2.5 text-xs text-muted-foreground sm:table-cell">{r.reference_value ?? "—"}</td>
                <td className="px-3 py-2.5">
                  <StatusBadge status={r.status} compact className="sm:hidden" />
                  <StatusBadge status={r.status} className="max-sm:hidden" />
                </td>
                <td className="px-1 py-2.5">
                  <Link
                    href={`/records/${r.report_id}`}
                    className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={`Open the report from ${formatDate(r.report_date)}`}
                  >
                    <ChevronRight className="size-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TestHistoryProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  const [open, setOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 768px)");
  const { rows, error } = useHistoryRows(target);

  const show = useCallback((t: Target) => {
    setTarget(t);
    setOpen(true);
  }, []);

  const title = target?.name ?? "";
  const description = target ? `${target.type}${rows ? ` · ${plural(rows.length, "result")}` : ""}` : "";

  return (
    <HistoryContext.Provider value={show}>
      {children}
      {wide ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="right" className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
            <SheetHeader className="pr-12">
              <SheetTitle className="text-lg">{title}</SheetTitle>
              <SheetDescription>
                <Badge variant="secondary" className="mr-1">{target?.type}</Badge>
                {rows ? plural(rows.length, "result") : ""}
              </SheetDescription>
            </SheetHeader>
            {target && <HistoryBody target={target} rows={rows} error={error} />}
          </SheetContent>
        </Sheet>
      ) : (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[92dvh]">
            <DrawerHeader className="text-left">
              <DrawerTitle className="text-lg">{title}</DrawerTitle>
              <DrawerDescription>{description}</DrawerDescription>
            </DrawerHeader>
            {target && <HistoryBody target={target} rows={rows} error={error} />}
          </DrawerContent>
        </Drawer>
      )}
    </HistoryContext.Provider>
  );
}
