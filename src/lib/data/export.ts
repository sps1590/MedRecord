import Papa from "papaparse";
import { sortResults, type DateOrder } from "./sort";
import type { ResultRow } from "./types";

export const EXPORT_HEADERS = [
  "Test Type",
  "Test Name",
  "Date",
  "Time",
  "Result",
  "Unit",
  "Reference Value",
  "Hospital/Center Name",
  "Status",
  "Patient",
] as const;

/** Stops spreadsheet apps from running a cell as a formula (keeps "-5" and "-ve" readable). */
function safeCell(value: string): string {
  return /^[=+@\t\r]/.test(value) || /^-[^\d.\s]/.test(value) ? `'${value}` : value;
}

export function exportValues(r: ResultRow): string[] {
  return [
    r.test_type,
    r.test_name,
    r.report_date,
    r.report_time ?? "",
    r.result_value,
    r.unit ?? "",
    r.reference_value ?? "",
    r.hospital_name,
    r.status,
    r.patient_name ?? "",
  ].map(safeCell);
}

/** CSV with a UTF-8 byte-order mark so Excel shows µ, ³ and Bangla names correctly. */
export function toCsv(rows: readonly ResultRow[], order: DateOrder = "asc"): string {
  const data = sortResults(rows, order).map(exportValues);
  return `﻿${Papa.unparse({ fields: [...EXPORT_HEADERS], data }, { newline: "\r\n" })}`;
}

export function exportFileName(ext: "csv" | "xlsx", now = new Date()): string {
  const stamp = now.toISOString().slice(0, 10);
  return `report-store-${stamp}.${ext}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function downloadCsv(rows: readonly ResultRow[], order: DateOrder = "asc"): void {
  downloadBlob(new Blob([toCsv(rows, order)], { type: "text/csv;charset=utf-8" }), exportFileName("csv"));
}

/** Excel file with a bold, frozen header row and real dates. */
export async function downloadXlsx(rows: readonly ResultRow[], order: DateOrder = "asc"): Promise<void> {
  const { default: writeExcelFile } = await import("write-excel-file/browser");
  const sorted = sortResults(rows, order);
  const header = (value: string) => ({ value, fontWeight: "bold" as const });
  const text = (value: string | null) => ({ value: value ?? "", type: String });

  const blob = await writeExcelFile(sorted, {
    sheet: "Results",
    stickyRowsCount: 1,
    columns: [
      { header: header("Test Type"), width: 18, cell: (r: ResultRow) => text(r.test_type) },
      { header: header("Test Name"), width: 30, cell: (r: ResultRow) => text(r.test_name) },
      {
        header: header("Date"),
        width: 12,
        cell: (r: ResultRow) => ({ value: new Date(`${r.report_date}T00:00:00Z`), type: Date, format: "yyyy-mm-dd" }),
      },
      { header: header("Time"), width: 8, cell: (r: ResultRow) => text(r.report_time) },
      {
        header: header("Result"),
        width: 12,
        cell: (r: ResultRow) =>
          r.numeric_value !== null && String(r.numeric_value) === r.result_value.trim()
            ? { value: r.numeric_value, type: Number }
            : text(safeCell(r.result_value)),
      },
      { header: header("Unit"), width: 12, cell: (r: ResultRow) => text(r.unit) },
      { header: header("Reference Value"), width: 24, cell: (r: ResultRow) => text(r.reference_value && safeCell(r.reference_value)) },
      { header: header("Hospital/Center Name"), width: 30, cell: (r: ResultRow) => text(r.hospital_name) },
      {
        header: header("Status"),
        width: 10,
        cell: (r: ResultRow) => ({
          value: r.status,
          type: String,
          ...(r.status === "High" || r.status === "Abnormal"
            ? { color: "#B42318" }
            : r.status === "Low"
              ? { color: "#175CD3" }
              : {}),
        }),
      },
      { header: header("Patient"), width: 20, cell: (r: ResultRow) => text(r.patient_name) },
    ],
  }).toBlob();
  downloadBlob(blob, exportFileName("xlsx"));
}
