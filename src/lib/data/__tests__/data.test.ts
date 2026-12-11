import { describe, expect, it } from "vitest";
import { draftFromExtraction, draftPayload, emptyDraft, emptyTest, updateTest, validateDraft } from "../draft";
import { toCsv } from "../export";
import { EMPTY_FILTERS, filterResults, groupByTest, sortResults } from "../sort";
import type { ResultRow } from "../types";

let n = 0;
function row(p: Partial<ResultRow>): ResultRow {
  n += 1;
  return {
    id: `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`,
    report_id: "r1",
    test_type: "Hematology",
    test_name: "Hemoglobin",
    raw_name: null,
    result_value: "13",
    numeric_value: 13,
    unit: "g/dL",
    reference_value: "13-17",
    status: "Normal",
    report_date: "2026-01-01",
    report_time: null,
    hospital_name: "City Lab",
    patient_name: null,
    position: 0,
    ...p,
  };
}

describe("sorting and grouping", () => {
  const rows = [
    row({ test_type: "Lipid Profile", test_name: "Triglycerides", report_date: "2026-03-01" }),
    row({ test_name: "Platelet Count", report_date: "2026-02-01" }),
    row({ report_date: "2026-02-01", report_time: "15:00" }),
    row({ report_date: "2026-02-01", report_time: "09:00" }),
    row({ report_date: "2025-12-01" }),
  ];

  it("sorts by type, name, then date and time", () => {
    const asc = sortResults(rows, "asc").map((r) => `${r.test_name} ${r.report_date} ${r.report_time ?? ""}`.trim());
    expect(asc).toEqual([
      "Hemoglobin 2025-12-01",
      "Hemoglobin 2026-02-01 09:00",
      "Hemoglobin 2026-02-01 15:00",
      "Platelet Count 2026-02-01",
      "Triglycerides 2026-03-01",
    ]);
    const desc = sortResults(rows, "desc").filter((r) => r.test_name === "Hemoglobin").map((r) => r.report_date);
    expect(desc).toEqual(["2026-02-01", "2026-02-01", "2025-12-01"]);
  });

  it("groups by category and test, tracking the latest result", () => {
    const groups = groupByTest(rows);
    expect(groups.map((g) => g.type)).toEqual(["Hematology", "Lipid Profile"]);
    const hb = groups[0].tests[0];
    expect(hb.rows).toHaveLength(3);
    expect(hb.latest.report_time).toBe("15:00");
  });

  it("filters by flag, date range and search words", () => {
    const flagged = [row({ status: "High" }), row({ status: "Normal" }), row({ status: "Abnormal" })];
    expect(filterResults(flagged, { ...EMPTY_FILTERS, flaggedOnly: true })).toHaveLength(2);
    expect(filterResults(rows, { ...EMPTY_FILTERS, from: "2026-02-01", to: "2026-02-28" })).toHaveLength(3);
    expect(filterResults(rows, { ...EMPTY_FILTERS, query: "plate" })).toHaveLength(1);
  });
});

describe("export", () => {
  it("writes the agreed columns with a byte-order mark and neutralises formulas", () => {
    const csv = toCsv([row({ result_value: "=1+1", unit: "µmol/L", patient_name: "Karim" })]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const [header, line] = csv.slice(1).split("\r\n");
    expect(header).toBe("Test Type,Test Name,Date,Time,Result,Unit,Reference Value,Hospital/Center Name,Status,Patient");
    expect(line).toBe("Hematology,Hemoglobin,2026-01-01,,'=1+1,µmol/L,13-17,City Lab,Normal,Karim");
  });

  it("keeps negative numbers and -ve readable", () => {
    const csv = toCsv([row({ result_value: "-0.5" }), row({ result_value: "-ve", test_name: "Zzz" })]);
    expect(csv).toContain(",-0.5,");
    expect(csv).toContain(",'-ve,");
  });
});

describe("review draft", () => {
  it("recomputes status and category while editing, unless set by hand", () => {
    let t = updateTest(emptyTest(), { test_name: "Serum Creatinine" }, null);
    expect(t.test_type).toBe("Kidney Function");
    t = updateTest(t, { result_value: "1.9", reference_value: "0.7 - 1.3" }, null);
    expect(t).toMatchObject({ numeric_value: 1.9, status: "High" });
    t = updateTest(t, { status: "Normal" }, null);
    t = updateTest(t, { result_value: "2.5" }, null);
    expect(t.status).toBe("Normal");
    t = updateTest(t, { statusAuto: true }, null);
    expect(t.status).toBe("High");
  });

  it("validates required fields and ignores blank rows", () => {
    const d = emptyDraft("2026-12-11");
    expect(validateDraft(d, "2026-12-11").map((p) => p.field)).toEqual(["hospital_name", "tests"]);
    d.hospital_name = "City Lab";
    d.tests = [{ ...emptyTest(), test_name: "Hemoglobin", result_value: "13" }, emptyTest()];
    expect(validateDraft(d, "2026-12-11")).toEqual([]);
    expect((draftPayload(d).tests as unknown[]).length).toBe(1);
    d.report_date = "2027-01-01";
    expect(validateDraft(d, "2026-12-11")[0]?.field).toBe("report_date");
  });

  it("builds a draft from an extraction", () => {
    const d = draftFromExtraction(
      {
        hospital_name: null,
        report_date: null,
        report_time: null,
        patient_name: null,
        patient_sex: null,
        tests: [],
        warnings: [],
        method: "ocr",
        ocr_confidence: 40,
        raw_text: "",
      },
      "2026-12-11",
    );
    expect(d.report_date).toBe("2026-12-11");
    expect(d.tests).toHaveLength(1);
  });
});

describe("typed test names", () => {
  it("recognises usual spellings, not just the standard name", () => {
    expect(updateTest(emptyTest(), { test_name: "Vitamin D" }, null)).toMatchObject({ test_type: "Vitamins & Minerals", unit: "ng/mL" });
    expect(updateTest(emptyTest(), { test_name: "sgpt" }, null).test_type).toBe("Liver Function");
    expect(updateTest(emptyTest(), { test_name: "Hb" }, null).test_type).toBe("Hematology");
    expect(updateTest(emptyTest(), { test_name: "My own test" }, null).test_type).toBe("Other");
  });
});
