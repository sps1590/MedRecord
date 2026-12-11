export const CATEGORIES = [
  "Hematology",
  "Coagulation",
  "Diabetes",
  "Kidney Function",
  "Electrolytes",
  "Liver Function",
  "Lipid Profile",
  "Thyroid",
  "Cardiac",
  "Biochemistry",
  "Serology",
  "Immunology",
  "Vitamins & Minerals",
  "Hormones",
  "Tumor Markers",
  "Pancreatic",
  "Urinalysis",
  "Stool",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const TEST_STATUSES = ["Normal", "High", "Low", "Abnormal", "Unknown"] as const;
export type TestStatus = (typeof TEST_STATUSES)[number];

export type Confidence = "high" | "medium" | "low";
export type Sex = "male" | "female";
export type ExtractionMethod = "pdf-text" | "ocr" | "manual";

export interface ExtractedTest {
  test_type: Category;
  test_name: string;
  /** The name exactly as it was printed on the report. */
  raw_name: string;
  /** The result as printed, e.g. "13.5", "<0.5", "Negative", "2-4". */
  result_value: string;
  /** A number usable for charts and flags, or null for text results. */
  numeric_value: number | null;
  unit: string | null;
  reference_value: string | null;
  status: TestStatus;
  confidence: Confidence;
}

export interface ParsedReport {
  hospital_name: string | null;
  report_date: string | null; // YYYY-MM-DD
  report_time: string | null; // HH:MM (24 h)
  patient_name: string | null;
  patient_sex: Sex | null;
  tests: ExtractedTest[];
  warnings: string[];
}

export interface ExtractedReport extends ParsedReport {
  method: ExtractionMethod;
  /** Mean OCR word confidence (0-100), or null when no OCR was used. */
  ocr_confidence: number | null;
  raw_text: string;
}

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function isTestStatus(value: string): value is TestStatus {
  return (TEST_STATUSES as readonly string[]).includes(value);
}
