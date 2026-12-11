import type { Category, TestStatus } from "@/lib/extract/types";
import type { ResultRow } from "./types";

export type DateOrder = "asc" | "desc";

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function isFlagged(status: TestStatus): boolean {
  return status === "High" || status === "Low" || status === "Abnormal";
}

/** Same test across reports: category + standardised name. */
export function testKey(row: Pick<ResultRow, "test_type" | "test_name">): string {
  return `${row.test_type}\u0000${row.test_name.toLowerCase()}`;
}

function compareWhen(a: ResultRow, b: ResultRow): number {
  if (a.report_date !== b.report_date) return a.report_date < b.report_date ? -1 : 1;
  const ta = a.report_time ?? "";
  const tb = b.report_time ?? "";
  if (ta !== tb) return ta < tb ? -1 : 1;
  return a.position - b.position;
}

/** Test Type A–Z, then Test Name A–Z, then date and time (oldest or newest first). */
export function compareResults(a: ResultRow, b: ResultRow, order: DateOrder = "asc"): number {
  return (
    collator.compare(a.test_type, b.test_type) ||
    collator.compare(a.test_name, b.test_name) ||
    (order === "asc" ? compareWhen(a, b) : compareWhen(b, a)) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

export function sortResults(rows: readonly ResultRow[], order: DateOrder = "asc"): ResultRow[] {
  return [...rows].sort((a, b) => compareResults(a, b, order));
}

/** Newest report first; results inside keep their printed order. */
export function compareByWhenDesc(a: ResultRow, b: ResultRow): number {
  return compareWhen(b, a);
}

export interface ResultFilters {
  query: string;
  testType: Category | "all";
  hospital: string | "all";
  /** "all", "" for reports without a patient name, or a name. */
  patient: string | "all";
  from: string; // YYYY-MM-DD or ""
  to: string;
  flaggedOnly: boolean;
}

export const EMPTY_FILTERS: ResultFilters = {
  query: "",
  testType: "all",
  hospital: "all",
  patient: "all",
  from: "",
  to: "",
  flaggedOnly: false,
};

export function activeFilterCount(f: ResultFilters): number {
  return (
    (f.query.trim() ? 1 : 0) +
    (f.testType !== "all" ? 1 : 0) +
    (f.hospital !== "all" ? 1 : 0) +
    (f.patient !== "all" ? 1 : 0) +
    (f.from ? 1 : 0) +
    (f.to ? 1 : 0) +
    (f.flaggedOnly ? 1 : 0)
  );
}

export function filterResults(rows: readonly ResultRow[], f: ResultFilters): ResultRow[] {
  const words = f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((r) => {
    if (f.testType !== "all" && r.test_type !== f.testType) return false;
    if (f.hospital !== "all" && r.hospital_name !== f.hospital) return false;
    if (f.patient !== "all" && (r.patient_name ?? "") !== f.patient) return false;
    if (f.from && r.report_date < f.from) return false;
    if (f.to && r.report_date > f.to) return false;
    if (f.flaggedOnly && !isFlagged(r.status)) return false;
    if (words.length) {
      const hay = `${r.test_name} ${r.raw_name ?? ""} ${r.test_type}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

export interface TestGroup {
  key: string;
  type: Category;
  name: string;
  rows: ResultRow[]; // in the requested date order
  latest: ResultRow; // most recent by date/time
  flaggedCount: number;
}

export interface CategoryGroup {
  type: Category;
  tests: TestGroup[];
  count: number;
}

/** Groups sorted rows into Test Type → Test Name. */
export function groupByTest(rows: readonly ResultRow[], order: DateOrder = "asc"): CategoryGroup[] {
  const sorted = sortResults(rows, order);
  const categories: CategoryGroup[] = [];
  let cat: CategoryGroup | null = null;
  let test: TestGroup | null = null;
  for (const r of sorted) {
    if (!cat || cat.type !== r.test_type) {
      cat = { type: r.test_type, tests: [], count: 0 };
      categories.push(cat);
      test = null;
    }
    const key = testKey(r);
    if (!test || test.key !== key) {
      test = { key, type: r.test_type, name: r.test_name, rows: [], latest: r, flaggedCount: 0 };
      cat.tests.push(test);
    }
    test.rows.push(r);
    if (compareWhen(r, test.latest) > 0) test.latest = r;
    if (isFlagged(r.status)) test.flaggedCount++;
    cat.count++;
  }
  return categories;
}

/** Distinct non-empty values, sorted A–Z. */
export function distinct(values: Iterable<string | null>): string[] {
  const set = new Set<string>();
  for (const v of values) if (v) set.add(v);
  return [...set].sort((a, b) => collator.compare(a, b));
}
