"use client";

import {
  ChevronDown,
  ExternalLink,
  FileText,
  ImageIcon,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  emptyTest,
  meaningfulTests,
  updateTest,
  validateDraft,
  type DraftProblem,
  type DraftTest,
  type ReportDraft,
} from "@/lib/data/draft";
import { todayIso } from "@/lib/data/format";
import { KNOWN_TEST_NAMES } from "@/lib/extract/dictionary";
import { CATEGORIES, TEST_STATUSES, type TestStatus } from "@/lib/extract/types";
import { cn } from "@/lib/utils";

export interface PreviewPage {
  url: string;
  kind: "image" | "pdf";
  name: string;
}

export interface EditorSuggestions {
  testNames: string[];
  hospitals: string[];
  patients: string[];
}

const STATUS_LABEL: Record<TestStatus, string> = {
  Normal: "Normal",
  High: "High ↑",
  Low: "Low ↓",
  Abnormal: "Abnormal",
  Unknown: "No range",
};

function Preview({ pages }: { pages: PreviewPage[] }) {
  if (pages.length === 0) {
    return (
      <div className="flex aspect-[3/4] items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
        No scan attached
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {pages.map((p, i) =>
        p.kind === "image" ? (
          <a
            key={p.url}
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="group relative block overflow-hidden rounded-xl border bg-white"
            aria-label={`Open page ${i + 1} full size`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- blob: and signed URLs can't use next/image */}
            <img src={p.url} alt={`Report page ${i + 1}`} className="w-full" />
            <span className="absolute top-2 right-2 rounded-md bg-background/85 px-2 py-1 text-xs opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
              Page {i + 1} · open <ExternalLink className="inline size-3" />
            </span>
          </a>
        ) : (
          <a
            key={p.url}
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted/50"
          >
            <FileText className="size-8 text-primary" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
            <ExternalLink className="size-4 text-muted-foreground" />
          </a>
        ),
      )}
    </div>
  );
}

function fieldError(problems: DraftProblem[], field: string): string | undefined {
  return problems.find((p) => p.field === field)?.message;
}

function TestRow({
  test,
  index,
  problems,
  onChange,
  onRemove,
  canRemove,
}: {
  test: DraftTest;
  index: number;
  problems: DraftProblem[];
  onChange: (patch: Partial<DraftTest>) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const id = test.key;
  const nameErr = fieldError(problems, `${id}.test_name`);
  const resultErr = fieldError(problems, `${id}.result_value`);
  const doubtful = test.confidence === "low" || test.confidence === "medium";

  return (
    <li
      className={cn(
        "rounded-xl border bg-card p-3 transition-shadow focus-within:shadow-md sm:p-4",
        doubtful && "border-abnormal/50 bg-abnormal/[0.04]",
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-medium text-muted-foreground tabular">
          {index + 1}
        </span>
        {doubtful && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-abnormal">
            <TriangleAlert className="size-3.5" /> Check this row
          </span>
        )}
        {test.raw_name && test.raw_name.toLowerCase() !== test.test_name.toLowerCase() && (
          <span className="truncate text-xs text-muted-foreground" title="As printed on the report">
            Printed: “{test.raw_name}”
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="ml-auto text-muted-foreground hover:text-destructive"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label={`Remove row ${index + 1}`}
        >
          <Trash2 />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-12 sm:gap-3">
        <div className="col-span-2 space-y-1 sm:col-span-7">
          <Label htmlFor={`${id}-name`} className="text-xs text-muted-foreground">
            Test name
          </Label>
          <Input
            id={`${id}-name`}
            list="rs-test-names"
            value={test.test_name}
            onChange={(e) => onChange({ test_name: e.target.value })}
            aria-invalid={!!nameErr}
            autoComplete="off"
            className="h-10 md:h-9"
            placeholder="e.g. Hemoglobin"
          />
        </div>
        <div className="col-span-2 space-y-1 sm:col-span-5">
          <Label htmlFor={`${id}-type`} className="text-xs text-muted-foreground">
            Test type
          </Label>
          <Select value={test.test_type} onValueChange={(v) => onChange({ test_type: v as DraftTest["test_type"] })}>
            <SelectTrigger id={`${id}-type`} className="h-10 w-full md:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1 sm:col-span-3">
          <Label htmlFor={`${id}-result`} className="text-xs text-muted-foreground">
            Result
          </Label>
          <Input
            id={`${id}-result`}
            value={test.result_value}
            onChange={(e) => onChange({ result_value: e.target.value })}
            aria-invalid={!!resultErr}
            autoComplete="off"
            className="h-10 font-medium tabular md:h-9"
            placeholder="13.5"
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor={`${id}-unit`} className="text-xs text-muted-foreground">
            Unit
          </Label>
          <Input
            id={`${id}-unit`}
            value={test.unit}
            onChange={(e) => onChange({ unit: e.target.value })}
            autoComplete="off"
            className="h-10 md:h-9"
            placeholder="g/dL"
          />
        </div>
        <div className="col-span-2 space-y-1 sm:col-span-4">
          <Label htmlFor={`${id}-ref`} className="text-xs text-muted-foreground">
            Reference range
          </Label>
          <Input
            id={`${id}-ref`}
            value={test.reference_value}
            onChange={(e) => onChange({ reference_value: e.target.value })}
            autoComplete="off"
            className="h-10 md:h-9"
            placeholder="13.0 - 17.0"
          />
        </div>
        <div className="col-span-2 space-y-1 sm:col-span-3">
          <Label htmlFor={`${id}-status`} className="text-xs text-muted-foreground">
            Status
          </Label>
          <div className="flex items-center gap-1">
            <Select value={test.status} onValueChange={(v) => onChange({ status: v as TestStatus })}>
              <SelectTrigger id={`${id}-status`} className="h-10 w-full md:h-9" aria-label="Status">
                <SelectValue>
                  <StatusBadge status={test.status} className="px-1.5" />
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {TEST_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!test.statusAuto && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => onChange({ statusAuto: true })}
                    aria-label="Work out the status automatically again"
                  >
                    <RotateCcw />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Set automatically</TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
      </div>
      {(nameErr || resultErr) && <p className="mt-2 text-xs text-destructive">{nameErr ?? resultErr}</p>}
    </li>
  );
}

export interface ReportEditorProps {
  initial: ReportDraft;
  pages: PreviewPage[];
  suggestions: EditorSuggestions;
  warnings?: string[];
  methodNote?: string | null;
  submitLabel: string;
  saving: string | null;
  onSave: (draft: ReportDraft) => void;
  onCancel?: () => void;
  cancelLabel?: string;
}

export function ReportEditor({
  initial,
  pages,
  suggestions,
  warnings = [],
  methodNote,
  submitLabel,
  saving,
  onSave,
  onCancel,
  cancelLabel = "Cancel",
}: ReportEditorProps) {
  const [draft, setDraft] = useState<ReportDraft>(initial);
  const [problems, setProblems] = useState<DraftProblem[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const dirty = useRef(false);
  const today = todayIso();

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty.current && !saving) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saving]);

  const testNames = useMemo(
    () => [...new Set([...suggestions.testNames, ...KNOWN_TEST_NAMES])].sort((a, b) => a.localeCompare(b)),
    [suggestions.testNames],
  );

  const set = (patch: Partial<ReportDraft>) => {
    dirty.current = true;
    setDraft((d) => ({ ...d, ...patch }));
  };
  const setTest = (key: string, patch: Partial<DraftTest>) => {
    dirty.current = true;
    setDraft((d) => ({ ...d, tests: d.tests.map((t) => (t.key === key ? updateTest(t, patch, d.sex) : t)) }));
  };
  const addTest = () => {
    dirty.current = true;
    setDraft((d) => ({ ...d, tests: [...d.tests, emptyTest()] }));
    requestAnimationFrame(() => {
      const inputs = document.querySelectorAll<HTMLInputElement>('input[list="rs-test-names"]');
      inputs[inputs.length - 1]?.focus();
    });
  };
  const removeTest = (key: string) => {
    dirty.current = true;
    setDraft((d) => ({ ...d, tests: d.tests.filter((t) => t.key !== key) }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateDraft(draft, today);
    setProblems(found);
    if (found.length) {
      document.getElementById("rs-problems")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    dirty.current = false;
    onSave(draft);
  };

  const filled = meaningfulTests(draft).length;
  const flagged = draft.tests.filter((t) => t.status === "High" || t.status === "Low" || t.status === "Abnormal").length;
  const doubtful = draft.tests.filter((t) => t.confidence === "low" || t.confidence === "medium").length;

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
      <datalist id="rs-test-names">
        {testNames.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <datalist id="rs-hospitals">
        {suggestions.hospitals.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <datalist id="rs-patients">
        {suggestions.patients.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      {/* Document: sticky beside the form on large screens, collapsible on phones. */}
      <aside className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto">
        <div className="hidden lg:block">
          <Preview pages={pages} />
        </div>
        <Collapsible open={previewOpen} onOpenChange={setPreviewOpen} className="lg:hidden">
          <CollapsibleTrigger asChild>
            <Button type="button" variant="outline" className="h-11 w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <ImageIcon />
                {pages.length ? `Show the scan (${pages.length} ${pages.length === 1 ? "page" : "pages"})` : "No scan attached"}
              </span>
              <ChevronDown className={cn("transition-transform", previewOpen && "rotate-180")} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3">
            <Preview pages={pages} />
          </CollapsibleContent>
        </Collapsible>
      </aside>

      <div className="min-w-0 space-y-5">
        {(warnings.length > 0 || methodNote) && (
          <Alert className={cn(warnings.length ? "border-abnormal/40 bg-abnormal/[0.06]" : "")}>
            <TriangleAlert className={cn(warnings.length ? "text-abnormal" : "text-primary")} />
            <AlertTitle>{warnings.length ? "Please check before saving" : "Ready to review"}</AlertTitle>
            <AlertDescription>
              <ul className="list-disc space-y-0.5 pl-4">
                {methodNote && <li>{methodNote}</li>}
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
                {doubtful > 0 && <li>{doubtful} highlighted {doubtful === 1 ? "row needs" : "rows need"} a closer look.</li>}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {problems.length > 0 && (
          <Alert variant="destructive" id="rs-problems" role="alert">
            <TriangleAlert />
            <AlertTitle>Fix these to save</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {problems.slice(0, 8).map((p) => (
                  <li key={p.field + p.message}>{p.message}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Report details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="hospital">Hospital or lab</Label>
              <Input
                id="hospital"
                list="rs-hospitals"
                value={draft.hospital_name}
                onChange={(e) => set({ hospital_name: e.target.value })}
                aria-invalid={!!fieldError(problems, "hospital_name")}
                autoComplete="off"
                className="h-10 md:h-9"
                placeholder="e.g. City Diagnostic Centre"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-date">Report date</Label>
              <Input
                id="report-date"
                type="date"
                max={today}
                value={draft.report_date}
                onChange={(e) => set({ report_date: e.target.value })}
                aria-invalid={!!fieldError(problems, "report_date")}
                className="h-10 md:h-9"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="report-time">
                Time <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="report-time"
                type="time"
                value={draft.report_time}
                onChange={(e) => set({ report_time: e.target.value })}
                aria-invalid={!!fieldError(problems, "report_time")}
                className="h-10 md:h-9"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="patient">
                Patient <span className="font-normal text-muted-foreground">(optional, for family members)</span>
              </Label>
              <Input
                id="patient"
                list="rs-patients"
                value={draft.patient_name}
                onChange={(e) => set({ patient_name: e.target.value })}
                autoComplete="off"
                className="h-10 md:h-9"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="notes">
                Notes <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="notes"
                value={draft.notes}
                onChange={(e) => set({ notes: e.target.value })}
                maxLength={2000}
                rows={2}
                placeholder="e.g. fasting sample, taken after medication change"
              />
            </div>
          </CardContent>
        </Card>

        <section aria-labelledby="tests-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="tests-heading" className="text-base font-semibold">
              Results <Badge variant="secondary" className="ml-1 tabular">{filled}</Badge>
              {flagged > 0 && (
                <Badge variant="outline" className="ml-1 border-abnormal/40 text-abnormal">
                  {flagged} flagged
                </Badge>
              )}
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={addTest}>
              <Plus /> Add result
            </Button>
          </div>
          <ol className="space-y-3">
            {draft.tests.map((t, i) => (
              <TestRow
                key={t.key}
                test={t}
                index={i}
                problems={problems}
                onChange={(patch) => setTest(t.key, patch)}
                onRemove={() => removeTest(t.key)}
                canRemove={draft.tests.length > 1}
              />
            ))}
          </ol>
          <Button type="button" variant="ghost" className="h-11 w-full border border-dashed" onClick={addTest}>
            <Plus /> Add another result
          </Button>
        </section>

        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t bg-background/90 px-4 pt-3 pb-8 backdrop-blur-lg sm:-mx-6 sm:px-6 md:bottom-0 md:pb-3 lg:mx-0 lg:rounded-xl lg:border lg:px-4">
          <div className="flex items-center gap-2">
            {onCancel && (
              <Button type="button" variant="ghost" size="lg" className="h-11" onClick={onCancel} disabled={!!saving}>
                {cancelLabel}
              </Button>
            )}
            <Button type="submit" size="lg" className="h-11 flex-1 text-base sm:ml-auto sm:flex-none sm:px-6" disabled={!!saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {saving ?? submitLabel}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
