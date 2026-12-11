/** Reads PDFs in the browser with pdf.js: the text layer when there is one, page images otherwise. */
import type { PDFDocumentProxy } from "pdfjs-dist";
import { buildLines, type PositionedText } from "./lines";
import { context2d, makeCanvas } from "./preprocess";

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");

let loader: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  loader ??= import("pdfjs-dist/legacy/build/pdf.mjs")
    .then((pdfjs) => {
      // Copied into /public by scripts/copy-pdf-worker.mjs before dev and build.
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return pdfjs;
    })
    .catch((err) => {
      loader = null;
      throw err;
    });
  return loader;
}

export interface OpenedPdf {
  pageCount: number;
  /** Text rows of a page (1-based), rebuilt from positioned text items. */
  textLines(pageNumber: number): Promise<string[]>;
  /** Renders a page (1-based) so its long side is about `longSide` pixels. */
  render(pageNumber: number, longSide: number): Promise<HTMLCanvasElement>;
  close(): Promise<void>;
}

export async function openPdf(file: Blob): Promise<OpenedPdf> {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  let doc: PDFDocumentProxy;
  try {
    doc = await task.promise;
  } catch (err) {
    void task.destroy();
    const name = err instanceof Error ? err.name : "";
    if (name === "PasswordException") throw new Error("This PDF is password-protected. Remove the password and try again.");
    throw new Error("This PDF could not be opened. It may be damaged.");
  }

  return {
    pageCount: doc.numPages,

    async textLines(pageNumber) {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: PositionedText[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const tx = pdfjs.Util.transform(viewport.transform, item.transform) as number[];
        const fontHeight = Math.hypot(tx[2], tx[3]) || Math.abs(item.height) || 10;
        const x0 = tx[4];
        const baseline = tx[5];
        const width = item.width * viewport.scale || item.str.length * fontHeight * 0.5;
        items.push({ text: item.str, x0, x1: x0 + width, y0: baseline - fontHeight, y1: baseline });
      }
      page.cleanup();
      return buildLines(items);
    },

    async render(pageNumber, longSide) {
      const page = await doc.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(longSide / Math.max(base.width, base.height), 5);
      const viewport = page.getViewport({ scale });
      const canvas = makeCanvas(viewport.width, viewport.height);
      const ctx = context2d(canvas);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      page.cleanup();
      return canvas;
    },

    async close() {
      await task.destroy();
    },
  };
}
