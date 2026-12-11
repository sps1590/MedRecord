import type { Database } from "@/lib/supabase/database.types";
import { isCategory, isTestStatus, type Category, type ExtractionMethod, type TestStatus } from "@/lib/extract/types";

type DbReport = Database["public"]["Tables"]["reports"]["Row"];
type DbResult = Database["public"]["Tables"]["test_results"]["Row"];

/** A stored scan: a path inside the private `report-scans` bucket. */
export interface ReportFile {
  path: string;
  name: string;
  type: string;
  size: number;
}

export interface ResultRow {
  id: string;
  report_id: string;
  test_type: Category;
  test_name: string;
  raw_name: string | null;
  result_value: string;
  numeric_value: number | null;
  unit: string | null;
  reference_value: string | null;
  status: TestStatus;
  report_date: string; // YYYY-MM-DD
  report_time: string | null; // HH:MM
  hospital_name: string;
  patient_name: string | null;
  position: number;
}

export interface ReportRow {
  id: string;
  patient_name: string | null;
  hospital_name: string;
  report_date: string;
  report_time: string | null;
  files: ReportFile[];
  file_hash: string | null;
  extraction_method: ExtractionMethod;
  notes: string | null;
  created_at: string;
}

/** "14:40:00" → "14:40". */
export function shortTime(t: string | null): string | null {
  if (!t) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(t);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}

function toFiles(value: unknown): ReportFile[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((f) => {
    if (!f || typeof f !== "object") return [];
    const o = f as Record<string, unknown>;
    if (typeof o.path !== "string") return [];
    return [
      {
        path: o.path,
        name: typeof o.name === "string" ? o.name : (o.path.split("/").pop() ?? "scan"),
        type: typeof o.type === "string" ? o.type : "application/octet-stream",
        size: typeof o.size === "number" ? o.size : 0,
      },
    ];
  });
}

export function toResultRow(r: DbResult): ResultRow {
  return {
    id: r.id,
    report_id: r.report_id,
    test_type: isCategory(r.test_type) ? r.test_type : "Other",
    test_name: r.test_name,
    raw_name: r.raw_name,
    result_value: r.result_value,
    numeric_value: r.numeric_value === null ? null : Number(r.numeric_value),
    unit: r.unit,
    reference_value: r.reference_value,
    status: isTestStatus(r.status) ? r.status : "Unknown",
    report_date: r.report_date,
    report_time: shortTime(r.report_time),
    hospital_name: r.hospital_name,
    patient_name: r.patient_name,
    position: r.position,
  };
}

export function toReportRow(r: DbReport): ReportRow {
  const method = r.extraction_method;
  return {
    id: r.id,
    patient_name: r.patient_name,
    hospital_name: r.hospital_name,
    report_date: r.report_date,
    report_time: shortTime(r.report_time),
    files: toFiles(r.files),
    file_hash: r.file_hash,
    extraction_method: method === "pdf-text" || method === "ocr" ? method : "manual",
    notes: r.notes,
    created_at: r.created_at,
  };
}
