/**
 * Turns report files (photos or PDFs) into structured results, entirely in the browser.
 * PDF text layers are read directly; everything else goes through OCR.
 */
import { recognize, stopOcr, type OcrResult, type PageMode } from "./ocr";
import { openPdf, type OpenedPdf } from "./pdf";
import { parseReport } from "./parse-report";
import { canvasToBlob, drawScaled, loadBitmap, prepareForOcr, releaseCanvas } from "./preprocess";
import type { ExtractedReport } from "./types";

export const MAX_PAGES = 10;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

export interface ExtractProgress {
  /** Short, human message for the progress screen. */
  message: string;
  /** Overall progress, 0–1. */
  progress: number;
}

export interface ExtractionOutput {
  report: ExtractedReport;
  /** One JPEG per page, for showing next to the review form. */
  previews: Blob[];
}

export interface ExtractOptions {
  onProgress?: (p: ExtractProgress) => void;
  signal?: AbortSignal;
  today?: Date;
}

type PageSource = { kind: "image"; file: File } | { kind: "pdf"; pdf: OpenedPdf; page: number };

interface PageResult {
  lines: string[];
  ocrConfidence: number | null;
  preview: Blob;
}

const PREVIEW_LONG_SIDE = 1600;
const OCR_MAX_LONG_SIDE = 2800;
const OCR_MIN_LONG_SIDE = 1800;
const MIN_TEXT_LAYER_CHARS = 50;
/** A reading this good is kept without trying the other strategies. */
const GOOD_ENOUGH_TESTS = 3;
const GOOD_CONFIDENCE = 80;

export function isPdf(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

/** Returns a reason the file cannot be used, or null when it is fine. */
export function checkFile(file: File): string | null {
  const okType = isPdf(file) || (ACCEPTED_TYPES as readonly string[]).includes(file.type);
  if (!okType) return `"${file.name}" is not a JPEG, PNG, WebP or PDF file.`;
  if (file.size > MAX_FILE_BYTES) return `"${file.name}" is larger than 10 MB.`;
  if (file.size === 0) return `"${file.name}" is empty.`;
  return null;
}

function abortError(): DOMException {
  return new DOMException("The scan was cancelled.", "AbortError");
}

function testCount(lines: string[], today: Date): number {
  return parseReport(lines, { today }).tests.length;
}

function better(a: OcrResult & { tests: number }, b: OcrResult & { tests: number }) {
  if (a.tests !== b.tests) return a.tests > b.tests ? a : b;
  return a.confidence >= b.confidence ? a : b;
}

export async function extractReport(files: File[], options: ExtractOptions = {}): Promise<ExtractionOutput> {
  const { onProgress, signal } = options;
  const today = options.today ?? new Date();
  const notify = (message: string, progress: number) => onProgress?.({ message, progress: Math.min(1, Math.max(0, progress)) });
  const check = () => {
    if (signal?.aborted) throw abortError();
  };
  const onAbort = () => void stopOcr();
  signal?.addEventListener("abort", onAbort, { once: true });

  const pdfs: OpenedPdf[] = [];
  const extraWarnings: string[] = [];

  try {
    notify("Opening files…", 0);
    const sources: PageSource[] = [];
    for (const file of files) {
      check();
      const problem = checkFile(file);
      if (problem) throw new Error(problem);
      if (isPdf(file)) {
        const pdf = await openPdf(file);
        pdfs.push(pdf);
        for (let p = 1; p <= pdf.pageCount; p++) sources.push({ kind: "pdf", pdf, page: p });
      } else {
        sources.push({ kind: "image", file });
      }
    }
    if (sources.length === 0) throw new Error("Add a photo or PDF of the report first.");
    if (sources.length > MAX_PAGES) {
      extraWarnings.push(`Only the first ${MAX_PAGES} pages were read.`);
      sources.length = MAX_PAGES;
    }

    const total = sources.length;
    const results: PageResult[] = [];

    for (const [index, source] of sources.entries()) {
      check();
      const label = total > 1 ? ` page ${index + 1} of ${total}` : "";
      const at = (fraction: number) => (index + fraction) / total;

      // OCR one prepared page with up to three strategies, keeping the best. Greyscale first:
      // Tesseract's own thresholding handles clean and grainy pages well; our adaptive
      // black-and-white version rescues photos with shadows or uneven light.
      const ocrPage = async (canvas: HTMLCanvasElement): Promise<OcrResult> => {
        notify(`Cleaning up${label || " the image"}…`, at(0.05));
        const prepared = prepareForOcr(canvas);
        const plan: { image: HTMLCanvasElement; mode: PageMode }[] = [
          { image: prepared.gray, mode: "block" },
          { image: prepared.binary, mode: "block" },
          { image: prepared.binary, mode: "sparse" },
        ];
        let best: (OcrResult & { tests: number }) | null = null;
        try {
          for (const [attempt, step] of plan.entries()) {
            check();
            const base = 0.1 + attempt * 0.3;
            const result = await recognize(step.image, step.mode, (status, progress) => {
              if (/load|init/i.test(status) && progress < 1) {
                notify("Getting the text reader ready (first time only)…", at(base));
              } else {
                const extra = attempt > 0 ? " (another try)" : "";
                notify(`Reading text${label}${extra}…`, at(base + progress * 0.3));
              }
            }).catch((err: unknown) => {
              if (signal?.aborted) throw abortError();
              throw err;
            });
            const scored = { ...result, tests: testCount(result.lines, today) };
            best = best ? better(best, scored) : scored;
            if (best.tests >= GOOD_ENOUGH_TESTS && best.confidence >= GOOD_CONFIDENCE) break;
          }
        } finally {
          releaseCanvas(prepared.binary);
          releaseCanvas(prepared.gray);
        }
        return best ?? { lines: [], confidence: 0 };
      };

      if (source.kind === "pdf") {
        notify(`Reading PDF${label}…`, at(0));
        const textLines = await source.pdf.textLines(source.page);
        const chars = textLines.join("").replace(/\s/g, "").length;
        const previewCanvas = await source.pdf.render(source.page, PREVIEW_LONG_SIDE);
        const preview = await canvasToBlob(previewCanvas);
        releaseCanvas(previewCanvas);

        if (chars >= MIN_TEXT_LAYER_CHARS && testCount(textLines, today) > 0) {
          results.push({ lines: textLines, ocrConfidence: null, preview });
          continue;
        }
        // Scanned PDF (or unreadable text layer): render sharply and OCR it.
        const canvas = await source.pdf.render(source.page, OCR_MAX_LONG_SIDE);
        try {
          const ocr = await ocrPage(canvas);
          const useText = chars >= MIN_TEXT_LAYER_CHARS && testCount(ocr.lines, today) === 0;
          results.push(
            useText
              ? { lines: textLines, ocrConfidence: null, preview }
              : { lines: ocr.lines, ocrConfidence: ocr.confidence, preview },
          );
        } finally {
          releaseCanvas(canvas);
        }
        continue;
      }

      notify(`Opening photo${label}…`, at(0));
      const bitmap = await loadBitmap(source.file);
      let canvas: HTMLCanvasElement | null = null;
      try {
        const previewCanvas = drawScaled(bitmap, PREVIEW_LONG_SIDE);
        const preview = await canvasToBlob(previewCanvas);
        releaseCanvas(previewCanvas);
        canvas = drawScaled(bitmap, OCR_MAX_LONG_SIDE, OCR_MIN_LONG_SIDE);
        bitmap.close();
        const ocr = await ocrPage(canvas);
        results.push({ lines: ocr.lines, ocrConfidence: ocr.confidence, preview });
      } finally {
        bitmap.close();
        releaseCanvas(canvas);
      }
    }

    check();
    notify("Organising results…", 0.98);
    const lines = results.flatMap((r, i) => (i === 0 ? r.lines : ["", ...r.lines]));
    const parsed = parseReport(lines, { today });

    const confidences = results.map((r) => r.ocrConfidence).filter((c): c is number => c !== null);
    const ocrConfidence = confidences.length ? confidences.reduce((a, b) => a + b, 0) / confidences.length : null;
    const warnings = [...extraWarnings, ...parsed.warnings];
    if (ocrConfidence !== null && ocrConfidence < 60 && parsed.tests.length > 0) {
      warnings.unshift("This scan was hard to read. Check every value against the report before saving.");
    }

    notify("Done", 1);
    return {
      report: {
        ...parsed,
        warnings,
        method: confidences.length ? "ocr" : "pdf-text",
        ocr_confidence: ocrConfidence === null ? null : Math.round(ocrConfidence),
        raw_text: lines.join("\n"),
      },
      previews: results.map((r) => r.preview),
    };
  } finally {
    signal?.removeEventListener("abort", onAbort);
    await Promise.allSettled(pdfs.map((p) => p.close()));
  }
}

export { warmUpOcr, stopOcr } from "./ocr";
export { parseReport } from "./parse-report";
export * from "./types";
