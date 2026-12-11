/** On-device OCR with tesseract.js. The engine and English data download once, then the browser caches them. */
import type Tesseract from "tesseract.js";
import { buildLines, type PositionedText } from "./lines";

type Worker = Tesseract.Worker;
type ProgressListener = (status: string, progress: number) => void;

let workerPromise: Promise<Worker> | null = null;
let listener: ProgressListener | null = null;

/** tesseract.js is CommonJS; bundlers expose it either as the namespace or as `default`. */
async function loadTesseract(): Promise<typeof Tesseract> {
  const mod = (await import("tesseract.js")) as unknown as { default?: typeof Tesseract } & typeof Tesseract;
  return mod.default ?? mod;
}

async function getWorker(): Promise<Worker> {
  workerPromise ??= (async () => {
    const { createWorker, OEM } = await loadTesseract();
    const worker = await createWorker("eng", OEM.LSTM_ONLY, {
      logger: (m) => listener?.(m.status, m.progress),
    });
    await worker.setParameters({ preserve_interword_spaces: "1", user_defined_dpi: "300" });
    return worker;
  })().catch((err) => {
    workerPromise = null;
    throw new Error(
      navigator.onLine
        ? "The text reader could not start. Reload the page and try again."
        : "The text reader needs the internet the first time it runs. Connect and try again.",
      { cause: err },
    );
  });
  return workerPromise;
}

/** Downloads and starts the OCR engine ahead of time (call when the Scan screen opens). */
export function warmUpOcr(): void {
  void getWorker().catch(() => undefined);
}

/** Stops the OCR engine and frees its memory. Also used to cancel a running scan. */
export async function stopOcr(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (!pending) return;
  try {
    await (await pending).terminate();
  } catch {
    // already gone
  }
}

export type PageMode = "block" | "sparse";

export interface OcrResult {
  lines: string[];
  /** Mean word confidence, 0–100. */
  confidence: number;
}

/** Reads one prepared page image. `onProgress` receives 0–1 for this page. */
export async function recognize(
  image: HTMLCanvasElement,
  mode: PageMode,
  onProgress?: (status: string, progress: number) => void,
): Promise<OcrResult> {
  const worker = await getWorker();
  const { PSM } = await loadTesseract();
  listener = onProgress ?? null;
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: mode === "sparse" ? PSM.SPARSE_TEXT : PSM.SINGLE_BLOCK,
    });
    const { data } = await worker.recognize(image, { rotateAuto: true }, { blocks: true, text: false });

    const words: PositionedText[] = [];
    let confSum = 0;
    for (const block of data.blocks ?? []) {
      for (const para of block.paragraphs) {
        for (const line of para.lines) {
          for (const w of line.words) {
            const text = w.text.trim();
            if (!text) continue;
            // Very low-confidence specks are usually dirt or table borders.
            if (w.confidence < 15 && !/[A-Za-z0-9]{2,}/.test(text)) continue;
            words.push({ text, ...w.bbox });
            confSum += w.confidence;
          }
        }
      }
    }
    return { lines: buildLines(words), confidence: words.length ? confSum / words.length : 0 };
  } finally {
    listener = null;
  }
}
