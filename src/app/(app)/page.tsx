import { ArrowRight, Building2, Camera, FileText, FlaskConical, ScanLine, TriangleAlert, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge, statusTextClass } from "@/components/status-badge";
import { TestNameButton } from "@/components/test-history";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, plural, relativeDay } from "@/lib/data/format";
import { getAllReports, getAllResults, requireUser } from "@/lib/data/queries";
import { groupByTest, isFlagged } from "@/lib/data/sort";
import { cn } from "@/lib/utils";
import { Greeting } from "./greeting";

export const metadata: Metadata = { title: "Home" };

/** "today", "yesterday", "3 days ago" or "20 Nov 2026". */
function latestDay(iso: string): string {
  const day = relativeDay(iso);
  return /^\d/.test(day) ? day : day.toLowerCase();
}

function firstName(email: string | null): string | null {
  const local = email?.split("@")[0];
  if (!local) return null;
  const word = local.split(/[._\-\d]+/).find((w) => w.length > 1);
  return word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : null;
}

export default async function HomePage() {
  const user = await requireUser();
  const [results, reports] = await Promise.all([getAllResults(), getAllReports()]);
  const groups = groupByTest(results);
  const tests = groups.flatMap((g) => g.tests);
  const flaggedLatest = tests
    .filter((t) => isFlagged(t.latest.status))
    .sort((a, b) => (a.latest.report_date < b.latest.report_date ? 1 : -1))
    .slice(0, 6);

  const perReport = new Map<string, { count: number; flagged: number }>();
  for (const r of results) {
    const s = perReport.get(r.report_id) ?? { count: 0, flagged: 0 };
    s.count++;
    if (isFlagged(r.status)) s.flagged++;
    perReport.set(r.report_id, s);
  }
  const hospitals = new Set(reports.map((r) => r.hospital_name)).size;
  const recent = reports.slice(0, 5);

  const stats = [
    { label: "Reports", value: reports.length, icon: FileText },
    { label: "Tests tracked", value: tests.length, icon: FlaskConical },
    { label: "Results", value: results.length, icon: ScanLine },
    { label: "Labs", value: hospitals, icon: Building2 },
  ];

  return (
    <div className="space-y-6 md:space-y-8">
      <section className="bg-glow relative overflow-hidden rounded-3xl border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="space-y-1.5">
            <Greeting name={firstName(user.email)} />
            <p className="max-w-xl text-sm text-muted-foreground md:text-base">
              {reports.length
                ? `Your latest report is from ${latestDay(reports[0].report_date)}.`
                : "Scan or upload your first lab report to start your health record."}
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button asChild size="lg" className="h-11 flex-1 px-5 text-base sm:flex-none">
              <Link href="/scan">
                <Camera />
                Scan a report
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 flex-1 px-5 text-base sm:flex-none">
              <Link href="/scan?mode=upload">
                <Upload />
                Upload
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <Card key={label} size="sm" className="gap-1">
            <CardContent className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <div className="text-2xl font-semibold tabular">{value.toLocaleString("en-US")}</div>
                <div className="truncate text-xs text-muted-foreground">{label}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      {reports.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>How it works</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-4 sm:grid-cols-3">
              {[
                ["Scan or upload", "Take a photo of the report or upload its PDF. Several photos can be pages of one report."],
                ["Check the results", "Report Store reads the tests on your device. Fix anything it misread, then save."],
                ["Track and export", "See every test over time and export everything to Excel for your doctor."],
              ].map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className="text-sm text-muted-foreground">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <TriangleAlert className="size-4 text-abnormal" />
                Needs attention
              </CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/records?flagged=1">
                  All flagged <ArrowRight />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {flaggedLatest.length === 0 ? (
                <p className="rounded-xl bg-normal/8 px-4 py-6 text-center text-sm text-muted-foreground">
                  The latest result of every test is within its reference range.
                </p>
              ) : (
                <ul className="divide-y">
                  {flaggedLatest.map((t) => (
                    <li key={t.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0 flex-1">
                        <TestNameButton type={t.type} name={t.name} className="block truncate" />
                        <div className="truncate text-xs text-muted-foreground">
                          {t.type} · {formatDate(t.latest.report_date)}
                        </div>
                      </div>
                      <div className={cn("text-right font-semibold tabular", statusTextClass(t.latest.status))}>
                        {t.latest.result_value}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">{t.latest.unit}</span>
                      </div>
                      <StatusBadge status={t.latest.status} compact className="sm:hidden" />
                      <StatusBadge status={t.latest.status} className="max-sm:hidden" />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent reports</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/records?view=reports">
                  All reports <ArrowRight />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {recent.map((r) => {
                  const s = perReport.get(r.id) ?? { count: 0, flagged: 0 };
                  return (
                    <li key={r.id}>
                      <Link
                        href={`/records/${r.id}`}
                        className="flex items-center gap-3 rounded-xl border bg-background/50 p-3 transition-colors hover:border-primary/40 hover:bg-accent/40"
                      >
                        <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                          <span className="text-[10px] leading-none uppercase">
                            {new Date(`${r.report_date}T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}
                          </span>
                          <span className="text-sm leading-tight font-semibold">{Number(r.report_date.slice(8, 10))}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{r.hospital_name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {plural(s.count, "result")}
                            {r.patient_name ? ` · ${r.patient_name}` : ""}
                          </span>
                        </span>
                        {s.flagged > 0 && (
                          <span className="rounded-full bg-abnormal/14 px-2 py-0.5 text-xs font-medium text-abnormal">
                            {s.flagged} flagged
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      <p className="pb-2 text-center text-xs text-muted-foreground">
        Report Store keeps records only. It does not give medical advice. Talk to your doctor about your results.
      </p>
    </div>
  );
}
