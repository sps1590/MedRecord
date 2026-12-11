import { describe, expect, it } from "vitest";
import { findDatesInLine, findPatientName, findTime, pickReportDateTime } from "../header";
import { buildLines } from "../lines";
import { tokenMatch, parseNumber } from "../text";
import { normalizeUnit } from "../units";
import { computeStatus, parseReference, parseValueAt, repairRangeDecimals } from "../values";
import { parseReport } from "../parse-report";

const TODAY = new Date("2026-12-11T12:00:00Z");

describe("repairRangeDecimals", () => {
  it("puts back decimal points OCR dropped", () => {
    expect(repairRangeDecimals("0.7-13")).toBe("0.7-1.3");
    expect(repairRangeDecimals("3.9-61 mmol")).toBe("3.9-6.1 mmol");
    expect(repairRangeDecimals("39 - 6.1")).toBe("3.9 - 6.1");
    expect(repairRangeDecimals("07-1.3")).toBe("0.7-1.3");
  });

  it("leaves real ranges alone", () => {
    const real = ["13.0-17.0", "4.0-11", "3.5 - 10", "0-100", "0.0-5", "02 - 10", "1,50,000 - 4,00,000", "70-110", "< 200"];
    for (const s of real) {
      expect(repairRangeDecimals(s)).toBeNull();
    }
  });

  it("asks for a check when a range was repaired", () => {
    const r = parseReport(["Serum Creatinine   1.6   mg/dL   0.7-13","Haemoglobin   11.2   g/dL   13.0-17.0"], { today: TODAY });
    expect(r.tests[0]).toMatchObject({ reference_value: "0.7-1.3", status: "High", confidence: "medium" });
    expect(r.tests[1].confidence).toBe("high");
  });

  it("asks for a check when a range is about ten times off for that test", () => {
    const r = parseReport(
      [
        "Serum Creatinine   1.6   mg/dL   07-13",
        "RBC Count   41   million/µL   45-55",
        "TSH   2.8   µIU/mL   0.35-55",
        "Total Cholesterol   190   mg/dL   < 200",
        "ESR   28   mm/1st hr   0-10",
        "Platelet Count   2,10,000   /µL   1,50,000 - 4,00,000",
      ],
      { today: TODAY },
    );
    const conf = Object.fromEntries(r.tests.map((t) => [t.test_name, t.confidence]));
    expect(conf).toEqual({
      "Serum Creatinine": "medium",
      "RBC Count": "medium",
      TSH: "medium",
      "Total Cholesterol": "high",
      ESR: "high",
      "Platelet Count": "high",
    });
  });
});

describe("buildLines", () => {
  it("rebuilds rows and marks wide gaps as columns", () => {
    const h = 10;
    const word = (text: string, x: number, y: number) => ({ text, x0: x, x1: x + text.length * 6, y0: y, y1: y + h });
    const lines = buildLines([
      word("13.5", 200, 21),
      word("Hemoglobin", 10, 20),
      word("g/dL", 300, 19),
      word("Platelet", 10, 40),
      word("Count", 62, 41),
      word("250", 200, 40),
    ]);
    expect(lines).toEqual(["Hemoglobin   13.5   g/dL", "Platelet Count   250"]);
  });
});

describe("dates and times", () => {
  it("prefers the report date over birth and collection dates", () => {
    const r = pickReportDateTime(
      ["DOB: 01/02/1980", "Collected: 10/11/2026 08:00 AM", "Reported on: 11/11/2026 05:30 PM"],
      { today: TODAY, dayFirst: true },
    );
    expect(r).toEqual({ date: "2026-11-11", time: "17:30" });
  });

  it("switches to month-first when the day cannot be a month", () => {
    expect(findDatesInLine("Date: 12/25/2025", 0, { today: TODAY, dayFirst: true })[0]?.iso).toBe("2025-12-25");
  });

  it("ignores dates in the future", () => {
    expect(findDatesInLine("Valid till 01/01/2030", 0, { today: TODAY, dayFirst: true })).toHaveLength(0);
  });

  it("reads 12-hour times", () => {
    expect(findTime("at 12:05 AM")).toBe("00:05");
    expect(findTime("at 9.40 pm")).toBe("21:40");
  });
});

describe("values and flags", () => {
  it("parses numbers with Indian grouping and decimal commas", () => {
    expect(parseNumber("1,50,000")).toBe(150000);
    expect(parseNumber("13,5")).toBe(13.5);
    expect(parseNumber("7,500")).toBe(7500);
  });

  it("reads comparators", () => {
    const v = parseValueAt("<0.5 mg/L", { allowRange: false, bloodGroup: false });
    expect(v).toMatchObject({ text: "<0.5", numeric: 0.5, kind: "comparator" });
  });

  it("uses sex-specific ranges", () => {
    const ref = parseReference("M: 13.0-17.0  F: 12.0-15.0");
    const base = { valueText: "12.5", numeric: 12.5, kind: "number" as const, reference: ref, flag: null };
    expect(computeStatus({ ...base, sex: "male" })).toBe("Low");
    expect(computeStatus({ ...base, sex: "female" })).toBe("Normal");
  });

  it("does not fuzzy-match short codes", () => {
    expect(tokenMatch("t3", "t4")).toBe(-1);
    expect(tokenMatch("hemoglobn", "hemoglobin")).toBe(1);
  });

  it("standardises unit spellings", () => {
    expect(normalizeUnit("mg/dl")).toBe("mg/dL");
    expect(normalizeUnit("/cumm")).toBe("/µL");
    expect(normalizeUnit("uIU/ml")).toBe("µIU/mL");
  });
});

describe("findPatientName", () => {
  it("stops at the next label but keeps names that contain a label word", () => {
    expect(findPatientName(["Patient Name : Ms. Sample Person"])).toBe("Ms. Sample Person");
    expect(findPatientName(["Name: Rahim Uddin   Age: 45 Y"])).toBe("Rahim Uddin");
    expect(findPatientName(["Name: Rahim Uddin Sample Collected 12/11/2026"])).toBe("Rahim Uddin");
    expect(findPatientName(["Patient Name: Karim Hasan Specimen Type Blood"])).toBe("Karim Hasan");
  });
});
