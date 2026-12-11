import { findTestByName } from "./dictionary";
import type { Category, Sex, TestStatus } from "./types";
import { computeStatus, parseFlagAt, parseReference, parseValueAt } from "./values";

export interface EvaluateInput {
  test_name: string;
  test_type: Category;
  result_value: string;
  reference_value: string | null;
  sex?: Sex | null;
}

/** Works out the numeric value and status for a result typed or edited by hand. */
export function evaluateResult(input: EvaluateInput): { numeric_value: number | null; status: TestStatus } {
  const text = input.result_value.trim();
  if (!text) return { numeric_value: null, status: "Unknown" };

  const allowRange = input.test_type === "Urinalysis" || input.test_type === "Stool";
  const parsed = parseValueAt(text, { allowRange, bloodGroup: input.test_name === "Blood Group" });
  // A trailing "H" or "L" typed after the number counts as the lab's flag.
  const flag = parsed ? (parseFlagAt(text.slice(parsed.length))?.flag ?? null) : null;

  const def = findTestByName(input.test_name);
  const numeric = parsed?.numeric ?? null;
  const screening = input.test_type === "Serology" || input.test_type === "Urinalysis" || input.test_type === "Stool";
  const expectNegative = screening && (!!def?.qualitative || (input.test_type !== "Serology" && numeric === null));

  const status = computeStatus({
    valueText: parsed?.text ?? text,
    numeric,
    kind: parsed?.kind ?? "text",
    reference: input.reference_value ? parseReference(input.reference_value) : null,
    sex: input.sex ?? null,
    flag,
    expectNegative,
  });
  return { numeric_value: numeric, status };
}
