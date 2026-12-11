"use client";

import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  ListFilter,
  Loader2,
  ScanLine,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatusBadge, statusTextClass } from "@/components/status-badge";
import { TestNameButton } from "@/components/test-history";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { downloadCsv, downloadXlsx } from "@/lib/data/export";
import { formatDate, formatTime, plural } from "@/lib/data/format";
import {
  EMPTY_FILTERS,
  activeFilterCount,
  distinct,
  filterResults,
  groupByTest,
  isFlagged,
  type DateOrder,
  type ResultFilters,
} from "@/lib/data/sort";
import type { ReportRow, ResultRow } from "@/lib/data/types";
import { CATEGORIES, type Category } from "@/lib/extract/types";
import { cn } from "@/lib/utils";

function FilterFields({
  filters,
  setFilters,
  hospitals,
  patients,
  types,
}: {
  filters: ResultFilters;
  setFilters: (f: ResultFilters) => void;
  hospitals: string[];
  patients: string[];
  types: Category[];
}) {
  const set = (patch: Partial<ResultFilters>) => setFilters({ ...filters, ...patch });
  return (
    <div className="grid gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="f-type">Test type</Label>
        <Select value={filters.testType} onValueChange={(v) => set({ testType: v as ResultFilters["testType"] })}>
          <SelectTrigger id="f-type" className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {types.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-hospital">Hospital or lab</Label>
        <Select value={filters.hospital} onValueChange={(v) => set({ hospital: v })}>
          <SelectTrigger id="f-hospital" className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All hospitals</SelectItem>
            {hospitals.map((h) => (
              <SelectItem key={h} value={h}>
                {h}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {patients.length > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor="f-patient">Patient</Label>
          <Select value={filters.patient === "" ? "__none" : filters.patient} onValueChange={(v) => set({ patient: v === "__none" ? "" : v })}>
            <SelectTrigger id="f-patient" className="h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              <SelectItem value="__none">No name given</SelectItem>
              {patients.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="f-from">From</Label>
          <Input id="f-from" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} className="h-10" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-to">To</Label>
          <Input id="f-to" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} className="h-10" />
        </div>
      </div>
      <label className="flex items-center justify-between gap-3 rounded-lg border p-3">
        <span>
          <span className="block text-sm font-medium">Flagged only</span>
          <span className="text-xs text-muted-foreground">High, low or abnormal results</span>
        </span>
        <Switch checked={filters.flaggedOnly} onCheckedChange={(v) => set({ flaggedOnly: v })} />
      </label>
    </div>
  );
}

function ExportMenu({ rows, order }: { rows: ResultRow[]; order: DateOrder }) {
  const [busy, setBusy] = useState(false);
  const run = async (kind: "csv" | "xlsx") => {
    if (!rows.length) {
      toast.info("Nothing to export with the current filters.");
      return;
    }
    setBusy(true);
    try {
      if (kind === "csv") downloadCsv(rows, order);
      else await downloadXlsx(rows, order);
      toast.success(`Exported ${plural(rows.length, "result")}`);
    } catch {
      toast.error("The export failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="lg" className="h-10" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Download />}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal text-muted-foreground">
          {plural(rows.length, "result")} in the current view
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void run("xlsx")}>
          <FileSpreadsheet /> Excel (.xlsx)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void run("csv")}>
          <FileText /> CSV (.csv)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ByTest({ rows, order, showPatient }: { rows: ResultRow[]; order: DateOrder; showPatient: boolean }) {
  const groups = useMemo(() => groupByTest(rows, order), [rows, order]);
  return (
    <div className="space-y-6">
      {groups.map((cat) => (
        <section key={cat.type} aria-labelledby={`cat-${cat.type}`} className="[content-visibility:auto] [contain-intrinsic-size:auto_600px]">
          <h2 id={`cat-${cat.type}`} className="mb-2 flex items-center gap-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            {cat.type}
            <Badge variant="secondary" className="tabular">
              {cat.tests.length}
            </Badge>
          </h2>
          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full text-sm max-lg:block">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground max-lg:hidden">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Date</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Result</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Reference</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Hospital</th>
                  {showPatient && <th scope="col" className="hidden px-4 py-2.5 font-medium xl:table-cell">Patient</th>}
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              {cat.tests.map((t) => (
                <tbody key={t.key} className="border-t first:border-t-0 max-lg:block">
                  <tr className="max-lg:block">
                    <th scope="rowgroup" colSpan={showPatient ? 6 : 5} className="bg-secondary/40 px-4 py-2 text-left max-lg:block">
                      <span className="flex items-center gap-2">
                        <TestNameButton type={t.type} name={t.name} rows={t.rows} className="text-[15px]" />
                        <span className="text-xs font-normal text-muted-foreground">{plural(t.rows.length, "result")}</span>
                        {t.flaggedCount > 0 && (
                          <span className="ml-auto rounded-full bg-abnormal/14 px-2 py-0.5 text-xs font-medium text-abnormal">
                            {t.flaggedCount} flagged
                          </span>
                        )}
                      </span>
                    </th>
                  </tr>
                  {t.rows.map((r) => (
                    <tr
                      key={r.id}
                      className="border-t border-border/60 hover:bg-muted/30 max-lg:grid max-lg:grid-cols-[1fr_auto] max-lg:items-center max-lg:gap-x-3 max-lg:px-4 max-lg:py-2.5"
                    >
                      <td className="px-4 py-2.5 align-top whitespace-nowrap max-lg:p-0">
                        <Link href={`/records/${r.report_id}`} className="hover:underline">
                          {formatDate(r.report_date)}
                        </Link>
                        {r.report_time && <span className="ml-1.5 text-xs text-muted-foreground">{formatTime(r.report_time)}</span>}
                        <span className="block max-w-56 truncate text-xs text-muted-foreground lg:hidden">{r.hospital_name}</span>
                      </td>
                      <td className={cn("px-4 py-2.5 align-top font-semibold tabular lg:whitespace-nowrap max-lg:row-span-2 max-lg:p-0 max-lg:text-right", statusTextClass(r.status))}>
                        {r.result_value}
                        {r.unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{r.unit}</span>}
                        <span className="mt-1 flex justify-end lg:hidden">
                          <StatusBadge status={r.status} />
                        </span>
                      </td>
                      <td className="px-4 py-2.5 align-top text-muted-foreground max-lg:hidden">{r.reference_value ?? "—"}</td>
                      <td className="max-w-56 px-4 py-2.5 align-top text-muted-foreground max-lg:hidden">
                        <div className="truncate">{r.hospital_name}</div>
                        {/* No room for a patient column on tablets: show it under the hospital. */}
                        {showPatient && r.patient_name && <div className="truncate text-xs xl:hidden">{r.patient_name}</div>}
                      </td>
                      {showPatient && <td className="hidden px-4 py-2.5 align-top text-muted-foreground xl:table-cell">{r.patient_name ?? "—"}</td>}
                      <td className="px-4 py-2.5 align-top max-lg:hidden">
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

function ByReport({ reports, rows, filtered }: { reports: ReportRow[]; rows: ResultRow[]; filtered: boolean }) {
  const byReport = useMemo(() => {
    const map = new Map<string, ResultRow[]>();
    for (const r of rows) {
      const list = map.get(r.report_id) ?? [];
      list.push(r);
      map.set(r.report_id, list);
    }
    return map;
  }, [rows]);
  const visible = filtered ? reports.filter((r) => byReport.has(r.id)) : reports;

  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {visible.map((rep) => {
        const list = byReport.get(rep.id) ?? [];
        const flagged = list.filter((r) => isFlagged(r.status));
        const types = distinct(list.map((r) => r.test_type));
        return (
          <li key={rep.id}>
            <Link
              href={`/records/${rep.id}`}
              className="group flex h-full flex-col rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                  <span className="text-[10px] leading-none uppercase">
                    {new Date(`${rep.report_date}T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}
                  </span>
                  <span className="text-lg leading-tight font-semibold">{Number(rep.report_date.slice(8, 10))}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{rep.hospital_name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(rep.report_date)}
                    {rep.report_time ? ` · ${formatTime(rep.report_time)}` : ""}
                  </span>
                  {rep.patient_name && <span className="block truncate text-xs text-muted-foreground">{rep.patient_name}</span>}
                </span>
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {types.slice(0, 3).map((t) => (
                  <Badge key={t} variant="secondary">
                    {t}
                  </Badge>
                ))}
                {types.length > 3 && <Badge variant="outline">+{types.length - 3}</Badge>}
              </div>
              <div className="mt-auto flex items-center justify-between pt-3 text-xs text-muted-foreground">
                <span>{plural(list.length, "result")}</span>
                {flagged.length > 0 ? (
                  <span className="truncate pl-2 font-medium text-abnormal">
                    {flagged.slice(0, 2).map((f) => f.test_name).join(", ")}
                    {flagged.length > 2 ? ` +${flagged.length - 2}` : ""}
                  </span>
                ) : (
                  list.length > 0 && <span className="text-normal">All within range</span>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function RecordsView({
  results,
  reports,
  initialView,
  initialFlagged,
  initialQuery,
}: {
  results: ResultRow[];
  reports: ReportRow[];
  initialView: "tests" | "reports";
  initialFlagged: boolean;
  initialQuery: string;
}) {
  const [view, setView] = useState(initialView);
  const [order, setOrder] = useState<DateOrder>("desc");
  const [filters, setFilters] = useState<ResultFilters>({ ...EMPTY_FILTERS, flaggedOnly: initialFlagged, query: initialQuery });
  const deferred = useDeferredValue(filters);
  const filtered = useMemo(() => filterResults(results, deferred), [results, deferred]);

  const hospitals = useMemo(() => distinct(results.map((r) => r.hospital_name)), [results]);
  const patients = useMemo(() => distinct(results.map((r) => r.patient_name)), [results]);
  const types = useMemo(() => CATEGORIES.filter((c) => results.some((r) => r.test_type === c)), [results]);
  const active = activeFilterCount(filters);
  const nonQueryFilters = active - (filters.query.trim() ? 1 : 0);

  if (results.length === 0 && reports.length === 0) {
    return (
      <>
        <PageHeader title="Records" />
        <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-dashed p-10 text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ScanLine className="size-7" />
          </span>
          <h2 className="text-lg font-semibold">No records yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Scan or upload a report and its results will appear here, grouped by test.</p>
          <Button asChild size="lg" className="mt-5 h-11">
            <Link href="/scan">Scan your first report</Link>
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Records"
        description={`${plural(results.length, "result")} from ${plural(reports.length, "report")}`}
        actions={<ExportMenu rows={filtered} order={order} />}
      />

      <Tabs value={view} onValueChange={(v) => setView(v as typeof view)} className="gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <TabsList className="h-10 w-full lg:w-auto">
            <TabsTrigger value="tests" className="px-4">
              By test
            </TabsTrigger>
            <TabsTrigger value="reports" className="px-4">
              By report
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-1 items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                placeholder="Search tests"
                aria-label="Search tests"
                className="h-10 pl-9"
              />
            </div>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="lg" className="h-10 shrink-0">
                  <ListFilter />
                  <span className="max-sm:sr-only">Filters</span>
                  {nonQueryFilters > 0 && (
                    <Badge className="ml-0.5 h-5 min-w-5 rounded-full px-1.5 tabular">{nonQueryFilters}</Badge>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-sm">
                <SheetHeader>
                  <SheetTitle>Filters</SheetTitle>
                  <SheetDescription>{plural(filtered.length, "result")} match</SheetDescription>
                </SheetHeader>
                <div className="px-4">
                  <FilterFields filters={filters} setFilters={setFilters} hospitals={hospitals} patients={patients} types={types} />
                </div>
                <SheetFooter>
                  <Button variant="outline" onClick={() => setFilters({ ...EMPTY_FILTERS, query: filters.query })}>
                    Clear filters
                  </Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
            <ToggleGroup
              type="single"
              variant="outline"
              value={order}
              onValueChange={(v) => v && setOrder(v as DateOrder)}
              aria-label="Date order"
              className="shrink-0"
            >
              <ToggleGroupItem value="asc" className="h-10 px-3" aria-label="Oldest first">
                <ArrowUpNarrowWide />
                <span className="max-md:sr-only">Oldest</span>
              </ToggleGroupItem>
              <ToggleGroupItem value="desc" className="h-10 px-3" aria-label="Newest first">
                <ArrowDownWideNarrow />
                <span className="max-md:sr-only">Newest</span>
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        {active > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{plural(filtered.length, "result")} shown</span>
            {filters.flaggedOnly && <Badge variant="outline">Flagged only</Badge>}
            {filters.testType !== "all" && <Badge variant="outline">{filters.testType}</Badge>}
            {filters.hospital !== "all" && <Badge variant="outline">{filters.hospital}</Badge>}
            {filters.patient !== "all" && <Badge variant="outline">{filters.patient || "No patient name"}</Badge>}
            {(filters.from || filters.to) && (
              <Badge variant="outline">
                {filters.from ? formatDate(filters.from) : "…"} – {filters.to ? formatDate(filters.to) : "…"}
              </Badge>
            )}
            <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
              <X /> Clear all
            </Button>
          </div>
        )}

        <TabsContent value="tests">
          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">No results match these filters.</p>
          ) : (
            <ByTest rows={filtered} order={order} showPatient={patients.length > 0} />
          )}
        </TabsContent>
        <TabsContent value="reports">
          <ByReport reports={order === "asc" ? [...reports].reverse() : reports} rows={filtered} filtered={active > 0} />
        </TabsContent>
      </Tabs>
    </>
  );
}
