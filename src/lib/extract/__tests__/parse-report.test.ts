import { describe, expect, it } from "vitest";
import { parseReport } from "../parse-report";
import type { ExtractedTest } from "../types";

// All sample reports below are invented. No real patient data.
const TODAY = new Date("2026-12-11T12:00:00Z");

function byName(tests: ExtractedTest[], name: string): ExtractedTest {
  const t = tests.find((x) => x.test_name === name);
  if (!t) throw new Error(`Missing test "${name}". Found: ${tests.map((x) => x.test_name).join(", ")}`);
  return t;
}

describe("CBC report with column gaps", () => {
  const lines = [
    "POPULAR DIAGNOSTIC CENTRE LTD.",
    "House # 16, Road # 2, Dhanmondi R/A, Dhaka-1205. Phone: 9669480",
    "Patient Name : MR. RAHIM UDDIN          Age : 45 Y    Sex : Male",
    "Ref. By : Prof. Dr. A. Karim             Reg. No : 2026-123456",
    "Sample Collected : 03/11/2026 09:15 AM   Reported : 03/11/2026 02:40 PM",
    "HAEMATOLOGY REPORT",
    "Test Name                      Result      Unit          Reference Value",
    "Haemoglobin                    12.1  L     g/dl          13.0 - 17.0",
    "ESR (Westergren)               32          mm in 1st hr  0 - 10",
    "Total WBC Count                11,800      /cumm         4,000 - 11,000",
    "Differential Count",
    "Neutrophils                    72          %             40 - 75",
    "Lymphocytes                    20          %             20 - 40",
    "Monocytes                      05          %             02 - 10",
    "Eosinophils                    03          %             01 - 06",
    "Basophils                      00          %             00 - 01",
    "Platelet Count                 1,20,000    /cumm         1,50,000 - 4,00,000",
    "RBC Count                      4.2         million/cumm  4.5 - 5.5",
    "HCT / PCV                      38.5        %             40 - 50",
    "MCV                            88          fL            80 - 100",
    "MCH                            28.8        pg            27 - 32",
    "MCHC                           31.4        g/dl          31.5 - 34.5",
    "RDW-CV                         13.2        %             11.6 - 14.0",
  ];
  const r = parseReport(lines, { today: TODAY });

  it("reads the header", () => {
    expect(r.hospital_name).toBe("Popular Diagnostic Centre Ltd.");
    expect(r.report_date).toBe("2026-11-03");
    expect(r.report_time).toBe("14:40");
    expect(r.patient_name).toBe("Mr. Rahim Uddin");
    expect(r.patient_sex).toBe("male");
  });

  it("reads every test row", () => {
    expect(r.tests).toHaveLength(15);
    expect(r.tests.every((t) => t.test_type === "Hematology")).toBe(true);
  });

  it("standardises names, values, units and flags", () => {
    const hb = byName(r.tests, "Hemoglobin");
    expect(hb).toMatchObject({ result_value: "12.1", numeric_value: 12.1, unit: "g/dL", status: "Low", reference_value: "13.0 - 17.0" });
    expect(byName(r.tests, "ESR")).toMatchObject({ numeric_value: 32, unit: "mm/1st hr", status: "High" });
    expect(byName(r.tests, "WBC Count")).toMatchObject({ numeric_value: 11800, unit: "/µL", status: "High" });
    expect(byName(r.tests, "Platelet Count")).toMatchObject({ numeric_value: 120000, status: "Low" });
    expect(byName(r.tests, "RBC Count")).toMatchObject({ unit: "million/µL", status: "Low" });
    expect(byName(r.tests, "Hematocrit (PCV)")).toMatchObject({ numeric_value: 38.5, status: "Low" });
    expect(byName(r.tests, "Monocytes")).toMatchObject({ numeric_value: 5, status: "Normal" });
    expect(byName(r.tests, "Basophils")).toMatchObject({ numeric_value: 0, status: "Normal" });
    expect(byName(r.tests, "MCHC")).toMatchObject({ status: "Low" });
    expect(byName(r.tests, "MCH")).toMatchObject({ unit: "pg", status: "Normal" });
  });
});

describe("biochemistry report as plain PDF text", () => {
  const lines = [
    "Labaid Specialized Hospital",
    "Department of Biochemistry",
    "Name: Fatema Begum Age/Sex: 52Y/F",
    "Date: 15-Jan-2026",
    "LIPID PROFILE",
    "Cholesterol Total 245 mg/dL Desirable: <200 Borderline: 200-239 High: >=240",
    "Triglycerides 180 mg/dL <150",
    "HDL Cholesterol 38 mg/dL >40",
    "LDL Cholesterol (Calculated) 171 mg/dL <100",
    "Fasting Blood Sugar 7.8 H mmol/L 3.9 - 6.1",
    "HbA1c 7.2 % 4.0 - 5.6",
    "S. Creatinine 1.1 mg/dl M: 0.7-1.3 F: 0.6-1.1",
    "SGPT (ALT) 45 U/L Up to 40",
    "TSH 3.2 µIU/mL 0.35-5.5",
    "Glucose (F) 98 mg/dl 70-110",
  ];
  const r = parseReport(lines, { today: TODAY });

  it("reads the header", () => {
    expect(r.hospital_name).toBe("Labaid Specialized Hospital");
    expect(r.report_date).toBe("2026-01-15");
    expect(r.report_time).toBeNull();
    expect(r.patient_name).toBe("Fatema Begum");
    expect(r.patient_sex).toBe("female");
  });

  it("computes statuses from many range styles", () => {
    expect(byName(r.tests, "Total Cholesterol")).toMatchObject({ numeric_value: 245, status: "High", test_type: "Lipid Profile" });
    expect(byName(r.tests, "Triglycerides").status).toBe("High");
    expect(byName(r.tests, "HDL Cholesterol").status).toBe("Low");
    expect(byName(r.tests, "LDL Cholesterol").status).toBe("High");
    expect(byName(r.tests, "Fasting Blood Sugar")).toMatchObject({ unit: "mmol/L", status: "High", test_type: "Diabetes" });
    expect(byName(r.tests, "HbA1c")).toMatchObject({ unit: "%", status: "High" });
    expect(byName(r.tests, "Serum Creatinine")).toMatchObject({ status: "Normal", test_type: "Kidney Function" });
    expect(byName(r.tests, "ALT (SGPT)")).toMatchObject({ status: "High", reference_value: "Up to 40" });
    expect(byName(r.tests, "TSH")).toMatchObject({ unit: "µIU/mL", status: "Normal" });
  });
});

describe("urine routine examination", () => {
  const lines = [
    "City Hospital Pathology Lab",
    "Urine R/E",
    "PHYSICAL EXAMINATION",
    "Colour            Pale Yellow",
    "Appearance        Clear",
    "CHEMICAL EXAMINATION",
    "Reaction (pH)     6.0",
    "Albumin           Trace",
    "Sugar             Nil",
    "MICROSCOPIC EXAMINATION",
    "Pus Cells         8-10   /HPF   0-5",
    "RBC               Nil    /HPF",
    "Epithelial Cells  2-4    /HPF",
    "Report Date: 12/02/2026",
  ];
  const r = parseReport(lines, { today: TODAY });

  it("uses urine versions of ambiguous names", () => {
    expect(byName(r.tests, "Urine Colour").result_value).toBe("Pale yellow");
    expect(byName(r.tests, "Urine Appearance").result_value).toBe("Clear");
    expect(byName(r.tests, "Urine pH").numeric_value).toBe(6);
    expect(byName(r.tests, "Urine Protein (Albumin)")).toMatchObject({ result_value: "Trace", status: "Abnormal" });
    expect(byName(r.tests, "Urine Sugar")).toMatchObject({ result_value: "Nil", status: "Normal" });
    expect(byName(r.tests, "Urine RBC")).toMatchObject({ result_value: "Nil", status: "Normal" });
    expect(r.tests.every((t) => t.test_type === "Urinalysis")).toBe(true);
  });

  it("reads range results such as 8-10 /HPF", () => {
    expect(byName(r.tests, "Pus Cells")).toMatchObject({ result_value: "8-10", numeric_value: 10, unit: "/HPF", status: "High" });
    expect(byName(r.tests, "Epithelial Cells")).toMatchObject({ result_value: "2-4", status: "Unknown" });
  });

  it("finds a date printed at the bottom", () => {
    expect(r.report_date).toBe("2026-02-12");
    expect(r.hospital_name).toBe("City Hospital Pathology Lab");
  });
});

describe("serology and text results", () => {
  const lines = [
    "Ibn Sina Diagnostic & Imaging Center",
    "Collection Date: 2026-08-20 10:05",
    "HBsAg (ICT)        Negative       Negative",
    "Anti-HCV           Non-Reactive   Non-Reactive",
    "Dengue NS1 Ag      Positive       Negative",
    "Widal Test",
    "S. Typhi O         1:160          <1:80",
    "S. Typhi H         1:40           <1:80",
    "Blood Group        B (+ve)",
  ];
  const r = parseReport(lines, { today: TODAY });

  it("reads qualitative results", () => {
    expect(byName(r.tests, "HBsAg")).toMatchObject({ result_value: "Negative", status: "Normal", test_type: "Serology" });
    expect(byName(r.tests, "Anti-HCV")).toMatchObject({ result_value: "Non reactive", status: "Normal" });
    expect(byName(r.tests, "Dengue NS1 Antigen")).toMatchObject({ result_value: "Positive", status: "Abnormal" });
    expect(byName(r.tests, "Blood Group").result_value).toBe("B Positive");
  });

  it("reads titres", () => {
    expect(byName(r.tests, "Widal S. Typhi O")).toMatchObject({ result_value: "1:160", numeric_value: 160, status: "High" });
    expect(byName(r.tests, "Widal S. Typhi H")).toMatchObject({ numeric_value: 40, status: "Normal" });
  });

  it("reads ISO dates and times", () => {
    expect(r.report_date).toBe("2026-08-20");
    expect(r.report_time).toBe("10:05");
  });
});

describe("noisy OCR text", () => {
  const lines = [
    "Square Hospitals Ltd",
    "Date : 05/06/2026",
    "Haemog1obin : 13.5 g/dL (13.0-17.0)",
    "Platelets 250 x10^3/uL 150-400",
    "Potassium 5.9 mmol/L 3.5-5.1",
    "Serum Ferritin 8 ng/ml 30 - 400",
    "Vitamin B12 450 pg/mL 200-900",
    "Some Unknown Marker 12.5 U/L 0-10",
    "Age 45 Years",
  ];
  const r = parseReport(lines, { today: TODAY });

  it("tolerates OCR slips in names", () => {
    expect(byName(r.tests, "Hemoglobin")).toMatchObject({ numeric_value: 13.5, status: "Normal", reference_value: "13.0-17.0" });
  });

  it("reads other unit spellings", () => {
    expect(byName(r.tests, "Platelet Count")).toMatchObject({ numeric_value: 250, unit: "×10³/µL", status: "Normal" });
    expect(byName(r.tests, "Potassium").status).toBe("High");
    expect(byName(r.tests, "Ferritin").status).toBe("Low");
    expect(byName(r.tests, "Vitamin B12")).toMatchObject({ numeric_value: 450, status: "Normal" });
  });

  it("keeps unknown tests with low confidence and skips non-tests", () => {
    const unknown = byName(r.tests, "Some Unknown Marker");
    expect(unknown).toMatchObject({ confidence: "low", test_type: "Other", status: "High" });
    expect(r.tests.find((t) => /age/i.test(t.test_name))).toBeUndefined();
  });

  it("reads ambiguous dates day-first", () => {
    expect(r.report_date).toBe("2026-06-05");
  });
});

describe("two tests on one line", () => {
  it("splits two-column layouts", () => {
    const r = parseReport(
      ["Neutrophils   60   %   40-75        Lymphocytes   30   %   20-40"],
      { today: TODAY },
    );
    expect(r.tests.map((t) => t.test_name)).toEqual(["Neutrophils", "Lymphocytes"]);
  });

  it("joins a name with its value on the next line", () => {
    const r = parseReport(["Serum Creatinine", "1.8 mg/dL 0.7-1.3"], { today: TODAY });
    expect(byName(r.tests, "Serum Creatinine")).toMatchObject({ numeric_value: 1.8, status: "High" });
  });
});

describe("empty or unreadable input", () => {
  it("returns warnings instead of failing", () => {
    const r = parseReport(["", "~~~ ### ~~~", "lorem ipsum"], { today: TODAY });
    expect(r.tests).toHaveLength(0);
    expect(r.warnings.length).toBeGreaterThan(0);
    expect(r.report_date).toBeNull();
  });
});
