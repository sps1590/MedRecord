import { collapseSpaces, fixDigits, parseNumber } from "./text";
import type { Sex, TestStatus } from "./types";

// ── Result values ───────────────────────────────────────────

export type ValueKind = "number" | "comparator" | "range" | "titre" | "text";

export interface ParsedValue {
  text: string;
  numeric: number | null;
  kind: ValueKind;
  /** Characters consumed from the input. */
  length: number;
}

const QUALITATIVE_PHRASES = [
  "weakly positive", "weak positive", "strongly positive", "non reactive", "non-reactive",
  "nonreactive", "not detected", "not seen", "not found", "none seen", "nil seen",
  "negative", "positive", "reactive", "detected", "present", "absent", "nil", "traces",
  "trace", "normal", "abnormal", "few", "occasional", "plenty", "many", "moderate",
  "mild", "heavy", "scanty", "numerous", "borderline", "equivocal", "indeterminate",
  "pale yellow", "light yellow", "dark yellow", "straw coloured", "straw colored",
  "straw", "yellow", "amber", "colourless", "colorless", "reddish", "red", "brown",
  "greenish", "milky", "slightly turbid", "slightly hazy", "clear", "turbid", "hazy",
  "cloudy", "acidic", "alkaline", "neutral", "acid", "semi formed", "semi-formed",
  "formed", "soft", "loose", "watery", "hard", "none",
].sort((a, b) => b.length - a.length);

const QUALITATIVE_RE = new RegExp(
  `^(?:${QUALITATIVE_PHRASES.map((p) => p.replace(/[-\s]/g, "[\\s-]*")).join("|")})(?![\\p{L}])`,
  "iu",
);
const PLUS_RE = /^(?:\+{1,4}|[1-4]\s*\+)(?![\p{L}\p{N}])/u;
const VE_RE = /^\(?\s*([+-])\s*ve\s*\)?(?![\p{L}])/iu;
const TITRE_RE = /^1\s*:\s*(\d{1,5})(?!\d)/;
const COMPARATOR_RE = /^(<=|>=|<|>)\s*=?\s*([\dOoIl][\dOoIl,]*(?:\.\d+)?)/;
const RANGE_VALUE_RE = /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)(?![\d.])/;
const NUMBER_RE = /^-?[\dOoIl|]*\d[\dOoIl|]*(?:,\d{2,3})*(?:[.,]\d+)?/;
const BLOOD_GROUP_RE =
  /^(AB|A|B|O)\s*(?:\(?\s*(?:rh\s*)?(\+\s*ve|-\s*ve|\+|-|positive|negative|pos|neg)\s*\)?)?(?![\p{L}\p{N}])/iu;

export interface ValueOptions {
  /** Accept "2-4" style results (urine and stool microscopy). */
  allowRange?: boolean;
  bloodGroup?: boolean;
}

/** Reads a result value at the start of `s`. */
export function parseValueAt(s: string, opts: ValueOptions = {}): ParsedValue | null {
  if (opts.bloodGroup) {
    const m = BLOOD_GROUP_RE.exec(s);
    if (m) {
      const sign = m[2] ? (/^[+p]/i.test(m[2].replace(/\s/g, "")) ? "Positive" : "Negative") : "";
      return { text: collapseSpaces(`${m[1].toUpperCase()} ${sign}`), numeric: null, kind: "text", length: m[0].length };
    }
  }

  let m = TITRE_RE.exec(s);
  if (m) return { text: `1:${m[1]}`, numeric: Number(m[1]), kind: "titre", length: m[0].length };

  m = COMPARATOR_RE.exec(s);
  if (m) {
    const n = parseNumber(m[2]);
    if (n !== null) {
      return { text: `${m[1]}${fixDigits(m[2])}`, numeric: n, kind: "comparator", length: m[0].length };
    }
  }

  if (opts.allowRange) {
    m = RANGE_VALUE_RE.exec(s);
    if (m) {
      return { text: `${m[1]}-${m[2]}`, numeric: Number(m[2]), kind: "range", length: m[0].length };
    }
  }

  m = NUMBER_RE.exec(s);
  if (m) {
    const n = parseNumber(m[0]);
    if (n !== null) {
      const text = fixDigits(m[0]);
      return { text, numeric: n, kind: "number", length: m[0].length };
    }
  }

  m = VE_RE.exec(s);
  if (m) return { text: m[1] === "+" ? "Positive" : "Negative", numeric: null, kind: "text", length: m[0].length };

  m = PLUS_RE.exec(s);
  if (m) return { text: m[0].replace(/\s/g, ""), numeric: null, kind: "text", length: m[0].length };

  m = QUALITATIVE_RE.exec(s);
  if (m) {
    const text = collapseSpaces(m[0].replace(/-/g, " "));
    return { text: text.charAt(0).toUpperCase() + text.slice(1).toLowerCase(), numeric: null, kind: "text", length: m[0].length };
  }

  return null;
}

export function isQualitativeWordAt(s: string): boolean {
  return QUALITATIVE_RE.test(s) || PLUS_RE.test(s) || VE_RE.test(s);
}

/** Classifies a text result as negative-like, positive-like, or neither. */
export function polarity(valueText: string): "neg" | "pos" | null {
  const v = valueText.trim().toLowerCase();
  if (!v) return null;
  if (/^(negative|non[\s-]?reactive|nonreactive|not detected|not seen|not found|none|none seen|nil|nil seen|absent|-ve|normal)$/.test(v)) {
    return "neg";
  }
  if (/^(positive|weakly positive|weak positive|strongly positive|reactive|detected|present|trace|traces|\+{1,4}|[1-4]\+|\+ve|few|plenty|many|numerous|moderate|heavy|mild|scanty|occasional|abnormal)$/.test(v)) {
    return "pos";
  }
  return null;
}

// ── Flags printed next to the result ───────────────────────

const FLAG_RE = /^\s*(?:\(\s*|\[\s*)?(HIGH|LOW|High|Low|H|L|\*+|↑|↓)(?:\s*\)|\s*\])?(?![\p{L}\p{N}])/u;

export function parseFlagAt(s: string): { flag: "High" | "Low" | "Abnormal"; length: number } | null {
  const m = FLAG_RE.exec(s);
  if (!m) return null;
  const f = m[1];
  if (/^(H|HIGH|High|↑)$/.test(f)) return { flag: "High", length: m[0].length };
  if (/^(L|LOW|Low|↓)$/.test(f)) return { flag: "Low", length: m[0].length };
  return { flag: "Abnormal", length: m[0].length };
}

// ── Reference ranges ───────────────────────────────────────

export type Reference =
  | { kind: "range"; low: number; high: number }
  | { kind: "upper"; high: number; inclusive: boolean }
  | { kind: "lower"; low: number; inclusive: boolean }
  | { kind: "qualitative"; expected: "neg" | "pos" }
  | { kind: "sex"; male: Reference | null; female: Reference | null };

const NUM = String.raw`(\d[\d,]*(?:\.\d+)?)`;
const RANGE_RE = new RegExp(String.raw`(?:1\s*:\s*)?${NUM}\s*(?:-|–|to|~)\s*(?:1\s*:\s*)?${NUM}`, "i");
const UPPER_RE = new RegExp(String.raw`(<=|<|up\s*to|upto|less\s+than|below|till|not\s+more\s+than)\s*(?:1\s*:\s*)?${NUM}`, "i");
const LOWER_RE = new RegExp(String.raw`(>=|>|more\s+than|above|greater\s+than|over|at\s+least)\s*(?:1\s*:\s*)?${NUM}`, "i");
const QUAL_REF_RE = /\b(negative|non[\s-]?reactive|nil|absent|not detected|normal|positive|reactive)\b/i;

interface Located<T> {
  value: T;
  index: number;
}

function earliest(s: string): Located<Reference> | null {
  const found: Located<Reference>[] = [];
  const r = RANGE_RE.exec(s);
  if (r) {
    const low = parseNumber(r[1]);
    const high = parseNumber(r[2]);
    if (low !== null && high !== null && high >= low) found.push({ value: { kind: "range", low, high }, index: r.index });
  }
  const u = UPPER_RE.exec(s);
  if (u) {
    const high = parseNumber(u[2]);
    if (high !== null) {
      found.push({ value: { kind: "upper", high, inclusive: !/^<$/.test(u[1].trim()) }, index: u.index });
    }
  }
  const l = LOWER_RE.exec(s);
  if (l) {
    const low = parseNumber(l[2]);
    if (low !== null) {
      found.push({ value: { kind: "lower", low, inclusive: !/^>$/.test(l[1].trim()) }, index: l.index });
    }
  }
  if (found.length === 0) {
    const q = QUAL_REF_RE.exec(s);
    if (q) {
      const expected = /^(positive|reactive)$/i.test(q[1]) ? "pos" : "neg";
      return { value: { kind: "qualitative", expected }, index: q.index };
    }
    return null;
  }
  found.sort((a, b) => a.index - b.index);
  return found[0];
}

const RANGE_PAIR_RE = /(\d[\d,]*(?:\.\d+)?)(\s*(?:-|–|to|~)\s*)(\d[\d,]*(?:\.\d+)?)/i;

function decimals(t: string): number {
  return /\.(\d+)$/.exec(t)?.[1].length ?? 0;
}

function insertPoint(t: string, places: number): string {
  return `${t.slice(0, -places)}.${t.slice(-places)}`;
}

/**
 * OCR often loses the decimal point in a printed range: "0.7-13" for "0.7-1.3", "39-6.1" for "3.9-6.1".
 * Repairs the first range only when one bound keeps its decimals and the other clearly lost them;
 * real ranges such as "4.0-11", "0-100" or South Asian "02 - 10" are left alone.
 * Returns null when nothing changed.
 */
export function repairRangeDecimals(s: string): string | null {
  const m = RANGE_PAIR_RE.exec(s);
  if (!m) return null;
  let low = m[1];
  let high = m[3];

  const dl = decimals(low);
  const lowN = Number(low);
  if (dl > 0 && lowN > 0 && /^\d+$/.test(high) && high.length > dl) {
    const fixed = insertPoint(high, dl);
    const fixedN = Number(fixed);
    if (Number(high) / lowN > 10 && fixedN > lowN && fixedN / lowN < 10) high = fixed;
  }

  const dh = decimals(high);
  const highN = Number(high);
  if (dh > 0 && /^\d+$/.test(low) && low.length > dh && Number(low) > highN) {
    const fixed = insertPoint(low, dh);
    const fixedN = Number(fixed);
    if (fixedN > 0 && fixedN < highN && highN / fixedN < 10) low = fixed;
  }

  if (low === m[1] && high === m[3]) return null;
  return s.slice(0, m.index) + low + m[2] + high + s.slice(m.index + m[0].length);
}

// "M: 13-17", "Male 13-17", "Men - 0-15"; never the "m" of "mg" or the "f" of "fL".
const MALE_RE = /\b(?:males?|men|m)\b\s*(?:[:\-=]\s*|(?=\d))/i;
const FEMALE_RE = /\b(?:females?|women|f)\b\s*(?:[:\-=]\s*|(?=\d))/i;

/** Reads a reference range from the text after the value and unit. */
export function parseReference(s: string): Reference | null {
  const text = s.trim();
  if (!text) return null;
  const fm = FEMALE_RE.exec(text);
  const mm = MALE_RE.exec(text);
  if (fm && mm && fm.index !== mm.index) {
    const maleText = mm.index < fm.index ? text.slice(mm.index + mm[0].length, fm.index) : text.slice(mm.index + mm[0].length);
    const femaleText = fm.index < mm.index ? text.slice(fm.index + fm[0].length, mm.index) : text.slice(fm.index + fm[0].length);
    const male = earliest(maleText)?.value ?? null;
    const female = earliest(femaleText)?.value ?? null;
    if (male || female) return { kind: "sex", male, female };
  }
  return earliest(text)?.value ?? null;
}

/** Cleans the reference text for display. */
export function tidyReference(s: string): string | null {
  const t = collapseSpaces(s.replace(/^[\s:=|\-]+/, "").replace(/^[([]\s*(.*?)\s*[)\]]$/, "$1"));
  if (!t || !/[\p{L}\p{N}]/u.test(t)) return null;
  return t.length > 160 ? `${t.slice(0, 157)}…` : t;
}

// ── Status ─────────────────────────────────────────────────

const EPS = 1e-9;

function numericStatus(value: number, ref: Reference): TestStatus | null {
  switch (ref.kind) {
    case "range":
      if (value < ref.low - EPS) return "Low";
      if (value > ref.high + EPS) return "High";
      return "Normal";
    case "upper":
      if (ref.inclusive ? value > ref.high + EPS : value >= ref.high - EPS) return "High";
      return "Normal";
    case "lower":
      if (ref.inclusive ? value < ref.low - EPS : value <= ref.low + EPS) return "Low";
      return "Normal";
    default:
      return null;
  }
}

export interface StatusInput {
  valueText: string;
  numeric: number | null;
  kind: ValueKind;
  reference: Reference | null;
  sex: Sex | null;
  flag: "High" | "Low" | "Abnormal" | null;
  /** The test is a screening test whose normal result is negative/nil. */
  expectNegative?: boolean;
}

export function computeStatus(input: StatusInput): TestStatus {
  const { numeric, reference, sex, flag } = input;
  let ref = reference;

  if (ref?.kind === "sex") {
    const chosen = sex === "male" ? ref.male : sex === "female" ? ref.female : null;
    if (chosen) {
      ref = chosen;
    } else if (numeric !== null && ref.male && ref.female) {
      const a = numericStatus(numeric, ref.male);
      const b = numericStatus(numeric, ref.female);
      if (a && a === b) return a;
      ref = null;
    } else {
      ref = ref.male ?? ref.female;
    }
  }

  if (numeric !== null && ref && ref.kind !== "qualitative" && ref.kind !== "sex") {
    if (input.kind === "comparator") {
      // "<0.5" against "< 1.0" is normal; ">200" against "< 150" is high.
      const below = input.valueText.startsWith("<");
      const s = numericStatus(numeric, ref);
      if (below && s === "High") return flag === "High" ? "High" : "Normal";
      if (!below && s === "Low") return flag === "Low" ? "Low" : "Normal";
      return s ?? "Unknown";
    }
    return numericStatus(numeric, ref) ?? "Unknown";
  }

  const pol = polarity(input.valueText);
  if (pol && numeric === null) {
    if (ref?.kind === "qualitative") return pol === ref.expected ? "Normal" : "Abnormal";
    if (input.expectNegative) return pol === "neg" ? "Normal" : "Abnormal";
  }

  if (flag) return flag;
  return "Unknown";
}
