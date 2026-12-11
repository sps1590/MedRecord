/** The editable form state used by the review screen (new scans and edits of saved reports). */
import { evaluateResult } from "@/lib/extract/evaluate";
import { findTestByName } from "@/lib/extract/dictionary";
import type { Category, Confidence, ExtractedReport, Sex, TestStatus } from "@/lib/extract/types";
import { normalizeUnit } from "@/lib/extract/units";
import type { Json } from "@/lib/supabase/database.types";
import type { ReportRow, ResultRow } from "./types";

export interface DraftTest {
  key: string;
  test_type: Category;
  test_name: string;
  raw_name: string | null;
  result_value: string;
  numeric_value: number | null;
  unit: string;
  reference_value: string;
  status: TestStatus;
  /** False once the user picks a status by hand; then edits no longer recompute it. */
  statusAuto: boolean;
  confidence: Confidence | null;
}

export interface ReportDraft {
  hospital_name: string;
  report_date: string; // YYYY-MM-DD or ""
  report_time: string; // HH:MM or ""
  patient_name: string;
  notes: string;
  sex: Sex | null;
  tests: DraftTest[];
}

let counter = 0;
export function newKey(): string {
  counter += 1;
  return `t${Date.now().toString(36)}${counter}`;
}

/** A blank row. Pass a fixed key when the row is also rendered on the server. */
export function emptyTest(key: string = newKey()): DraftTest {
  return {
    key,
    test_type: "Other",
    test_name: "",
    raw_name: null,
    result_value: "",
    numeric_value: null,
    unit: "",
    reference_value: "",
    status: "Unknown",
    statusAuto: true,
    confidence: null,
  };
}

export function emptyDraft(today: string): ReportDraft {
  return { hospital_name: "", report_date: today, report_time: "", patient_name: "", notes: "", sex: null, tests: [emptyTest("first")] };
}

export function draftFromExtraction(r: ExtractedReport, today: string): ReportDraft {
  return {
    hospital_name: r.hospital_name ?? "",
    report_date: r.report_date ?? today,
    report_time: r.report_time ?? "",
    patient_name: r.patient_name ?? "",
    notes: "",
    sex: r.patient_sex,
    tests: r.tests.length
      ? r.tests.map((t) => ({
          key: newKey(),
          test_type: t.test_type,
          test_name: t.test_name,
          raw_name: t.raw_name,
          result_value: t.result_value,
          numeric_value: t.numeric_value,
          unit: t.unit ?? "",
          reference_value: t.reference_value ?? "",
          status: t.status,
          statusAuto: true,
          confidence: t.confidence,
        }))
      : [emptyTest()],
  };
}

export function draftFromStored(report: ReportRow, results: ResultRow[]): ReportDraft {
  return {
    hospital_name: report.hospital_name,
    report_date: report.report_date,
    report_time: report.report_time ?? "",
    patient_name: report.patient_name ?? "",
    notes: report.notes ?? "",
    sex: null,
    tests: [...results]
      .sort((a, b) => a.position - b.position)
      .map((r) => ({
        // The stored id keeps the key the same on the server and in the browser.
        key: r.id,
        test_type: r.test_type,
        test_name: r.test_name,
        raw_name: r.raw_name,
        result_value: r.result_value,
        numeric_value: r.numeric_value,
        unit: r.unit ?? "",
        reference_value: r.reference_value ?? "",
        status: r.status,
        // Keep a stored status unless it disagrees with what we would compute (it was then set by hand).
        statusAuto:
          evaluateResult({
            test_name: r.test_name,
            test_type: r.test_type,
            result_value: r.result_value,
            reference_value: r.reference_value,
          }).status === r.status,
        confidence: null,
      })),
  };
}

/** Applies a field change to one row, re-deriving category, numeric value and status where needed. */
export function updateTest(test: DraftTest, patch: Partial<DraftTest>, sex: Sex | null): DraftTest {
  const next: DraftTest = { ...test, ...patch };
  if (patch.status !== undefined) next.statusAuto = false;
  if (patch.test_name !== undefined) {
    const def = findTestByName(patch.test_name);
    if (def) {
      next.test_type = def.category;
      if (!next.unit && def.unit) next.unit = def.unit;
    }
  }
  const touched =
    patch.result_value !== undefined ||
    patch.reference_value !== undefined ||
    patch.test_name !== undefined ||
    patch.test_type !== undefined;
  if (touched) {
    const ev = evaluateResult({
      test_name: next.test_name.trim(),
      test_type: next.test_type,
      result_value: next.result_value,
      reference_value: next.reference_value.trim() || null,
      sex,
    });
    next.numeric_value = ev.numeric_value;
    if (next.statusAuto) next.status = ev.status;
  }
  if (patch.status === undefined && patch.statusAuto === true) {
    next.status = evaluateResult({
      test_name: next.test_name.trim(),
      test_type: next.test_type,
      result_value: next.result_value,
      reference_value: next.reference_value.trim() || null,
      sex,
    }).status;
  }
  return next;
}

export interface DraftProblem {
  field: string;
  message: string;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Rows left completely blank are ignored; everything else must be complete. */
export function meaningfulTests(draft: ReportDraft): DraftTest[] {
  return draft.tests.filter((t) => t.test_name.trim() || t.result_value.trim());
}

export function validateDraft(draft: ReportDraft, today: string): DraftProblem[] {
  const problems: DraftProblem[] = [];
  const hospital = draft.hospital_name.trim();
  if (!hospital) problems.push({ field: "hospital_name", message: "Add the hospital or lab name." });
  else if (hospital.length > 200) problems.push({ field: "hospital_name", message: "The hospital name is too long." });

  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.report_date)) {
    problems.push({ field: "report_date", message: "Add the report date." });
  } else if (draft.report_date < "1990-01-01" || draft.report_date > today) {
    problems.push({ field: "report_date", message: "The report date can't be in the future or before 1990." });
  }
  if (draft.report_time && !TIME_RE.test(draft.report_time)) {
    problems.push({ field: "report_time", message: "Use a time like 09:30 or leave it empty." });
  }
  if (draft.patient_name.trim().length > 120) problems.push({ field: "patient_name", message: "The patient name is too long." });
  if (draft.notes.length > 2000) problems.push({ field: "notes", message: "Notes can be at most 2,000 characters." });

  const tests = meaningfulTests(draft);
  if (tests.length === 0) problems.push({ field: "tests", message: "Add at least one test result." });
  if (tests.length > 150) problems.push({ field: "tests", message: "A report can hold at most 150 results." });
  for (const [i, t] of tests.entries()) {
    const row = `Row ${i + 1}`;
    if (!t.test_name.trim()) problems.push({ field: `${t.key}.test_name`, message: `${row}: add the test name.` });
    else if (t.test_name.trim().length > 120) problems.push({ field: `${t.key}.test_name`, message: `${row}: the test name is too long.` });
    if (!t.result_value.trim()) problems.push({ field: `${t.key}.result_value`, message: `${row}: add the result.` });
    else if (t.result_value.trim().length > 100) problems.push({ field: `${t.key}.result_value`, message: `${row}: the result is too long.` });
    if (t.unit.trim().length > 40) problems.push({ field: `${t.key}.unit`, message: `${row}: the unit is too long.` });
    if (t.reference_value.trim().length > 300) problems.push({ field: `${t.key}.reference_value`, message: `${row}: the reference is too long.` });
  }
  return problems;
}

/** JSON sent to the save_report / update_report database functions. */
export function draftPayload(draft: ReportDraft): { report: { [key: string]: Json }; tests: Json } {
  return {
    report: {
      hospital_name: draft.hospital_name.trim(),
      report_date: draft.report_date,
      report_time: draft.report_time || null,
      patient_name: draft.patient_name.trim() || null,
      notes: draft.notes.trim() || null,
    },
    tests: meaningfulTests(draft).map((t) => ({
      test_type: t.test_type,
      test_name: t.test_name.trim(),
      raw_name: t.raw_name,
      result_value: t.result_value.trim(),
      numeric_value: t.numeric_value,
      unit: normalizeUnit(t.unit.trim()) ?? (t.unit.trim() || null),
      reference_value: t.reference_value.trim() || null,
      status: t.status,
    })),
  };
}
