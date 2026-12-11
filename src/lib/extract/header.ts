import { collapseSpaces, smartTitleCase } from "./text";
import type { Sex } from "./types";

// ── Dates ──────────────────────────────────────────────────

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*\\.?";

const DATE_PATTERNS: { re: RegExp; order: "numeric" | "ymd" | "dmy-name" | "mdy-name" }[] = [
  { re: /(?<!\d)(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})(?!\d)/g, order: "ymd" },
  { re: /(?<!\d)(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})(?!\d)/g, order: "numeric" },
  { re: new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-/.,]*${MON}[\\s\\-/.,']*(\\d{4}|\\d{2})(?!\\d)`, "gi"), order: "dmy-name" },
  { re: new RegExp(`\\b${MON}\\s*(\\d{1,2})(?:st|nd|rd|th)?,?\\s*(\\d{4})(?!\\d)`, "gi"), order: "mdy-name" },
];

function fullYear(y: number): number {
  if (y >= 100) return y;
  return y < 70 ? 2000 + y : 1900 + y;
}

function validDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export interface DateOptions {
  today: Date;
  /** Read 05/06/2026 as 5 June (true) or May 6 (false) when both are possible. */
  dayFirst: boolean;
}

export interface FoundDate {
  iso: string;
  line: number;
  index: number;
  end: number;
}

export function findDatesInLine(line: string, lineNo: number, opts: DateOptions): FoundDate[] {
  const out: FoundDate[] = [];
  const taken: [number, number][] = [];
  const maxTime = opts.today.getTime() + 2 * 86_400_000;

  for (const { re, order } of DATE_PATTERNS) {
    re.lastIndex = 0;
    for (const m of line.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (taken.some(([a, b]) => start < b && end > a)) continue;

      let y: number, mo: number, d: number;
      if (order === "ymd") {
        y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]);
      } else if (order === "numeric") {
        const a = Number(m[1]);
        const b = Number(m[2]);
        y = fullYear(Number(m[3]));
        if (a > 12) { d = a; mo = b; }
        else if (b > 12) { d = b; mo = a; }
        else if (opts.dayFirst) { d = a; mo = b; }
        else { d = b; mo = a; }
      } else if (order === "dmy-name") {
        d = Number(m[1]); mo = MONTHS[m[2].toLowerCase()]; y = fullYear(Number(m[3]));
      } else {
        mo = MONTHS[m[1].toLowerCase()]; d = Number(m[2]); y = fullYear(Number(m[3]));
      }

      if (!validDate(y, mo, d) || y < 1990) continue;
      if (Date.UTC(y, mo - 1, d) > maxTime) continue;
      taken.push([start, end]);
      out.push({ iso: iso(y, mo, d), line: lineNo, index: start, end });
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

const LABELS: { re: RegExp; score: number }[] = [
  { re: /\b(birth|dob|d\.o\.b)\b/i, score: -100 },
  { re: /report(ed|ing)?\s*(date|on|time)?|date\s*of\s*report|delivery|released?|authori[sz]ed|verified|approved/i, score: 6 },
  { re: /collect(ed|ion)?|sample\s*(date|taken|drawn)|specimen\s*(date|taken)|sampling|drawn/i, score: 4 },
  { re: /receiv(ed|ing)?|arrival/i, score: 3 },
  { re: /regist(ered|ration)?|reg\.?\s*date|bill(ing)?|invoice|order(ed)?|booking|entry|admission/i, score: 2 },
  { re: /print(ed)?/i, score: 1 },
  { re: /\bdate\b/i, score: 1.5 },
];

function labelScore(text: string): number {
  let best = 0;
  let found = false;
  for (const { re, score } of LABELS) {
    if (re.test(text)) {
      if (score < 0) return score;
      if (!found || score > best) best = score;
      found = true;
    }
  }
  return found ? best : 1;
}

// ── Time ───────────────────────────────────────────────────

const TIME_RE = /(?<![\d.:])([01]?\d|2[0-3])\s*[:.]\s*([0-5]\d)(?:\s*[:.]\s*[0-5]\d)?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?(?![\d])/i;

/** Finds a clock time; a "." separator is only trusted when AM/PM follows. */
export function findTime(text: string): string | null {
  const re = new RegExp(TIME_RE.source, "gi");
  for (const m of text.matchAll(re)) {
    const ampm = m[3]?.toLowerCase().replace(/[.\s]/g, "");
    const sep = m[0].replace(/^\d+\s*/, "").charAt(0);
    if (sep === "." && !ampm) continue;
    let h = Number(m[1]);
    const min = Number(m[2]);
    if (ampm) {
      if (h < 1 || h > 12) continue;
      if (ampm === "pm" && h !== 12) h += 12;
      if (ampm === "am" && h === 12) h = 0;
    }
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  }
  return null;
}

export function pickReportDateTime(
  lines: string[],
  opts: DateOptions,
): { date: string | null; time: string | null } {
  let best: { found: FoundDate; score: number } | null = null;

  for (const [i, line] of lines.entries()) {
    for (const found of findDatesInLine(line, i, opts)) {
      let label = line.slice(Math.max(0, found.index - 45), found.index);
      if (!/[a-z]{3,}/i.test(label) && i > 0) label = `${lines[i - 1]} ${label}`;
      let score = labelScore(label);
      if (score < 0) continue;
      // Earlier lines (page header) are slightly more trustworthy than footers.
      score -= Math.min(i, 60) * 0.01;
      if (!best || score > best.score) best = { found, score };
    }
  }

  if (!best) return { date: null, time: findLabelledTime(lines) };
  const { found } = best;
  const line = lines[found.line];
  const after = line.slice(found.end, found.end + 30);
  const time = findTime(after) ?? findLabelledTime(lines);
  return { date: found.iso, time };
}

function findLabelledTime(lines: string[]): string | null {
  for (const line of lines) {
    const m = /\b(report(ed|ing)?\s*time|time\s*of\s*report|time)\s*[:\-]\s*(.{0,20})/i.exec(line);
    if (m) {
      const t = findTime(m[3]);
      if (t) return t;
    }
  }
  return null;
}

// ── Hospital ───────────────────────────────────────────────

const HOSPITAL_WORDS =
  /\b(hospitals?|clinics?|diagnostics?|diagnostic\s+cent(er|re)|laborator(y|ies)|labs?|medical|cent(er|re)|pathology|health\s*care|healthcare|health|institute|nursing\s+home|polyclinic|imaging|medicare|specialized|specialised)\b/i;
const NOT_HOSPITAL =
  /\b(report|test\s+name|investigation|result|department|dept|patient|ref(erred)?\.?\s*by|consultant|specimen|sample|phone|tel|mobile|cell|fax|e-?mail|www\.|http|road|house|lane|floor|block|sector|avenue|plot|hotline|page|bill|invoice|reg\.?\s*no|id\s*no|age|sex|date)\b|@/i;

export function findHospital(lines: string[], limit = 14): string | null {
  let best: { text: string; score: number } | null = null;
  for (const [i, raw] of lines.slice(0, limit).entries()) {
    const text = collapseSpaces(raw.replace(/\s{3,}.*$/, "")); // first column only
    if (text.length < 4 || text.length > 90) continue;
    const letters = text.replace(/[^A-Za-z]/g, "").length;
    if (letters < 4 || letters / text.length < 0.6) continue;
    let score = 0;
    if (HOSPITAL_WORDS.test(text)) score += 4;
    if (NOT_HOSPITAL.test(text)) score -= 5;
    if (/\d{3,}/.test(text)) score -= 2;
    if (text === text.toUpperCase()) score += 0.5;
    if (/\b(ltd|limited|pvt|plc)\b\.?/i.test(text)) score += 1;
    score -= i * 0.15;
    if (score >= 3 && (!best || score > best.score)) best = { text, score };
  }
  if (!best) return null;
  const cleaned = best.text.replace(/^[^A-Za-z0-9(]+|[^A-Za-z0-9).]+$/g, "");
  return smartTitleCase(cleaned);
}

// ── Patient ────────────────────────────────────────────────

const STOP_AFTER_NAME = /\s{2,}|\b(age|sex|gender|ref|refd|referred|id|date|mobile|phone|bill|reg|uhid|mrn|(?:sample|specimen)\s*(?:collected|collection|received|drawn|date|type|id|no|on)|visit|patient\s*id)\b|[|:]/i;

export function findPatientName(lines: string[]): string | null {
  for (const line of lines.slice(0, 30)) {
    const m = /\b(?:patient(?:'s)?\s*name|pt\.?\s*name|name\s+of\s+(?:the\s+)?patient|name)\s*[:\-.]\s*(.+)/i.exec(line);
    if (!m) continue;
    let name = m[1];
    const stop = STOP_AFTER_NAME.exec(name);
    if (stop) name = name.slice(0, stop.index);
    name = collapseSpaces(name.replace(/[^A-Za-z .'\-]/g, " ")).replace(/[.\-\s]+$/, "");
    if (name.replace(/[^A-Za-z]/g, "").length >= 2 && name.length <= 60) return smartTitleCase(name);
  }
  return null;
}

export function findSex(lines: string[]): Sex | null {
  const text = lines.slice(0, 40).join("\n");
  const patterns = [
    /\b(?:sex|gender)\s*[:\-/]?\s*(male|female|m|f)\b/i,
    /\bage\s*\/\s*(?:sex|gender)\s*[:\-]?\s*\d{1,3}\s*[a-z]*\s*[/,]\s*(male|female|m|f)\b/i,
    /\b\d{1,3}\s*(?:y|yr|yrs|years?)\.?\s*[/,|]\s*(male|female|m|f)\b/i,
  ];
  for (const re of patterns) {
    const m = re.exec(text);
    if (m) return /^m/i.test(m[1]) ? "male" : "female";
  }
  return null;
}
