import { ArrowLeft, CalendarDays, Images, Clock, Download, FileText, Pencil, ScanText, StickyNote, User } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge, statusTextClass } from "@/components/status-badge";
import { TestNameButton } from "@/components/test-history";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatTime, plural } from "@/lib/data/format";
import { getReport, getSignedFileUrls } from "@/lib/data/queries";
import { isFlagged } from "@/lib/data/sort";
import type { ResultRow } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { DeleteReportButton } from "./delete-report-button";

export const metadata: Metadata = { title: "Report" };

const METHOD: Record<string, string> = {
  "pdf-text": "Read from PDF text",
  ocr: "Read from scan",
  manual: "Entered by hand",
};

export default async function ReportPage({ params }: PageProps<"/records/[id]">) {
  const { id } = await params;
  const found = await getReport(id);
  if (!found) notFound();
  const { report, results } = found;
  const urls = await getSignedFileUrls(report.files.map((f) => f.path));

  // Keep the printed order, but group by category in order of first appearance.
  const sections = new Map<string, ResultRow[]>();
  for (const r of results) sections.set(r.test_type, [...(sections.get(r.test_type) ?? []), r]);
  const flagged = results.filter((r) => isFlagged(r.status)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/records?view=reports">
            <ArrowLeft /> Records
          </Link>
        </Button>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="lg" className="h-10">
            <Link href={`/records/${report.id}/edit`}>
              <Pencil /> Edit
            </Link>
          </Button>
          <DeleteReportButton report={{ id: report.id, files: report.files, hospital: report.hospital_name, date: report.report_date }} />
        </div>
      </div>

      <section className="bg-glow rounded-3xl border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FileText className="size-7" />
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">{report.hospital_name}</h1>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4" /> {formatDate(report.report_date)}
              </span>
              {report.report_time && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-4" /> {formatTime(report.report_time)}
                </span>
              )}
              {report.patient_name && (
                <span className="inline-flex items-center gap-1.5">
                  <User className="size-4" /> {report.patient_name}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <ScanText className="size-4" /> {METHOD[report.extraction_method]}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Badge variant="secondary">{plural(results.length, "result")}</Badge>
              {flagged > 0 ? (
                <Badge variant="outline" className="border-abnormal/40 text-abnormal">
                  {flagged} flagged
                </Badge>
              ) : (
                results.length > 0 && (
                  <Badge variant="outline" className="border-normal/40 text-normal">
                    All within range
                  </Badge>
                )
              )}
            </div>
          </div>
        </div>
        {report.notes && (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-sm">
            <StickyNote className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="whitespace-pre-wrap">{report.notes}</span>
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <div className="space-y-5">
          {[...sections.entries()].map(([type, rows]) => (
            <Card key={type} className="gap-0 py-0">
              <CardHeader className="border-b py-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  {type}
                  <Badge variant="secondary" className="tabular">
                    {rows.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <ul className="divide-y">
                {rows.map((r) => (
                  <li key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 px-4 py-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
                    <div className="min-w-0">
                      <TestNameButton type={r.test_type} name={r.test_name} className="block truncate" />
                      {r.raw_name && r.raw_name.toLowerCase() !== r.test_name.toLowerCase() && (
                        <span className="block truncate text-xs text-muted-foreground">Printed as “{r.raw_name}”</span>
                      )}
                    </div>
                    <div className={cn("text-right font-semibold tabular sm:text-left", statusTextClass(r.status))}>
                      {r.result_value}
                      {r.unit && <span className="ml-1 text-xs font-normal text-muted-foreground">{r.unit}</span>}
                    </div>
                    <div className="text-xs text-muted-foreground max-sm:col-span-1">
                      {r.reference_value ? <>Ref. {r.reference_value}</> : <span className="sm:invisible">No reference</span>}
                    </div>
                    <div className="justify-self-end">
                      <StatusBadge status={r.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
          {results.length === 0 && (
            <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              This report has no results. Use Edit to add them.
            </p>
          )}
        </div>

        <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Images className="size-4 text-muted-foreground" /> Scans
          </h2>
          {report.files.length === 0 && (
            <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">No scan was attached.</p>
          )}
          {report.files.map((f, i) => {
            const url = urls[f.path];
            if (!url) return null;
            return f.type.startsWith("image/") ? (
              <a key={f.path} href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element -- private signed URL */}
                <img src={url} alt={`Scan page ${i + 1}`} className="w-full" loading="lazy" />
              </a>
            ) : (
              <a key={f.path} href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border bg-card p-4 hover:bg-muted/50">
                <FileText className="size-7 text-primary" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
                <Download className="size-4 text-muted-foreground" />
              </a>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
