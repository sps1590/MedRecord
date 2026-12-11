/**
 * Known units and the spellings labs use for them. Matching is case-insensitive,
 * tolerant of spaces around "/", and returns the standard spelling so that the
 * same test from different hospitals groups and charts together.
 */
const UNIT_VARIANTS: Record<string, string[]> = {
  "g/dL": ["g/dl", "gm/dl", "gms/dl", "gram/dl", "grams/dl", "gm%", "g%", "gm /dl"],
  "mg/dL": ["mg/dl", "mg%", "mgs/dl", "mg /dl"],
  "µg/dL": ["µg/dl", "ug/dl", "mcg/dl", "μg/dl", "microgram/dl"],
  "ng/dL": ["ng/dl"],
  "ng/mL": ["ng/ml", "ng /ml"],
  "pg/mL": ["pg/ml"],
  "µg/mL FEU": ["µg/ml feu", "ug/ml feu", "mcg/ml feu"],
  "mg/L FEU": ["mg/l feu"],
  "ng/mL FEU": ["ng/ml feu"],
  "µg/mL": ["µg/ml", "ug/ml", "mcg/ml", "μg/ml"],
  "µg/L": ["µg/l", "ug/l", "mcg/l"],
  "mg/L": ["mg/l", "mg/lit", "mg/ltr"],
  "g/L": ["g/l", "gm/l"],
  "mmol/L": ["mmol/l", "mmol/lit", "mmol/ltr", "mmol/litre", "mmol/liter", "m mol/l"],
  "µmol/L": ["µmol/l", "umol/l", "μmol/l", "micromol/l", "micromole/l"],
  "nmol/L": ["nmol/l"],
  "pmol/L": ["pmol/l"],
  "mEq/L": ["meq/l", "meq/lit", "meq/ltr"],
  "IU/L": ["iu/l", "iu/lit"],
  "U/L": ["u/l", "units/l", "unit/l", "u/lit"],
  "IU/mL": ["iu/ml"],
  "U/mL": ["u/ml", "units/ml"],
  "mIU/mL": ["miu/ml", "mlu/ml"],
  "mIU/L": ["miu/l"],
  "µIU/mL": ["µiu/ml", "uiu/ml", "μiu/ml", "micro iu/ml", "microiu/ml", "µu/ml", "uu/ml", "μu/ml", "mciu/ml", "µlu/ml", "ulu/ml"],
  "kU/L": ["ku/l"],
  "mU/L": ["mu/l"],
  "mL/min/1.73m²": ["ml/min/1.73m²", "ml/min/1.73 m²", "ml/min/1.73m2", "ml/min/1.73 m2", "ml/min/1.73m^2", "ml/min/1.73 sq.m", "ml/min/1.73sqm"],
  "mL/min": ["ml/min"],
  "mg/g": ["mg/g", "mg/gm"],
  "mg/mmol": ["mg/mmol"],
  "mOsm/kg": ["mosm/kg"],
  "×10³/µL": ["x10^3/µl", "x10^3/ul", "x 10^3/ul", "x 10^3/µl", "x10³/µl", "x10³/ul", "×10³/µl", "×10^3/µl", "10^3/ul", "10^3/µl", "10³/µl", "10³/ul", "thou/ul", "thou/µl", "k/ul", "k/µl", "x10e3/ul", "10*3/ul", "x10*3/ul"],
  "×10⁶/µL": ["x10^6/µl", "x10^6/ul", "x 10^6/ul", "x10⁶/µl", "x10⁶/ul", "×10⁶/µl", "10^6/ul", "10^6/µl", "10⁶/µl", "10⁶/ul", "x10e6/ul", "10*6/ul", "x10*6/ul", "mil/ul", "mill/ul", "m/ul", "m/µl"],
  "×10⁹/L": ["x10^9/l", "x 10^9/l", "x10⁹/l", "×10⁹/l", "10^9/l", "10⁹/l", "x10*9/l", "10*9/l", "x10e9/l", "x109/l"],
  "×10¹²/L": ["x10^12/l", "x 10^12/l", "x10¹²/l", "×10¹²/l", "10^12/l", "10¹²/l", "x10*12/l", "10*12/l", "x10e12/l", "x1012/l"],
  "million/µL": ["million/cumm", "millions/cumm", "million/cu mm", "mill/cumm", "million/ul", "million/µl", "millions/ul", "million/mm3", "million/mm³", "mill/cu mm", "million / cmm", "million/cmm"],
  "lakh/µL": ["lakh/cumm", "lac/cumm", "lakhs/cumm", "lakh/cu mm", "lacs/cumm", "lakh/ul", "lakh/µl", "lakh/cmm"],
  "/µL": ["/cumm", "/cu mm", "/c.mm", "/cmm", "/mm3", "/mm³", "/µl", "/ul", "/μl", "/micro l", "cells/cumm", "cells/µl", "cells/ul", "cells/mm3", "per cumm", "/cu.mm"],
  "mm/1st hr": ["mm/1st hr", "mm/1st hour", "mm in 1st hr", "mm in 1st hour", "mm 1st hr", "mm/1hr", "mm/1 hr", "mm/hr", "mm/hour", "mm/h", "mm/ 1st hr", "mm at 1st hr", "mm/1sthr"],
  "/HPF": ["/hpf", "per hpf", "/h.p.f", "/h.p.f.", "cells/hpf", "/ hpf"],
  "/LPF": ["/lpf", "per lpf", "/l.p.f", "/l.p.f."],
  "%": ["%", "percent"],
  "fL": ["fl", "femtolitre", "femtoliter", "cu micron", "cu.micron", "µm3", "µm³"],
  "pg": ["pg", "picogram", "pgm"],
  sec: ["sec", "secs", "second", "seconds"],
  min: ["min", "mins", "minute", "minutes"],
  ratio: ["ratio"],
  "copies/mL": ["copies/ml"],
};

interface UnitPattern {
  unit: string;
  re: RegExp;
  length: number;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function variantToRegex(variant: string): RegExp {
  const body = escapeRegex(variant)
    .replace(/\\\//g, "\\s*\\/\\s*")
    .replace(/ /g, "\\s*");
  // A unit must not run into further letters or digits ("min" in "minimum").
  return new RegExp(`^(?:${body})(?![\\p{L}\\p{N}])`, "iu");
}

const PATTERNS: UnitPattern[] = Object.entries(UNIT_VARIANTS)
  .flatMap(([unit, variants]) =>
    [unit, ...variants].map((v) => ({ unit, re: variantToRegex(v), length: v.length })),
  )
  .sort((a, b) => b.length - a.length);

/** Tries to read a unit at the very start of `s`. */
export function matchUnitAt(s: string): { unit: string; length: number } | null {
  for (const p of PATTERNS) {
    const m = p.re.exec(s);
    if (m) return { unit: p.unit, length: m[0].length };
  }
  return null;
}

/** Finds the first known unit anywhere in `s` (used for units printed after the range). */
export function findUnit(s: string): { unit: string; index: number; length: number } | null {
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && /[\p{L}\p{N}]/u.test(s[i - 1]) && /[\p{L}\p{N}]/u.test(s[i])) continue;
    const hit = matchUnitAt(s.slice(i));
    if (hit && !(hit.unit === "ratio" || hit.unit === "min" || hit.unit === "pg")) {
      return { unit: hit.unit, index: i, length: hit.length };
    }
  }
  return null;
}

/** Standard spelling for a unit typed by the user, or the input trimmed. */
export function normalizeUnit(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  const hit = matchUnitAt(s);
  if (hit && hit.length >= s.replace(/\s+$/, "").length) return hit.unit;
  return s;
}
