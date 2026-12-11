/** Low-level text helpers shared by the parser. Pure functions, no DOM. */

const UNICODE_FIXES: [RegExp, string][] = [
  [/[‐-―−﹘﹣－]/g, "-"], // dashes and minus signs
  [/[‘’‚‛′]/g, "'"],
  [/[“”„″]/g, '"'],
  [/ | | /g, " "], // non-breaking spaces
  [/μ/g, "µ"], // Greek mu → micro sign
  [/≤/g, "<="],
  [/≥/g, ">="],
  [/：/g, ":"],
  [/…/g, "..."],
];

/** Normalises punctuation and odd unicode so regexes can be simple. Keeps column gaps. */
export function normalizeLine(line: string): string {
  let s = line;
  for (const [re, rep] of UNICODE_FIXES) s = s.replace(re, rep);
  s = s.replace(/\t/g, "   ");
  return s.replace(/[ ]+$/g, "").replace(/^[ ]+/g, "");
}

export interface Token {
  text: string; // lower-cased, comparison form
  start: number;
  end: number;
}

const TOKEN_RE = /[\p{L}\p{N}%+µ]+/gu;

/** Splits a string into comparison tokens, remembering their positions in the original. */
export function tokenize(s: string): Token[] {
  const tokens: Token[] = [];
  for (const m of s.matchAll(TOKEN_RE)) {
    tokens.push({ text: comparable(m[0]), start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  return tokens;
}

/** Lower-case and fold British spellings so "Haemoglobin" equals "hemoglobin". */
export function comparable(word: string): string {
  return word
    .toLowerCase()
    .replace(/ae/g, "e")
    .replace(/oe/g, "e")
    .replace(/μ/g, "µ");
}

export function aliasTokens(alias: string): string[] {
  return tokenize(normalizeLine(alias)).map((t) => t.text);
}

/** Levenshtein distance with an early exit once `max` is exceeded. */
export function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Compares a token read from a report with a dictionary token.
 * Returns 0 for an exact match, 1 for a near match (OCR slip), or -1 for no match.
 */
export function tokenMatch(read: string, expected: string): 0 | 1 | -1 {
  if (read === expected) return 0;
  // Never fuzzy-match numbers or short words: "t3" must not match "t4".
  if (expected.length < 5 || /\d/.test(expected)) return -1;
  // OCR often reads l as 1, o as 0 and s as 5 inside words: "haemog1obin".
  const word = /\d/.test(read) ? read.replace(/1/g, "l").replace(/0/g, "o").replace(/5/g, "s") : read;
  if (/\d/.test(word)) return -1;
  const allowed = expected.length >= 10 ? 2 : 1;
  return editDistance(word, expected, allowed) <= allowed ? 1 : -1;
}

/** "SERUM CREATININE" → "Serum Creatinine"; leaves mixed-case text alone. */
export function smartTitleCase(s: string): string {
  const letters = s.replace(/[^A-Za-z]/g, "");
  if (!letters || letters !== letters.toUpperCase()) return s.trim();
  const small = new Set(["of", "and", "the", "for", "in", "on", "at", "by", "to"]);
  return s
    .toLowerCase()
    .split(/(\s+)/)
    .map((w, i) => {
      if (/^\s+$/.test(w)) return w;
      if (i > 0 && small.has(w)) return w;
      // keep short all-consonant words like "ltd", "dr" readable
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join("")
    .trim();
}

export function collapseSpaces(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** Fixes OCR letter/digit confusions inside a token that is clearly meant to be a number. */
export function fixDigits(token: string): string {
  if (!/\d/.test(token)) return token;
  if (!/^[\dOoIl|.,]+$/.test(token)) return token;
  return token.replace(/[Oo]/g, "0").replace(/[Il|]/g, "1");
}

/** Parses "7,500", "1,50,000", "13,5", "0.5" into a number. */
export function parseNumber(raw: string): number | null {
  let s = fixDigits(raw.trim()).replace(/\s/g, "");
  if (!/^-?[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const commas = (s.match(/,/g) ?? []).length;
  if (commas === 1 && !s.includes(".") && /,\d{1,2}$/.test(s)) {
    s = s.replace(",", "."); // decimal comma
  } else {
    s = s.replace(/,/g, ""); // thousands / lakh separators
  }
  if ((s.match(/\./g) ?? []).length > 1) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
