/** A piece of text with its position on the page (top-left origin, any unit). */
export interface PositionedText {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Marker placed between table columns; the parser splits on 3+ spaces. */
export const COLUMN_GAP = "   ";

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Groups words into visual rows and joins each row left to right, inserting a
 * column gap where the horizontal space is wide. Works for OCR words and PDF
 * text items alike.
 */
export function buildLines(items: PositionedText[]): string[] {
  const words = items.filter((w) => w.text.trim() && w.x1 > w.x0 && w.y1 > w.y0);
  if (words.length === 0) return [];

  const heights = words.map((w) => w.y1 - w.y0);
  const typicalHeight = median(heights) || 1;

  // Sort by vertical centre, then sweep, attaching each word to the closest open row.
  const sorted = [...words].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const rows: { centre: number; height: number; words: PositionedText[] }[] = [];

  for (const w of sorted) {
    const centre = (w.y0 + w.y1) / 2;
    const h = w.y1 - w.y0;
    let target: (typeof rows)[number] | null = null;
    for (let r = rows.length - 1; r >= 0 && r >= rows.length - 3; r--) {
      const row = rows[r];
      const tolerance = Math.max(Math.min(row.height, h), typicalHeight) * 0.5;
      if (Math.abs(row.centre - centre) <= tolerance) {
        target = row;
        break;
      }
    }
    if (target) {
      const n = target.words.length;
      target.centre = (target.centre * n + centre) / (n + 1);
      target.height = Math.max(target.height, h);
      target.words.push(w);
    } else {
      rows.push({ centre, height: h, words: [w] });
    }
  }

  return rows.map((row) => {
    const ws = row.words.sort((a, b) => a.x0 - b.x0);
    let line = "";
    let prev: PositionedText | null = null;
    for (const w of ws) {
      if (prev) {
        const gap = w.x0 - prev.x1;
        const charWidth = Math.max(
          (prev.x1 - prev.x0) / Math.max(prev.text.length, 1),
          (w.x1 - w.x0) / Math.max(w.text.length, 1),
          1e-6,
        );
        const rowHeight = Math.max(prev.y1 - prev.y0, w.y1 - w.y0);
        if (gap > Math.max(2.5 * charWidth, 0.9 * rowHeight)) line += COLUMN_GAP;
        else if (gap > 0.2 * charWidth) line += " ";
        // else: touching pieces (PDF glyph runs) join without a space
      }
      line += w.text;
      prev = w;
    }
    return line.replace(/\s+$/, "");
  });
}
