"use client";

import { ChartLine, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Sparkline } from "@/components/sparkline";
import { StatusBadge, statusTextClass } from "@/components/status-badge";
import { useTestHistory } from "@/components/test-history";
import { TrendChart } from "@/components/trend-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useMediaQuery } from "@/hooks/use-media-query";
import { formatDate, formatTime, plural } from "@/lib/data/format";
import { compareByWhenDesc, groupByTest, isFlagged, type TestGroup } from "@/lib/data/sort";
import type { ResultRow } from "@/lib/data/types";
import { cn } from "@/lib/utils";

function Detail({ test }: { test: TestGroup }) {
  const newest = useMemo(() => [...test.rows].sort(compareByWhenDesc), [test.rows]);
  const numeric = test.rows.filter((r) => r.numeric_value !== null);
  const values = numeric.map((r) => r.numeric_value as number);
  const latest = test.latest;
  const first = [...numeric].sort((a, b) => -compareByWhenDesc(a, b))[0];
  const change =
    first && latest.numeric_value !== null && first.id !== latest.id && (first.unit ?? "") === (latest.unit ?? "")
      ? latest.numeric_value - (first.numeric_value as number)
      : null;

  return (
    <Card className="gap-4">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-xl">{test.name}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {test.type} · {plural(test.rows.length, "result")}
            </p>
          </div>
          <div className="text-right">
            <div className={cn("text-3xl font-semibold tracking-tight tabular", statusTextClass(latest.status))}>
              {latest.result_value}
              <span className="ml-1 text-sm font-normal text-muted-foreground">{latest.unit}</span>
            </div>
            <div className="text-xs text-muted-foreground">Latest · {formatDate(latest.report_date)}</div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {values.length > 1 && (
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Lowest", Math.min(...values)],
              ["Highest", Math.max(...values)],
              ["Change", change],
            ].map(([label, v]) => (
              <div key={label as string} className="rounded-xl bg-muted/60 px-2 py-2.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-semibold tabular">
                  {v === null ? "—" : `${label === "Change" && (v as number) > 0 ? "+" : ""}${Number((v as number).toFixed(3))}`}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <TrendChart rows={test.rows} />
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Date</th>
                <th scope="col" className="px-3 py-2 font-medium">Result</th>
                <th scope="col" className="hidden px-3 py-2 font-medium sm:table-cell">Reference</th>
                <th scope="col" className="hidden px-3 py-2 font-medium md:table-cell">Hospital</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {newest.map((r) => (
                <tr key={r.id} className="hover:bg-muted/40">
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <Link href={`/records/${r.report_id}`} className="hover:underline">
                      {formatDate(r.report_date)}
                    </Link>
                    {r.report_time && <span className="block text-xs text-muted-foreground">{formatTime(r.report_time)}</span>}
                  </td>
                  <td className={cn("px-3 py-2.5 font-medium tabular", statusTextClass(r.status))}>
                    {r.result_value} <span className="text-xs font-normal text-muted-foreground">{r.unit}</span>
                  </td>
                  <td className="hidden px-3 py-2.5 text-xs text-muted-foreground sm:table-cell">{r.reference_value ?? "—"}</td>
                  <td className="hidden max-w-48 truncate px-3 py-2.5 text-xs text-muted-foreground md:table-cell">{r.hospital_name}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function TrendsView({ results, initialTest }: { results: ResultRow[]; initialTest: string | null }) {
  const [query, setQuery] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [multiOnly, setMultiOnly] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)");
  const openHistory = useTestHistory();

  const groups = useMemo(() => groupByTest(results, "asc"), [results]);
  const allTests = useMemo(() => groups.flatMap((g) => g.tests), [groups]);
  const [selectedKey, setSelectedKey] = useState<string | null>(
    () => allTests.find((t) => t.name.toLowerCase() === initialTest?.toLowerCase())?.key ?? allTests[0]?.key ?? null,
  );

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visibleGroups = groups
    .map((g) => ({
      ...g,
      tests: g.tests.filter(
        (t) =>
          (!flaggedOnly || isFlagged(t.latest.status)) &&
          (!multiOnly || t.rows.length > 1) &&
          words.every((w) => `${t.name} ${t.type}`.toLowerCase().includes(w)),
      ),
    }))
    .filter((g) => g.tests.length > 0);
  const selected = allTests.find((t) => t.key === selectedKey) ?? null;

  if (allTests.length === 0) {
    return (
      <>
        <PageHeader title="Trends" />
        <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-dashed p-10 text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ChartLine className="size-7" />
          </span>
          <h2 className="text-lg font-semibold">No trends yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Save a few reports and each test&apos;s history will be charted here.</p>
          <Button asChild size="lg" className="mt-5 h-11">
            <Link href="/scan">Scan a report</Link>
          </Button>
        </div>
      </>
    );
  }

  const choose = (t: TestGroup) => {
    setSelectedKey(t.key);
    if (!wide) openHistory({ type: t.type, name: t.name, rows: t.rows });
  };

  return (
    <>
      <PageHeader title="Trends" description={`${plural(allTests.length, "test")} tracked over time`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a test"
              aria-label="Find a test"
              className="h-10 pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <label className="inline-flex items-center gap-2">
              <Switch checked={flaggedOnly} onCheckedChange={setFlaggedOnly} /> Latest flagged
            </label>
            <label className="inline-flex items-center gap-2">
              <Switch checked={multiOnly} onCheckedChange={setMultiOnly} /> 2+ results
            </label>
          </div>
          <div className="space-y-4 lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto lg:pr-1">
            {visibleGroups.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No tests match.</p>}
            {visibleGroups.map((g) => (
              <section key={g.type}>
                <h2 className="mb-1.5 flex items-center gap-2 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {g.type} <Badge variant="secondary">{g.tests.length}</Badge>
                </h2>
                <ul className="space-y-1.5">
                  {g.tests.map((t) => {
                    const active = wide && t.key === selectedKey;
                    return (
                      <li key={t.key}>
                        <button
                          type="button"
                          onClick={() => choose(t)}
                          aria-pressed={active}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/40",
                            active && "border-primary/60 bg-accent/50 ring-1 ring-primary/30",
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{t.name}</span>
                            <span className="block text-xs text-muted-foreground">
                              {plural(t.rows.length, "result")} · {formatDate(t.latest.report_date)}
                            </span>
                          </span>
                          <Sparkline rows={t.rows} className="shrink-0" />
                          <span className={cn("w-20 shrink-0 text-right text-sm font-semibold tabular", statusTextClass(t.latest.status))}>
                            <span className="block truncate">{t.latest.result_value}</span>
                            <span className="block truncate text-[11px] font-normal text-muted-foreground">{t.latest.unit}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
        {/* Only on wide screens: smaller ones open the history drawer instead. */}
        <div className="hidden lg:block">{wide && selected && <Detail test={selected} />}</div>
      </div>
    </>
  );
}
