"use client";

import {
  ArrowDown,
  ArrowUp,
  Camera,
  CircleX,
  FileText,
  FileUp,
  Info,
  Keyboard,
  Lightbulb,
  ScanText,
  ShieldCheck,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { ReportEditor, type EditorSuggestions, type PreviewPage } from "@/components/report-editor";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { draftFromExtraction, emptyDraft, type ReportDraft } from "@/lib/data/draft";
import { hashFiles } from "@/lib/data/files";
import { formatBytes, formatDate, todayIso } from "@/lib/data/format";
import { findDuplicate, friendlyError, saveNewReport, type Duplicate } from "@/lib/data/mutations";
import { ACCEPTED_TYPES, MAX_PAGES, checkFile, extractReport, isPdf, stopOcr, warmUpOcr } from "@/lib/extract";
import type { ExtractionMethod } from "@/lib/extract/types";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Step =
  | { name: "pick" }
  | { name: "reading"; message: string; progress: number }
  | { name: "review"; draft: ReportDraft; pages: PreviewPage[]; warnings: string[]; method: ExtractionMethod; note: string | null };

interface Picked {
  id: string;
  file: File;
  thumb: string | null;
}

const ACCEPT = [...ACCEPTED_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");

function methodNote(method: ExtractionMethod, confidence: number | null): string | null {
  if (method === "pdf-text") return "Read from the PDF's text, which is usually exact.";
  if (method === "ocr") {
    return confidence !== null && confidence >= 80
      ? "Read from the image. The text looked clear."
      : "Read from the image. Compare each value with the report.";
  }
  return null;
}

export function ScanFlow({ suggestions, startMode }: { suggestions: EditorSuggestions; startMode: "manual" | "upload" | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(() =>
    startMode === "manual"
      ? { name: "review", draft: emptyDraft(todayIso()), pages: [], warnings: [], method: "manual", note: null }
      : { name: "pick" },
  );
  const [picked, setPicked] = useState<Picked[]>([]);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ dup: Duplicate; draft: ReportDraft } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const hash = useRef<Promise<string | null> | null>(null);
  const previewUrls = useRef<string[]>([]);

  // Start downloading the OCR engine while the user picks files.
  useEffect(() => {
    warmUpOcr();
  }, []);

  useEffect(() => {
    if (startMode === "upload") fileInput.current?.click();
  }, [startMode]);

  // Free object URLs when leaving the page.
  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      abort.current?.abort();
    };
  }, []);

  const startOver = useCallback(() => {
    previewUrls.current.splice(0).forEach((u) => URL.revokeObjectURL(u));
    hash.current = null;
    setPicked([]);
    setSaving(null);
    setDuplicate(null);
    setStep({ name: "pick" });
  }, []);

  // Next.js keeps this page alive (hidden) after navigating away. Once a report is saved and the
  // page is hidden, clear it so the Scan tab opens fresh instead of on the saved report.
  const saved = useRef(false);
  useEffect(
    () => () => {
      if (saved.current) {
        saved.current = false;
        startOver();
      }
    },
    [startOver],
  );

  const track = (url: string) => {
    previewUrls.current.push(url);
    return url;
  };

  const addFiles = useCallback((list: FileList | File[] | null) => {
    if (!list) return;
    const files = [...list];
    const accepted: Picked[] = [];
    for (const file of files) {
      const problem = checkFile(file);
      if (problem) {
        toast.error(problem);
        continue;
      }
      const thumb = isPdf(file) ? null : track(URL.createObjectURL(file));
      accepted.push({ id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file, thumb });
    }
    setPicked((prev) => {
      const next = [...prev, ...accepted];
      if (next.length > MAX_PAGES) toast.warning(`Up to ${MAX_PAGES} pages per report. Extra files were left out.`);
      return next.slice(0, MAX_PAGES);
    });
  }, []);

  const move = (index: number, delta: number) => {
    setPicked((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(index + delta, 0, item);
      return next;
    });
  };

  const files = useMemo(() => picked.map((p) => p.file), [picked]);

  const read = async () => {
    if (!files.length) return;
    const controller = new AbortController();
    abort.current = controller;
    hash.current = hashFiles(files).catch(() => null);
    setStep({ name: "reading", message: "Starting…", progress: 0 });
    try {
      const { report, previews } = await extractReport(files, {
        signal: controller.signal,
        onProgress: (p) => setStep({ name: "reading", message: p.message, progress: p.progress }),
      });
      const pages: PreviewPage[] = previews.map((blob, i) => ({
        url: track(URL.createObjectURL(blob)),
        kind: "image",
        name: `Page ${i + 1}`,
      }));
      const warnings = [...report.warnings];
      if (report.method === "ocr" && report.tests.length < 3) {
        warnings.push("Tip: retake the photo flat, in good light, with the whole page in view.");
      }
      setStep({
        name: "review",
        draft: draftFromExtraction(report, todayIso()),
        pages,
        warnings,
        method: report.method,
        note: methodNote(report.method, report.ocr_confidence),
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStep({ name: "pick" });
        return;
      }
      toast.error(err instanceof Error ? err.message : "The report could not be read.", {
        description: "You can still enter the results by hand.",
      });
      setStep({ name: "pick" });
    } finally {
      abort.current = null;
    }
  };

  const cancelReading = () => {
    abort.current?.abort();
    void stopOcr();
  };

  const save = async (draft: ReportDraft, skipDuplicateCheck = false) => {
    if (step.name !== "review") return;
    const supabase = createClient();
    try {
      setSaving("Checking…");
      const fileHash = (await hash.current) ?? null;
      if (!skipDuplicateCheck && fileHash) {
        const dup = await findDuplicate(supabase, fileHash);
        if (dup) {
          setSaving(null);
          setDuplicate({ dup, draft });
          return;
        }
      }
      const id = await saveNewReport(supabase, {
        draft,
        files: step.method === "manual" ? [] : files,
        hash: step.method === "manual" ? null : fileHash,
        method: step.method,
        onStage: setSaving,
      });
      toast.success("Report saved", { description: "Its results were added to your records." });
      saved.current = true;
      setSaving("Opening the report…");
      router.push(`/records/${id}`);
      router.refresh();
    } catch (err) {
      setSaving(null);
      toast.error("Not saved", { description: friendlyError(err) });
    }
  };

  if (step.name === "review") {
    return (
      <>
        <PageHeader
          title={step.method === "manual" ? "Enter results" : "Check and save"}
          description={
            step.method === "manual"
              ? "Type the results from your report."
              : "Compare the results with your report, fix anything that was misread, then save."
          }
        />
        <ReportEditor
          initial={step.draft}
          pages={step.pages}
          suggestions={suggestions}
          warnings={step.warnings}
          methodNote={step.note}
          submitLabel="Save & add to records"
          saving={saving}
          onSave={(d) => void save(d)}
          onCancel={() => {
            if (window.confirm("Discard this report? Nothing has been saved yet.")) startOver();
          }}
          cancelLabel="Discard"
        />
        <AlertDialog open={!!duplicate} onOpenChange={(o) => !o && setDuplicate(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>This report may already be saved</AlertDialogTitle>
              <AlertDialogDescription>
                This file is already in your records: the {duplicate?.dup.hospital_name} report dated{" "}
                {duplicate ? formatDate(duplicate.dup.report_date) : ""}. Saving again adds its results twice.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Don&apos;t save</AlertDialogCancel>
              <Button variant="outline" onClick={() => duplicate && router.push(`/records/${duplicate.dup.id}`)}>
                Open saved report
              </Button>
              <AlertDialogAction
                onClick={() => {
                  const d = duplicate?.draft;
                  setDuplicate(null);
                  if (d) void save(d, true);
                }}
              >
                Save anyway
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }

  if (step.name === "reading") {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center text-center">
        <div className="relative mb-6 flex size-24 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-3xl bg-primary/15" />
          <span className="relative flex size-20 items-center justify-center rounded-3xl bg-primary/12 text-primary">
            <ScanText className="size-10" />
          </span>
        </div>
        <h1 className="text-xl font-semibold">Reading your report</h1>
        <p className="mt-1 min-h-5 text-sm text-muted-foreground" aria-live="polite">
          {step.message}
        </p>
        <Progress value={Math.round(step.progress * 100)} className="mt-5 h-2 w-full" aria-label="Reading progress" />
        <p className="mt-2 text-xs text-muted-foreground tabular">{Math.round(step.progress * 100)}%</p>
        <p className="mt-6 flex items-start gap-2 text-left text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          This happens on your device. Photos can take up to a minute on older phones.
        </p>
        <Button variant="ghost" className="mt-4" onClick={cancelReading}>
          <CircleX /> Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Scan a report" description="Take a photo or upload the PDF. Add several photos for a multi-page report." />

      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT}
        multiple
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "relative rounded-3xl border-2 border-dashed bg-card p-6 text-center transition-colors sm:p-10",
          dragging ? "border-primary bg-primary/5" : "border-border",
        )}
      >
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <FileUp className="size-7" />
        </div>
        <p className="text-base font-medium">
          <span className="hidden md:inline">Drop photos or a PDF here</span>
          <span className="md:hidden">Add the report</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">JPEG, PNG, WebP or PDF · up to 10 MB each · {MAX_PAGES} pages</p>
        <div className="mt-6 grid gap-2 sm:flex sm:justify-center">
          <Button size="lg" className="h-12 text-base sm:px-6" onClick={() => cameraInput.current?.click()}>
            <Camera /> Take photo
          </Button>
          <Button size="lg" variant="outline" className="h-12 text-base sm:px-6" onClick={() => fileInput.current?.click()}>
            <FileUp /> Choose files
          </Button>
        </div>
      </div>

      {picked.length > 0 && (
        <Card className="mt-5">
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">
                {picked.length} {picked.length === 1 ? "page" : "pages"} ready
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setPicked([])}>
                Clear
              </Button>
            </div>
            <ul className="space-y-2">
              {picked.map((p, i) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl border p-2">
                  <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                    {p.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element -- local preview
                      <img src={p.thumb} alt="" className="size-full object-cover" />
                    ) : (
                      <FileText className="size-6 text-primary" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {i + 1}. {p.file.name}
                    </span>
                    <span className="text-xs text-muted-foreground">{formatBytes(p.file.size)}</span>
                  </span>
                  <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={i === picked.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setPicked((prev) => prev.filter((x) => x.id !== p.id))}
                    aria-label={`Remove ${p.file.name}`}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
            <div className="grid gap-2 sm:flex">
              <Button size="lg" className="h-12 flex-1 text-base" onClick={() => void read()}>
                <ScanText /> Read report
              </Button>
              <Button size="lg" variant="outline" className="h-12 text-base" onClick={() => cameraInput.current?.click()}>
                <Camera /> Add page
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() =>
            setStep({ name: "review", draft: emptyDraft(todayIso()), pages: [], warnings: [], method: "manual", note: null })
          }
          className="flex items-center gap-3 rounded-2xl border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-accent/40"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <Keyboard className="size-5" />
          </span>
          <span>
            <span className="block text-sm font-medium">Enter manually</span>
            <span className="text-xs text-muted-foreground">Type results without a scan</span>
          </span>
        </button>
        <div className="flex items-start gap-3 rounded-2xl border border-dashed p-4">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-abnormal" />
          <p className="text-xs text-muted-foreground">
            For best results: lay the page flat, use good light, avoid shadows and fill the frame. PDFs from the lab are read
            most accurately.
          </p>
        </div>
      </div>
      <p className="mt-5 flex items-start justify-center gap-2 text-center text-xs text-muted-foreground">
        <Info className="mt-px size-3.5 shrink-0" />
        Reports are read on your device. Only the saved results and a compressed copy of the scan are stored in your account.
      </p>
    </div>
  );
}
