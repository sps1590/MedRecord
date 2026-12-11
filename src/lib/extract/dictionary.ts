import type { Category } from "./types";

export interface TestDefinition {
  /** Standardised name shown in the app. */
  name: string;
  category: Category;
  /** Spellings that always identify this test (case and punctuation ignored). */
  aliases: string[];
  /** Spellings that identify this test only inside a section of its own category. */
  contextAliases?: string[];
  /** Usual unit, offered when the report shows none. */
  unit?: string;
  /** Results are usually words (Negative, Nil, Yellow…). */
  qualitative?: boolean;
  /** Urine version of an ambiguous test, used in urine sections or for text results. */
  urineVariant?: string;
}

/**
 * Usual reference ranges, in each test's usual `unit`, for common numeric tests. Used only to spot
 * readings that are about ten times off (a lost decimal point) and ask the user to check them.
 */
export const TYPICAL_RANGE: Record<string, readonly [low: number, high: number]> = {
  Hemoglobin: [11, 18],
  "RBC Count": [3.5, 6.5],
  "WBC Count": [3000, 12000],
  "Platelet Count": [140000, 450000],
  Neutrophils: [40, 80],
  Lymphocytes: [20, 45],
  "Hematocrit (PCV)": [35, 55],
  MCV: [78, 100],
  MCH: [26, 34],
  MCHC: [31, 37],
  ESR: [0, 20],
  "Fasting Blood Sugar": [3.9, 6.1],
  "Random Blood Sugar": [3.9, 7.8],
  HbA1c: [4, 6],
  "Serum Creatinine": [0.5, 1.4],
  "Blood Urea": [15, 45],
  BUN: [7, 21],
  "Uric Acid": [2.5, 7.2],
  Sodium: [135, 145],
  Potassium: [3.5, 5.1],
  Chloride: [98, 107],
  Calcium: [8.5, 10.5],
  "ALT (SGPT)": [0, 45],
  "AST (SGOT)": [0, 40],
  "Alkaline Phosphatase": [40, 130],
  "Total Bilirubin": [0.2, 1.2],
  "Total Protein": [6, 8.3],
  Albumin: [3.5, 5],
  "Total Cholesterol": [0, 200],
  Triglycerides: [0, 150],
  "HDL Cholesterol": [40, 60],
  "LDL Cholesterol": [0, 130],
  TSH: [0.3, 5.5],
  "Free T4": [0.8, 1.8],
  "Free T3": [2.3, 4.2],
  CRP: [0, 5],
  Ferritin: [15, 300],
};

const T = (
  name: string,
  category: Category,
  aliases: string[],
  extra: Omit<TestDefinition, "name" | "category" | "aliases"> = {},
): TestDefinition => ({ name, category, aliases: [name, ...aliases], ...extra });

export const TEST_DEFINITIONS: TestDefinition[] = [
  // ── Hematology ─────────────────────────────────────────────
  T("Hemoglobin", "Hematology", ["haemoglobin", "hb", "hgb", "hb%", "hb (hemoglobin)", "haemoglobin (hb)", "hemoglobin (hb)", "hb conc"], { unit: "g/dL" }),
  T("RBC Count", "Hematology", ["rbc", "rbc count", "total rbc", "total rbc count", "red blood cell count", "red blood cells", "red cell count", "rbc's", "erythrocyte count", "erythrocytes", "r.b.c"], { unit: "million/µL" }),
  T("WBC Count", "Hematology", ["wbc", "wbc count", "total wbc", "total wbc count", "white blood cell count", "white blood cells", "white cell count", "total leucocyte count", "total leukocyte count", "tlc", "leucocyte count", "leukocyte count", "total count of wbc", "w.b.c"], { unit: "/µL" }),
  T("Neutrophils", "Hematology", ["neutrophil", "neutrophils %", "polymorphs", "polymorph", "segmented neutrophils", "neut", "neu", "neutrophils (n)"], { unit: "%" }),
  T("Lymphocytes", "Hematology", ["lymphocyte", "lymph", "lym", "lymphocytes (l)"], { unit: "%" }),
  T("Monocytes", "Hematology", ["monocyte", "mono", "monocytes (m)"], { unit: "%" }),
  T("Eosinophils", "Hematology", ["eosinophil", "eos", "eosino", "eosinophils (e)"], { unit: "%" }),
  T("Basophils", "Hematology", ["basophil", "baso", "basophils (b)"], { unit: "%" }),
  T("Absolute Neutrophil Count", "Hematology", ["anc", "absolute neutrophils", "neutrophils absolute", "abs neutrophils"], { unit: "/µL" }),
  T("Absolute Lymphocyte Count", "Hematology", ["alc", "absolute lymphocytes", "lymphocytes absolute", "abs lymphocytes"], { unit: "/µL" }),
  T("Absolute Eosinophil Count", "Hematology", ["aec", "total eosinophil count", "absolute eosinophils", "tec"], { unit: "/µL" }),
  T("Platelet Count", "Hematology", ["platelets", "platelet", "plt", "platelet count (plt)", "thrombocyte count", "thrombocytes", "total platelet count", "platelet count total"], { unit: "/µL" }),
  T("Hematocrit (PCV)", "Hematology", ["hematocrit", "haematocrit", "hct", "pcv", "packed cell volume", "hct (pcv)", "pcv (hct)"], { unit: "%" }),
  T("MCV", "Hematology", ["mean corpuscular volume", "mean cell volume", "m.c.v"], { unit: "fL" }),
  T("MCH", "Hematology", ["mean corpuscular hemoglobin", "mean corpuscular haemoglobin", "mean cell hemoglobin", "mean cell haemoglobin", "m.c.h"], { unit: "pg" }),
  T("MCHC", "Hematology", ["mean corpuscular hemoglobin concentration", "mean corpuscular haemoglobin concentration", "mean cell hemoglobin concentration", "m.c.h.c"], { unit: "g/dL" }),
  T("RDW-CV", "Hematology", ["rdw", "rdw cv", "rdw-cv", "red cell distribution width", "red cell distribution width cv", "rdw (cv)"], { unit: "%" }),
  T("RDW-SD", "Hematology", ["rdw sd", "rdw (sd)", "red cell distribution width sd"], { unit: "fL" }),
  T("MPV", "Hematology", ["mean platelet volume"], { unit: "fL" }),
  T("PDW", "Hematology", ["platelet distribution width"], { unit: "fL" }),
  T("Plateletcrit (PCT)", "Hematology", ["plateletcrit", "pct"], { unit: "%" }),
  T("ESR", "Hematology", ["erythrocyte sedimentation rate", "e.s.r", "esr (westergren)", "esr westergren", "esr 1st hour", "esr (1st hour)"], { unit: "mm/1st hr" }),
  T("Reticulocyte Count", "Hematology", ["reticulocytes", "retic count", "reticulocyte"], { unit: "%" }),
  T("Blood Group", "Hematology", ["abo grouping", "abo group", "blood group & rh", "blood group and rh", "blood grouping", "blood group (abo)", "abo & rh", "abo and rh typing"], { qualitative: true }),
  T("Rh Factor", "Hematology", ["rh typing", "rh (d)", "rh type", "rh"], { qualitative: true }),

  // ── Coagulation ────────────────────────────────────────────
  T("Prothrombin Time", "Coagulation", ["pt", "prothrombin time (pt)", "pt (patient)", "pt patient", "p.t"], { unit: "sec" }),
  T("INR", "Coagulation", ["international normalized ratio", "international normalised ratio", "pt inr", "i.n.r"]),
  T("APTT", "Coagulation", ["aptt (patient)", "activated partial thromboplastin time", "ptt", "a.p.t.t"], { unit: "sec" }),
  T("Bleeding Time", "Coagulation", ["bt", "b.t"], { unit: "min" }),
  T("Clotting Time", "Coagulation", ["ct", "c.t", "coagulation time"], { unit: "min" }),
  T("D-Dimer", "Coagulation", ["d dimer", "ddimer"], { unit: "µg/mL FEU" }),
  T("Fibrinogen", "Coagulation", ["plasma fibrinogen"], { unit: "mg/dL" }),

  // ── Diabetes ───────────────────────────────────────────────
  T("Fasting Blood Sugar", "Diabetes", ["fbs", "fasting blood glucose", "fbg", "blood glucose fasting", "blood glucose (fasting)", "blood sugar fasting", "blood sugar (fasting)", "glucose fasting", "glucose (fasting)", "fasting glucose", "plasma glucose fasting", "plasma glucose (fasting)", "fasting plasma glucose", "fpg", "fasting sugar", "s glucose fasting", "serum glucose fasting"], { unit: "mmol/L" }),
  T("Random Blood Sugar", "Diabetes", ["rbs", "random blood glucose", "blood glucose random", "blood glucose (random)", "blood sugar random", "blood sugar (random)", "glucose random", "glucose (random)", "random glucose", "rbg", "plasma glucose random", "plasma glucose (random)"], { unit: "mmol/L" }),
  T("Blood Sugar 2h After Breakfast", "Diabetes", ["2 hours after breakfast", "2 hrs after breakfast", "2 hrs abf", "2hrs abf", "2hr abf", "2 hr abf", "2h abf", "abf", "blood sugar 2 hrs abf", "blood sugar 2hrs abf", "blood sugar (2 hrs abf)", "blood glucose 2 hrs abf", "blood glucose 2 hours after breakfast", "post prandial blood sugar", "post prandial blood glucose", "post prandial glucose", "postprandial blood sugar", "ppbs", "pp blood sugar", "blood sugar pp", "glucose pp", "2 hours pp", "2 hrs pp"], { unit: "mmol/L" }),
  T("OGTT 2 Hours", "Diabetes", ["2 hrs after 75 gm glucose", "2 hrs after 75 g glucose", "2 hours after 75 g glucose", "2 hours after 75gm glucose", "2 hrs after 75gm glucose", "ogtt 2 hours", "ogtt 2 hrs", "ogtt (2 hours)", "blood sugar 2 hrs after 75 gm glucose"], { unit: "mmol/L" }),
  T("HbA1c", "Diabetes", ["hb a1c", "hba1c", "glycated hemoglobin", "glycated haemoglobin", "glycosylated hemoglobin", "glycosylated haemoglobin", "glycated hb", "a1c", "hba1c (glycated hemoglobin)"], { unit: "%" }),
  T("Estimated Average Glucose", "Diabetes", ["eag", "estimated average glucose (eag)", "mean blood glucose", "average glucose"], { unit: "mg/dL" }),
  T("Blood Glucose", "Diabetes", ["glucose", "blood glucose", "blood sugar", "plasma glucose", "serum glucose", "s glucose", "sugar"], { unit: "mmol/L", urineVariant: "Urine Sugar" }),

  // ── Kidney function ───────────────────────────────────────
  T("Serum Creatinine", "Kidney Function", ["creatinine", "s creatinine", "creatinine serum", "serum creatinine", "s cr", "sr creatinine", "creatinine (serum)", "s.creatinine", "creat"], { unit: "mg/dL" }),
  T("Blood Urea", "Kidney Function", ["urea", "serum urea", "s urea", "blood urea", "urea (serum)"], { unit: "mg/dL" }),
  T("BUN", "Kidney Function", ["blood urea nitrogen", "urea nitrogen", "b.u.n", "bun (blood urea nitrogen)"], { unit: "mg/dL" }),
  T("Uric Acid", "Kidney Function", ["serum uric acid", "s uric acid", "uric acid (serum)", "s.uric acid"], { unit: "mg/dL" }),
  T("eGFR", "Kidney Function", ["estimated gfr", "gfr", "egfr (ckd epi)", "egfr (ckd-epi)", "estimated glomerular filtration rate", "egfr ckd epi"], { unit: "mL/min/1.73m²" }),
  T("Creatinine Clearance", "Kidney Function", ["creatinine clearance rate"], { unit: "mL/min" }),
  T("Urine Albumin/Creatinine Ratio", "Kidney Function", ["acr", "urine acr", "uacr", "albumin creatinine ratio", "albumin/creatinine ratio", "urine albumin creatinine ratio", "microalbumin creatinine ratio", "microalbumin/creatinine ratio", "urine microalbumin creatinine ratio"], { unit: "mg/g" }),
  T("Urine Microalbumin", "Kidney Function", ["microalbumin", "urine microalbumin", "micro albumin", "microalbuminuria"], { unit: "mg/L" }),
  T("BUN/Creatinine Ratio", "Kidney Function", ["bun creatinine ratio", "bun/creatinine ratio", "bun:creatinine ratio", "urea creatinine ratio"]),

  // ── Electrolytes & minerals ────────────────────────────────
  T("Sodium", "Electrolytes", ["na", "na+", "serum sodium", "s sodium", "sodium (na+)", "sodium (na)", "s.sodium"], { unit: "mmol/L" }),
  T("Potassium", "Electrolytes", ["k", "k+", "serum potassium", "s potassium", "potassium (k+)", "potassium (k)", "s.potassium"], { unit: "mmol/L" }),
  T("Chloride", "Electrolytes", ["cl", "cl-", "serum chloride", "s chloride", "chloride (cl-)", "chloride (cl)", "s.chloride"], { unit: "mmol/L" }),
  T("Bicarbonate", "Electrolytes", ["hco3", "tco2", "total co2", "bicarbonate (tco2)", "bicarbonate (hco3)", "serum bicarbonate", "co2", "hco3-"], { unit: "mmol/L" }),
  T("Calcium", "Electrolytes", ["serum calcium", "s calcium", "ca", "total calcium", "calcium (total)", "s.calcium", "ca++", "calcium total"], { unit: "mg/dL" }),
  T("Ionized Calcium", "Electrolytes", ["ionised calcium", "ica", "ionized ca", "calcium ionized", "calcium ionised"], { unit: "mmol/L" }),
  T("Phosphate", "Electrolytes", ["phosphorus", "inorganic phosphorus", "serum phosphate", "serum phosphorus", "s phosphate", "phosphorous", "inorganic phosphate"], { unit: "mg/dL" }),
  T("Magnesium", "Electrolytes", ["serum magnesium", "s magnesium", "mg++", "s.magnesium"], { unit: "mg/dL" }),

  // ── Liver function ────────────────────────────────────────
  T("ALT (SGPT)", "Liver Function", ["sgpt", "alt", "sgpt (alt)", "alt/sgpt", "sgpt/alt", "alanine aminotransferase", "alanine transaminase", "s gpt", "serum sgpt", "s.g.p.t", "alt (alanine aminotransferase)"], { unit: "U/L" }),
  T("AST (SGOT)", "Liver Function", ["sgot", "ast", "sgot (ast)", "ast/sgot", "sgot/ast", "aspartate aminotransferase", "aspartate transaminase", "serum sgot", "s.g.o.t", "ast (aspartate aminotransferase)"], { unit: "U/L" }),
  T("Alkaline Phosphatase", "Liver Function", ["alp", "s alkaline phosphatase", "serum alkaline phosphatase", "alk phos", "alkaline phosphatase (alp)", "alk phosphatase"], { unit: "U/L" }),
  T("GGT", "Liver Function", ["gamma gt", "gamma glutamyl transferase", "ggtp", "gamma glutamyl transpeptidase", "γgt", "γ gt", "gamma-glutamyl transferase", "s ggt"], { unit: "U/L" }),
  T("Total Bilirubin", "Liver Function", ["bilirubin total", "s bilirubin", "serum bilirubin", "bilirubin (total)", "bilirubin", "t bilirubin", "s bilirubin (total)", "serum bilirubin (total)", "total serum bilirubin", "s.bilirubin"], { unit: "mg/dL", urineVariant: "Urine Bilirubin" }),
  T("Direct Bilirubin", "Liver Function", ["bilirubin direct", "conjugated bilirubin", "bilirubin (direct)", "d bilirubin", "bilirubin conjugated"], { unit: "mg/dL" }),
  T("Indirect Bilirubin", "Liver Function", ["bilirubin indirect", "unconjugated bilirubin", "bilirubin (indirect)", "bilirubin unconjugated"], { unit: "mg/dL" }),
  T("Total Protein", "Liver Function", ["serum total protein", "protein total", "s total protein", "total proteins", "s protein", "serum protein", "protein (total)"], { unit: "g/dL", urineVariant: "Urine Protein (Albumin)" }),
  T("Albumin", "Liver Function", ["serum albumin", "s albumin", "albumin (serum)", "s.albumin"], { unit: "g/dL", urineVariant: "Urine Protein (Albumin)" }),
  T("Globulin", "Liver Function", ["serum globulin", "s globulin"], { unit: "g/dL" }),
  T("A/G Ratio", "Liver Function", ["ag ratio", "a:g ratio", "albumin/globulin ratio", "albumin globulin ratio", "a g ratio", "alb/glob ratio"]),
  T("LDH", "Biochemistry", ["lactate dehydrogenase", "ldh (lactate dehydrogenase)", "s ldh", "ld"], { unit: "U/L" }),

  // ── Lipid profile ─────────────────────────────────────────
  T("Total Cholesterol", "Lipid Profile", ["cholesterol total", "cholesterol", "serum cholesterol", "s cholesterol", "cholesterol (total)", "t cholesterol", "tc", "total cholesterol (tc)", "s.cholesterol", "cholesterol-total"], { unit: "mg/dL" }),
  T("Triglycerides", "Lipid Profile", ["triglyceride", "tg", "s triglyceride", "serum triglycerides", "serum triglyceride", "tgl", "triglycerides (tg)", "s.triglyceride"], { unit: "mg/dL" }),
  T("HDL Cholesterol", "Lipid Profile", ["hdl", "hdl-c", "hdl c", "high density lipoprotein", "cholesterol hdl", "hdl cholesterol (direct)", "hdl (direct)", "high density lipoprotein cholesterol", "cholesterol-hdl"], { unit: "mg/dL" }),
  T("LDL Cholesterol", "Lipid Profile", ["ldl", "ldl-c", "ldl c", "low density lipoprotein", "cholesterol ldl", "ldl (direct)", "ldl (calculated)", "ldl cholesterol (direct)", "ldl cholesterol (calculated)", "low density lipoprotein cholesterol", "cholesterol-ldl"], { unit: "mg/dL" }),
  T("VLDL Cholesterol", "Lipid Profile", ["vldl", "vldl-c", "very low density lipoprotein", "cholesterol vldl"], { unit: "mg/dL" }),
  T("Total Cholesterol/HDL Ratio", "Lipid Profile", ["total cholesterol/hdl ratio", "total cholesterol hdl ratio", "chol/hdl ratio", "cholesterol/hdl ratio", "cholesterol hdl ratio", "tc/hdl ratio", "tc hdl ratio", "tc:hdl ratio", "chol hdl ratio"]),
  T("LDL/HDL Ratio", "Lipid Profile", ["ldl hdl ratio", "ldl:hdl ratio"]),
  T("Non-HDL Cholesterol", "Lipid Profile", ["non hdl cholesterol", "non-hdl", "non hdl", "non hdl c"], { unit: "mg/dL" }),

  // ── Thyroid ───────────────────────────────────────────────
  T("TSH", "Thyroid", ["thyroid stimulating hormone", "s tsh", "tsh (ultrasensitive)", "ultrasensitive tsh", "us tsh", "tsh 3rd generation", "serum tsh", "tsh (3rd generation)"], { unit: "µIU/mL" }),
  T("Free T4", "Thyroid", ["ft4", "free thyroxine", "f t4", "free t4 (ft4)", "ft4 (free t4)"], { unit: "ng/dL" }),
  T("Free T3", "Thyroid", ["ft3", "free triiodothyronine", "f t3", "free t3 (ft3)", "ft3 (free t3)"], { unit: "pg/mL" }),
  T("Total T4", "Thyroid", ["t4", "thyroxine", "total thyroxine", "t4 (thyroxine)", "thyroxine (t4)"], { unit: "µg/dL" }),
  T("Total T3", "Thyroid", ["t3", "triiodothyronine", "total triiodothyronine", "t3 (triiodothyronine)", "triiodothyronine (t3)"], { unit: "ng/dL" }),
  T("Anti-TPO", "Thyroid", ["anti tpo", "tpo antibody", "anti thyroid peroxidase", "anti tpo antibody", "thyroid peroxidase antibody"], { unit: "IU/mL" }),

  // ── Cardiac ───────────────────────────────────────────────
  T("Troponin I", "Cardiac", ["trop i", "ctni", "troponin-i", "hs troponin i", "hs-troponin i", "cardiac troponin i", "trop-i", "hs ctni"], { unit: "ng/mL" }),
  T("Troponin T", "Cardiac", ["trop t", "troponin-t", "hs troponin t", "ctnt", "trop-t"], { unit: "ng/mL" }),
  T("CK-MB", "Cardiac", ["ck mb", "ckmb", "cpk mb", "cpk-mb", "creatine kinase mb"], { unit: "U/L" }),
  T("CPK", "Cardiac", ["ck", "creatine kinase", "creatine phosphokinase", "total cpk", "cpk total", "ck total"], { unit: "U/L" }),
  T("NT-proBNP", "Cardiac", ["nt probnp", "ntprobnp", "nt pro bnp"], { unit: "pg/mL" }),
  T("BNP", "Cardiac", ["b type natriuretic peptide", "brain natriuretic peptide"], { unit: "pg/mL" }),
  T("hs-CRP", "Cardiac", ["hs crp", "hscrp", "high sensitivity crp", "high sensitive crp", "hs c reactive protein", "high sensitivity c reactive protein"], { unit: "mg/L" }),
  T("Homocysteine", "Cardiac", ["serum homocysteine", "plasma homocysteine"], { unit: "µmol/L" }),

  // ── Serology / infection ──────────────────────────────────
  T("HBsAg", "Serology", ["hbs ag", "hepatitis b surface antigen", "hbsag (elisa)", "hbsag (ict)", "hbsag screening", "hbs antigen"], { qualitative: true }),
  T("Anti-HCV", "Serology", ["anti hcv", "hcv antibody", "hcv ab", "anti hcv antibody", "hepatitis c antibody"], { qualitative: true }),
  T("HIV I & II", "Serology", ["hiv", "hiv 1 & 2", "hiv i & ii", "hiv 1/2", "anti hiv", "hiv 1 and 2", "hiv i and ii", "hiv antibody", "hiv (1+2)"], { qualitative: true }),
  T("VDRL", "Serology", ["rpr", "vdrl test"], { qualitative: true }),
  T("TPHA", "Serology", ["tpha test"], { qualitative: true }),
  T("Dengue NS1 Antigen", "Serology", ["dengue ns1", "ns1 antigen", "ns1 ag", "dengue ns1 ag", "dengue ns1 antigen", "ns1", "dengue ns-1"], { qualitative: true }),
  T("Dengue IgM", "Serology", ["dengue antibody igm", "anti dengue igm", "dengue igm antibody"], { qualitative: true }),
  T("Dengue IgG", "Serology", ["dengue antibody igg", "anti dengue igg", "dengue igg antibody"], { qualitative: true }),
  T("Widal S. Typhi O", "Serology", ["s typhi o", "salmonella typhi o", "typhi o", "s. typhi 'o'", "typhi 'o'", "s typhi (o)", "typhi (o)"], { qualitative: true }),
  T("Widal S. Typhi H", "Serology", ["s typhi h", "salmonella typhi h", "typhi h", "s. typhi 'h'", "typhi 'h'", "s typhi (h)", "typhi (h)"], { qualitative: true }),
  T("Widal S. Paratyphi AH", "Serology", ["s paratyphi ah", "paratyphi ah", "paratyphi a h", "s paratyphi a (h)", "paratyphi a (h)", "s paratyphi a h"], { qualitative: true }),
  T("Widal S. Paratyphi BH", "Serology", ["s paratyphi bh", "paratyphi bh", "paratyphi b h", "s paratyphi b (h)", "paratyphi b (h)", "s paratyphi b h"], { qualitative: true }),
  T("Typhidot IgM", "Serology", ["typhidot", "typhi dot igm", "typhidot (igm)"], { qualitative: true }),
  T("Malaria Antigen (ICT)", "Serology", ["malaria ict", "ict for malaria", "malaria antigen", "ict malaria", "mp ict", "malaria rapid test", "ict for mp"], { qualitative: true }),
  T("Malaria Parasite (MP)", "Serology", ["malaria parasite", "malarial parasite", "mp", "m.p", "malaria parasite (mp)", "mp (malaria parasite)"], { qualitative: true }),
  T("H. pylori Antibody", "Serology", ["h pylori", "helicobacter pylori", "h pylori antibody", "h. pylori igg", "anti h pylori"], { qualitative: true }),

  // ── Immunology / inflammation ─────────────────────────────
  T("CRP", "Immunology", ["c reactive protein", "c-reactive protein", "crp (quantitative)", "crp quantitative", "s crp", "serum crp"], { unit: "mg/L" }),
  T("ASO Titre", "Immunology", ["aso", "aso titer", "anti streptolysin o", "asot", "anti-streptolysin o titre"], { unit: "IU/mL" }),
  T("RA Factor", "Immunology", ["ra test", "rheumatoid factor", "rf", "r.a factor", "ra factor (quantitative)"], { unit: "IU/mL" }),
  T("Anti-CCP", "Immunology", ["anti ccp", "anti ccp antibody", "anti cyclic citrullinated peptide"], { unit: "U/mL" }),
  T("ANA", "Immunology", ["antinuclear antibody", "anti nuclear antibody", "ana (ifa)"], { qualitative: true }),
  T("IgE", "Immunology", ["total ige", "serum ige", "ige total"], { unit: "IU/mL" }),

  // ── Vitamins & minerals ───────────────────────────────────
  T("Vitamin D (25-OH)", "Vitamins & Minerals", ["vitamin d", "25 oh vitamin d", "25-oh vitamin d", "25 hydroxy vitamin d", "25-hydroxy vitamin d", "vit d", "vitamin d3", "vitamin d total", "25(oh)d", "25 (oh) vitamin d", "25 oh d", "vitamin d (25 oh)", "total vitamin d", "vit d3"], { unit: "ng/mL" }),
  T("Vitamin B12", "Vitamins & Minerals", ["vit b12", "b12", "cobalamin", "cyanocobalamin", "serum vitamin b12", "vitamin b 12"], { unit: "pg/mL" }),
  T("Folate", "Vitamins & Minerals", ["folic acid", "serum folate", "folate (serum)"], { unit: "ng/mL" }),
  T("Serum Iron", "Vitamins & Minerals", ["iron", "s iron", "fe", "serum iron (fe)", "iron (serum)"], { unit: "µg/dL" }),
  T("TIBC", "Vitamins & Minerals", ["total iron binding capacity", "t.i.b.c"], { unit: "µg/dL" }),
  T("Ferritin", "Vitamins & Minerals", ["serum ferritin", "s ferritin", "s.ferritin"], { unit: "ng/mL" }),
  T("Transferrin Saturation", "Vitamins & Minerals", ["tsat", "% saturation", "iron saturation", "transferrin saturation %", "% transferrin saturation"], { unit: "%" }),
  T("Zinc", "Vitamins & Minerals", ["serum zinc", "s zinc"], { unit: "µg/dL" }),

  // ── Hormones ──────────────────────────────────────────────
  T("Prolactin", "Hormones", ["prl", "s prolactin", "serum prolactin"], { unit: "ng/mL" }),
  T("Testosterone", "Hormones", ["total testosterone", "serum testosterone", "testosterone total"], { unit: "ng/dL" }),
  T("Estradiol (E2)", "Hormones", ["estradiol", "oestradiol", "e2", "estradiol e2"], { unit: "pg/mL" }),
  T("LH", "Hormones", ["luteinizing hormone", "luteinising hormone", "s lh"], { unit: "mIU/mL" }),
  T("FSH", "Hormones", ["follicle stimulating hormone", "s fsh"], { unit: "mIU/mL" }),
  T("Progesterone", "Hormones", ["serum progesterone"], { unit: "ng/mL" }),
  T("Beta hCG", "Hormones", ["β hcg", "b hcg", "hcg", "serum beta hcg", "beta-hcg", "s beta hcg", "βhcg", "total beta hcg"], { unit: "mIU/mL" }),
  T("Cortisol", "Hormones", ["s cortisol", "serum cortisol", "morning cortisol", "cortisol (am)", "cortisol am"], { unit: "µg/dL" }),
  T("PTH", "Hormones", ["parathyroid hormone", "intact pth", "ipth", "pth (intact)"], { unit: "pg/mL" }),
  T("Insulin", "Hormones", ["fasting insulin", "s insulin", "serum insulin", "insulin (fasting)"], { unit: "µIU/mL" }),
  T("AMH", "Hormones", ["anti mullerian hormone", "anti-mullerian hormone", "anti müllerian hormone"], { unit: "ng/mL" }),

  // ── Tumour markers ────────────────────────────────────────
  T("PSA (Total)", "Tumor Markers", ["psa", "total psa", "psa total", "prostate specific antigen", "t psa", "tpsa"], { unit: "ng/mL" }),
  T("Free PSA", "Tumor Markers", ["fpsa", "f psa", "psa free"], { unit: "ng/mL" }),
  T("CEA", "Tumor Markers", ["carcinoembryonic antigen", "carcino embryonic antigen"], { unit: "ng/mL" }),
  T("CA-125", "Tumor Markers", ["ca 125", "ca125"], { unit: "U/mL" }),
  T("CA 19-9", "Tumor Markers", ["ca 19 9", "ca19-9", "ca 199"], { unit: "U/mL" }),
  T("CA 15-3", "Tumor Markers", ["ca 15 3", "ca15-3", "ca 153"], { unit: "U/mL" }),
  T("AFP", "Tumor Markers", ["alpha fetoprotein", "alpha feto protein", "alpha-fetoprotein"], { unit: "ng/mL" }),

  // ── Pancreatic ────────────────────────────────────────────
  T("Amylase", "Pancreatic", ["serum amylase", "s amylase", "s.amylase"], { unit: "U/L" }),
  T("Lipase", "Pancreatic", ["serum lipase", "s lipase", "s.lipase"], { unit: "U/L" }),

  // ── Urinalysis ────────────────────────────────────────────
  T("Urine Colour", "Urinalysis", ["urine color"], { qualitative: true, contextAliases: ["colour", "color"] }),
  T("Urine Appearance", "Urinalysis", ["urine appearance"], { qualitative: true, contextAliases: ["appearance", "clarity", "transparency", "turbidity"] }),
  T("Urine Specific Gravity", "Urinalysis", ["specific gravity", "sp gravity", "sp gr", "sp. gravity", "urine sp gravity", "s.g"]),
  T("Urine pH", "Urinalysis", ["urine reaction"], { contextAliases: ["ph", "reaction", "reaction (ph)", "reaction ph"] }),
  T("Urine Protein (Albumin)", "Urinalysis", ["urine albumin", "urine protein", "albumin (urine)", "protein (urine)", "urinary protein"], { qualitative: true, contextAliases: ["albumin", "protein", "proteins"] }),
  T("Urine Sugar", "Urinalysis", ["urine glucose", "urine sugar", "sugar (urine)", "glucose (urine)", "reducing substance", "reducing substances"], { qualitative: true, contextAliases: ["sugar", "glucose"] }),
  T("Urine Ketones", "Urinalysis", ["ketone bodies", "urine ketone", "urine ketones", "acetone"], { qualitative: true, contextAliases: ["ketone", "ketones"] }),
  T("Urine Bilirubin", "Urinalysis", ["bilirubin (urine)", "urine bilirubin", "bile pigment", "bile pigments", "bile salt", "bile salts"], { qualitative: true, contextAliases: ["bilirubin"] }),
  T("Urobilinogen", "Urinalysis", ["urine urobilinogen"], { qualitative: true }),
  T("Nitrite", "Urinalysis", ["urine nitrite", "nitrites"], { qualitative: true }),
  T("Leukocyte Esterase", "Urinalysis", ["leucocyte esterase", "leukocyte esterase"], { qualitative: true, contextAliases: ["leukocytes", "leucocytes"] }),
  T("Urine Blood", "Urinalysis", ["blood (urine)", "urine blood", "haemoglobin (urine)"], { qualitative: true, contextAliases: ["blood", "occult blood"] }),
  T("Pus Cells", "Urinalysis", ["pus cell", "pus cells (wbc)", "pus cells/hpf", "wbc (pus cells)", "pus"], { unit: "/HPF", contextAliases: ["wbc", "wbcs", "leucocyte", "white blood cells"] }),
  T("Urine RBC", "Urinalysis", ["rbc (urine)", "red blood cells (urine)"], { unit: "/HPF", contextAliases: ["rbc", "rbcs", "rbc's", "red blood cells", "red blood cell", "erythrocytes"] }),
  T("Epithelial Cells", "Urinalysis", ["epithelial cell", "epith cells", "epithelial cells (squamous)", "squamous epithelial cells"], { unit: "/HPF" }),
  T("Casts", "Urinalysis", [], { qualitative: true, contextAliases: ["cast", "casts"] }),
  T("Crystals", "Urinalysis", ["calcium oxalate", "calcium oxalate crystals", "amorphous", "amorphous phosphate", "amorphous urate", "triple phosphate"], { qualitative: true, contextAliases: ["crystal", "crystals"] }),
  T("Bacteria", "Urinalysis", [], { qualitative: true, contextAliases: ["bacteria"] }),
  T("Yeast Cells", "Urinalysis", ["yeast cell", "budding yeast"], { qualitative: true, contextAliases: ["yeast", "fungi"] }),
  T("Mucus Threads", "Urinalysis", ["mucous threads", "mucus thread"], { qualitative: true, contextAliases: ["mucus", "mucous"] }),

  // ── Stool ─────────────────────────────────────────────────
  T("Stool Occult Blood", "Stool", ["fobt", "stool for occult blood", "occult blood test (obt)", "fecal occult blood"], { qualitative: true, contextAliases: ["occult blood", "obt"] }),
  T("Ova", "Stool", ["helminthic ova", "ova of helminth"], { qualitative: true, contextAliases: ["ova"] }),
  T("Cysts", "Stool", ["protozoal cysts", "cyst of protozoa"], { qualitative: true, contextAliases: ["cyst", "cysts"] }),
  T("Stool Consistency", "Stool", [], { qualitative: true, contextAliases: ["consistency"] }),
];

export const TEST_BY_NAME = new Map(TEST_DEFINITIONS.map((t) => [t.name, t]));

const looseKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9%+]+/g, " ").trim();

const TEST_BY_ALIAS = new Map<string, TestDefinition>();
for (const def of TEST_DEFINITIONS) {
  for (const alias of def.aliases) {
    const key = looseKey(alias);
    if (key && !TEST_BY_ALIAS.has(key)) TEST_BY_ALIAS.set(key, def);
  }
}

/** The test a typed name stands for, by its standard name or any usual spelling ("SGPT", "Hb", "Vitamin D"). */
export function findTestByName(name: string): TestDefinition | undefined {
  return TEST_BY_NAME.get(name.trim()) ?? TEST_BY_ALIAS.get(looseKey(name));
}

/** Names offered as suggestions in the editor. */
export const KNOWN_TEST_NAMES = TEST_DEFINITIONS.map((t) => t.name).sort((a, b) =>
  a.localeCompare(b),
);
