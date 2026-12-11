import { TEST_BY_NAME, TEST_DEFINITIONS, TYPICAL_RANGE, type TestDefinition } from "./dictionary";
import { findHospital, findPatientName, findSex, pickReportDateTime } from "./header";
import { aliasTokens, collapseSpaces, normalizeLine, smartTitleCase, tokenMatch, tokenize } from "./text";
import type { Category, Confidence, ExtractedTest, ParsedReport, Sex } from "./types";
import { findUnit, matchUnitAt } from "./units";
import {
  computeStatus,
  isQualitativeWordAt,
  parseFlagAt,
  parseReference,
  parseValueAt,
  polarity,
  repairRangeDecimals,
  tidyReference,
  type ParsedValue,
  type Reference,
} from "./values";

// ── Test-name matching ─────────────────────────────────────

interface CompiledAlias {
  def: TestDefinition;
  tokens: string[];
  context: boolean;
  chars: number;
}

const COMPILED: CompiledAlias[] = TEST_DEFINITIONS.flatMap((def) => [
  ...def.aliases.map((a) => ({ def, tokens: aliasTokens(a), context: false })),
  ...(def.contextAliases ?? []).map((a) => ({ def, tokens: aliasTokens(a), context: true })),
])
  .filter((a) => a.tokens.length > 0)
  .map((a) => ({ ...a, chars: a.tokens.join("").length }));

export interface NameMatch {
  def: TestDefinition;
  /** Index in the input just after the matched name. */
  end: number;
  fuzzy: boolean;
}

/** Finds the dictionary test whose name starts `text` (longest, most exact match wins). */
export function matchTestName(text: string, section: Category | null): NameMatch | null {
  const tokens = tokenize(text);
  if (tokens.length === 0) return null;
  let best: { match: NameMatch; score: number } | null = null;

  for (const alias of COMPILED) {
    if (alias.context && alias.def.category !== section) continue;
    if (alias.tokens.length > tokens.length) continue;
    let fuzzy = 0;
    let ok = true;
    for (let k = 0; k < alias.tokens.length; k++) {
      const r = tokenMatch(tokens[k].text, alias.tokens[k]);
      if (r < 0) {
        ok = false;
        break;
      }
      fuzzy += r;
    }
    if (!ok) continue;
    const score = alias.chars * 10 - fuzzy * 15 + (alias.context ? 5 : 0);
    if (!best || score > best.score) {
      best = {
        match: { def: alias.def, end: closeBracket(text, tokens[alias.tokens.length - 1].end), fuzzy: fuzzy > 0 },
        score,
      };
    }
  }
  return best?.match ?? null;
}

/** When a matched alias ends inside "(…" or "[…", moves the end past the closing bracket. */
function closeBracket(text: string, end: number): number {
  const head = text.slice(0, end);
  const open = (head.match(/[([]/g) ?? []).length;
  const close = (head.match(/[)\]]/g) ?? []).length;
  if (open <= close) return end;
  const m = /^\s*[)\]]/.exec(text.slice(end));
  return m ? end + m[0].length : end;
}

// ── Section headings ───────────────────────────────────────

const SECTIONS: [RegExp, Category | null][] = [
  [/\b(physical|chemical|microscopic)\s+examination\b/i, null], // urine/stool sub-headings: keep section
  [/\b(urine|urinalysis|urinary)\b/i, "Urinalysis"],
  [/\b(stool|f(a)?ecal|f(a)?eces|motion)\b/i, "Stool"],
  [/\b(h(a)?ematology|complete blood count|cbc|blood count|h(a)?emogram|blood picture|differential (leu[ck]ocyte )?count|dc)\b/i, "Hematology"],
  [/\b(coagulation|clotting)\b/i, "Coagulation"],
  [/\b(renal function|kidney function|rft|kft|renal profile)\b/i, "Kidney Function"],
  [/\belectrolytes?\b/i, "Electrolytes"],
  [/\b(liver function|lft|hepatic|liver profile)\b/i, "Liver Function"],
  [/\blipid/i, "Lipid Profile"],
  [/\b(thyroid|tft)\b/i, "Thyroid"],
  [/\bcardiac\b/i, "Cardiac"],
  [/\b(serology|virology|infectious|widal)\b/i, "Serology"],
  [/\bimmunology\b/i, "Immunology"],
  [/\b(hormones?|endocrin\w*)\b/i, "Hormones"],
  [/\btumou?r\s+markers?\b/i, "Tumor Markers"],
  [/\b(vitamins?|minerals|iron (profile|studies))\b/i, "Vitamins & Minerals"],
  [/\bpancrea/i, "Pancreatic"],
  [/\b(diabet\w*|glucose tolerance|ogtt|blood sugar|blood glucose)\b/i, "Diabetes"],
  [/\b(biochemistry|clinical chemistry|chemistry)\b/i, "Biochemistry"],
];

function sectionOf(line: string): Category | null | undefined {
  const words = line.trim().split(/\s+/);
  if (words.length > 8 || /\d/.test(line.replace(/\b(t3|t4|19-9|125)\b/gi, ""))) return undefined;
  for (const [re, cat] of SECTIONS) if (re.test(line)) return cat;
  return undefined;
}

const TABLE_HEADER_RE =
  /\b(test|investigation|parameter|examination|analyte)s?(\s+name)?\b.*\b(result|value|observed)s?\b|\b(result|value)s?\b.*\b(unit|reference|normal|range|interval)s?\b/i;

// ── Line parsing ───────────────────────────────────────────

interface Context {
  section: Category | null;
  sex: Sex | null;
}

interface ParsedRemainder {
  value: ParsedValue;
  flag: "High" | "Low" | "Abnormal" | null;
  unit: string | null;
  reference: Reference | null;
  referenceText: string | null;
  /** A lost decimal point in the range was put back: the user should check it. */
  repaired: boolean;
}

const LEADING_JUNK = /^[\s:=|\-–.,;)\]]+/;

function stripBullet(s: string): string {
  return s.replace(/^\s*(?:\d{1,3}\s*[.)]\s+|\d{1,3}\s{3,}|[•·*▪►-]\s+|[a-h][.)]\s+)/i, "");
}

function parseRemainder(rest: string, def: TestDefinition | null, ctx: Context): ParsedRemainder | null {
  let s = rest.replace(LEADING_JUNK, "");

  // Method notes such as "(Photometry)" or "[ICT]" before the result.
  for (let k = 0; k < 3; k++) {
    const pm = /^[([][^)\]\d]{1,40}[)\]]\s*/.exec(s);
    if (!pm || !/[a-z]/i.test(pm[0])) break;
    s = s.slice(pm[0].length).replace(LEADING_JUNK, "");
  }

  const category = def?.category ?? ctx.section;
  const opts = {
    allowRange: category === "Urinalysis" || category === "Stool",
    bloodGroup: def?.name === "Blood Group",
  };

  let value = parseValueAt(s, opts);
  for (let skipped = 0; !value && skipped < 3; skipped++) {
    const w = /^[A-Za-z][A-Za-z.'-]*\s*[:=]?\s*/.exec(s);
    if (!w) break;
    s = s.slice(w[0].length);
    value = parseValueAt(s, opts);
  }
  if (!value) return null;

  let after = s.slice(value.length);
  // "13.0 - 17.0" right after the name is the reference range, not a result.
  if (value.kind === "number" && /^\s*(?:-|–|to)\s*\d/i.test(after)) return null;

  let flag: ParsedRemainder["flag"] = null;
  const f1 = parseFlagAt(after);
  if (f1) {
    flag = f1.flag;
    after = after.slice(f1.length);
  }

  let unit: string | null = null;
  const trimmed = after.replace(/^\s+/, "");
  const u = matchUnitAt(trimmed);
  if (u) {
    unit = u.unit;
    after = trimmed.slice(u.length);
  }

  if (!flag) {
    const f2 = parseFlagAt(after);
    if (f2) {
      flag = f2.flag;
      after = after.slice(f2.length);
    }
  }

  const repairedAfter = repairRangeDecimals(after);
  if (repairedAfter) after = repairedAfter;
  const reference = parseReference(after);
  if (!unit && reference) {
    const fu = findUnit(after);
    if (fu) unit = fu.unit;
  }

  return {
    value,
    flag,
    unit,
    reference,
    referenceText: reference ? tidyReference(after) : null,
    repaired: repairedAfter !== null && reference !== null,
  };
}

const GENERIC_BLOCK =
  /^(age|years?|yrs?|sex|gender|dob|date|time|ref|refd|referred|page|mobile|phone|tel|cell|contact|id|no|sl|serial|bill|invoice|sample|specimen|collected|collection|received|reported|reporting|printed|print|patient|name|cabin|bed|ward|room|reg|registration|lab|hospital|doctor|dr|prof|consultant|mrn|uhid|visit|amount|paid|due|discount|vat|tk|taka|male|female|men|women|children|child|adults?|newborn|infants?|desirable|borderline|high|low|optimal|near|very|normal|deficiency|deficient|insufficiency|insufficient|sufficiency|sufficient|toxicity|toxic|pregnancy|pregnant|trimester|follicular|luteal|ovulation|mid|post|pre|prediabetes|prediabetic|diabetic|diabetes|non|risk|interpretation|note|comment|comments|method|range|reference|result|unit|value|test|investigation|signature|checked|verified|technologist|pathologist|level|levels|ideal|average|moderate|severe|mild|target|goal|bmi|weight|height|pulse|bp|temperature|address|road|house|floor|website|email|hotline|branch)\b/i;

function parseGeneric(text: string, ctx: Context): ExtractedTest | null {
  // Name = first column, or everything before the first number that follows a space.
  let name: string;
  let rest: string;
  const gap = /\s{3,}/.exec(text);
  const firstNumber = /(?:^|[\s:=])([<>]=?\s*)?\d/.exec(text);
  if (gap && (!firstNumber || gap.index <= firstNumber.index)) {
    name = text.slice(0, gap.index);
    rest = text.slice(gap.index);
  } else if (firstNumber && firstNumber.index > 0) {
    name = text.slice(0, firstNumber.index + 1);
    rest = text.slice(firstNumber.index + 1);
  } else {
    return null;
  }

  name = collapseSpaces(name.replace(/[:=\-.,;|\s]+$/, ""));
  const letters = name.replace(/[^A-Za-z]/g, "").length;
  if (letters < 3 || name.length > 45 || name.split(" ").length > 6) return null;
  if (!/^[A-Za-z]/.test(name) || GENERIC_BLOCK.test(name)) return null;
  if (/\d{4,}/.test(name)) return null;

  const parsed = parseRemainder(rest, null, ctx);
  if (!parsed || parsed.value.numeric === null) return null;
  if (!parsed.unit && !parsed.reference) return null;
  if (!parsed.unit && /^(19|20)\d\d$/.test(parsed.value.text)) return null;

  const category: Category = ctx.section ?? "Other";
  return finishTest(null, smartTitleCase(name), name, category, parsed, ctx, "low");
}

function offBy(x: number, typical: number, factor: number): boolean {
  return typical > 0 && (x > typical * factor || x < typical / factor);
}

/** Bounds of a reference, ignoring the sex split. */
function referenceBounds(ref: Reference | null): { low?: number; high?: number }[] {
  if (!ref) return [];
  switch (ref.kind) {
    case "range":
      return [{ low: ref.low, high: ref.high }];
    case "upper":
      return [{ high: ref.high }];
    case "lower":
      return [{ low: ref.low }];
    case "sex":
      return [...referenceBounds(ref.male), ...referenceBounds(ref.female)];
    default:
      return [];
  }
}

/**
 * True when the printed range (or the value) is about ten times off what this test usually has
 * in this unit: almost always a decimal point the OCR lost ("07-13" for "0.7-1.3").
 */
function looksOffScale(def: TestDefinition | null, parsed: ParsedRemainder): boolean {
  const typical = def ? TYPICAL_RANGE[def.name] : undefined;
  if (!def || !typical || !parsed.unit || parsed.unit !== def.unit) return false;
  const [tLow, tHigh] = typical;
  for (const b of referenceBounds(parsed.reference)) {
    if (b.high !== undefined && b.high > 0 && offBy(b.high, tHigh, 5)) return true;
    if (b.low !== undefined && b.low > 0 && offBy(b.low, tLow, 5)) return true;
  }
  const v = parsed.value.numeric;
  if (v !== null && v > 0 && parsed.value.kind === "number") {
    if (tHigh > 0 && v > tHigh * 20) return true;
    if (tLow > 0 && v < tLow / 20) return true;
  }
  return false;
}

function finishTest(
  def: TestDefinition | null,
  testName: string,
  rawName: string,
  category: Category,
  parsed: ParsedRemainder,
  ctx: Context,
  confidence: Confidence,
): ExtractedTest {
  if (confidence === "high" && looksOffScale(def, parsed)) confidence = "medium";
  // Screening tests, and any word result ("Nil", "Absent") in urine or stool, are normal when negative.
  const screening = category === "Serology" || category === "Urinalysis" || category === "Stool";
  const expectNegative =
    screening && (!!def?.qualitative || (category !== "Serology" && parsed.value.numeric === null));
  const status = computeStatus({
    valueText: parsed.value.text,
    numeric: parsed.value.numeric,
    kind: parsed.value.kind,
    reference: parsed.reference,
    sex: ctx.sex,
    flag: parsed.flag,
    expectNegative,
  });
  return {
    test_type: category,
    test_name: testName,
    raw_name: collapseSpaces(rawName),
    result_value: parsed.value.text,
    numeric_value: parsed.value.numeric,
    unit: parsed.unit,
    reference_value: parsed.referenceText,
    status,
    confidence,
  };
}

function parseCandidate(text: string, ctx: Context): ExtractedTest | null {
  const t = stripBullet(text);
  const nm = matchTestName(t, ctx.section);
  if (!nm) return parseGeneric(t, ctx);

  const parsed = parseRemainder(t.slice(nm.end), nm.def, ctx);
  if (!parsed) return null;

  let def = nm.def;
  if (def.urineVariant) {
    const textResult = parsed.value.numeric === null && polarity(parsed.value.text) !== null;
    if (ctx.section === "Urinalysis" || textResult) def = TEST_BY_NAME.get(def.urineVariant) ?? def;
  }

  const complete = parsed.unit !== null || parsed.reference !== null || !!def.qualitative;
  const confidence: Confidence = !nm.fuzzy && complete && !parsed.repaired ? "high" : "medium";
  return finishTest(def, def.name, t.slice(0, nm.end), def.category, parsed, ctx, confidence);
}

function hasValue(segments: string[]): boolean {
  return segments.slice(1).some((seg) => /\d/.test(seg) || isQualitativeWordAt(seg));
}

/** Splits a line into one or more test candidates (two-column layouts put two tests on a line). */
function parseLine(line: string, ctx: Context): ExtractedTest[] {
  const segments = line.split(/\s{3,}|\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
  if (segments.length === 0) return [];
  const groups: string[][] = [];
  for (const seg of segments) {
    const current = groups[groups.length - 1];
    const startsTest =
      current !== undefined &&
      hasValue(current) &&
      !/^[<>]?=?\s*\d/.test(seg) &&
      matchTestName(stripBullet(seg), ctx.section) !== null;
    if (!current || startsTest) groups.push([seg]);
    else current.push(seg);
  }
  const tests: ExtractedTest[] = [];
  for (const g of groups) {
    const test = parseCandidate(g.join("   "), ctx);
    if (test) tests.push(test);
  }
  return tests;
}

// ── Whole report ───────────────────────────────────────────

export interface ParseOptions {
  today?: Date;
  dayFirst?: boolean;
}

export function parseReport(rawLines: string[], options: ParseOptions = {}): ParsedReport {
  const lines = rawLines.map(normalizeLine);
  const ctx: Context = { section: null, sex: findSex(lines) };
  const tests: ExtractedTest[] = [];
  let firstTestLine = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (TABLE_HEADER_RE.test(line) && !/\d/.test(line)) continue;

    let found = parseLine(line, ctx);

    // A test name alone on its line, with the result on the next line.
    if (found.length === 0 && i + 1 < lines.length) {
      const nm = matchTestName(stripBullet(line), ctx.section);
      const next = lines[i + 1].trim();
      if (nm && stripBullet(line).slice(nm.end).trim().length <= 3 && (/^[<>]?=?\s*\d/.test(next) || isQualitativeWordAt(next))) {
        found = parseLine(`${line}   ${next}`, ctx);
        if (found.length > 0) i++;
      }
    }

    if (found.length > 0) {
      if (firstTestLine < 0) firstTestLine = i;
      tests.push(...found);
      continue;
    }

    const section = sectionOf(line);
    if (section !== undefined && section !== null) ctx.section = section;
  }

  // Drop exact duplicates (the same row read twice from overlapping pages).
  const seen = new Set<string>();
  const unique = tests.filter((t) => {
    const key = `${t.test_name}|${t.result_value}|${t.unit ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const headerLines = firstTestLine > 0 ? lines.slice(0, Math.max(firstTestLine, 6)) : lines.slice(0, 14);
  const { date, time } = pickReportDateTime(lines, {
    today: options.today ?? new Date(),
    dayFirst: options.dayFirst ?? true,
  });

  const warnings: string[] = [];
  if (unique.length === 0) warnings.push("No test results could be read. Add them by hand or try a clearer scan.");
  if (!date) warnings.push("No report date was found.");
  const hospital = findHospital(headerLines);
  if (!hospital) warnings.push("No hospital or lab name was found.");

  return {
    hospital_name: hospital,
    report_date: date,
    report_time: time,
    patient_name: findPatientName(lines),
    patient_sex: ctx.sex,
    tests: unique,
    warnings,
  };
}
