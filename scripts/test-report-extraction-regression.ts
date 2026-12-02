import { extractMedicalParametersFromText } from '../src/services/medicalParameterExtractor';

const sampleText = `--- Page 1 ---
BIOANALYTICS DIAGNOSTIC REFERENCE LABORATORY
Laboratory: BioAnalytics Diagnostic Core
Patient: Demo Patient 001
Age: 35 years
Sex: Male
Report ID: DEMO-001
Collection Date: 26 November 2026
Test Name   Result   Units   Reference Range
COMPREHENSIVE METABOLIC PANEL
Alanine Aminotransferase (ALT)   58   U/L   7 - 56   H
Aspartate Aminotransferase (AST)   42   U/L   10 - 40   H
Alkaline Phosphatase (ALP)   88   U/L   44 - 147
Total Bilirubin   0.9   mg/dL   0.1 - 1.2
Serum Albumin   4.4   g/dL   3.5 - 5.5
Serum Creatinine   0.9   mg/dL   0.7 - 1.3
Blood Urea Nitrogen (BUN)   14   mg/dL   7 - 20
Estimated GFR   78   mL/min/1.73m2   > 60
Serum Sodium   139   mEq/L   135 - 145
Serum Potassium   4.3   mEq/L   3.5 - 5.0
Serum Calcium   9.4   mg/dL   8.5 - 10.2
--- Page 2 ---
LIPID PROFILE & COMPLETE BLOOD COUNT
Total Cholesterol   214   mg/dL   < 200   H
LDL Cholesterol   144   mg/dL   < 100   H
HDL Cholesterol   42   mg/dL   > 40
Serum Triglycerides   180   mg/dL   < 150   H
Fasting Blood Glucose   104   mg/dL   70 - 99   H
Hemoglobin A1c   5.9   %   < 5.7   H
White Blood Cell Count   6.8   10^3/uL   4.5 - 11.0
Hemoglobin   14.8   g/dL   13.5 - 17.5
Hematocrit   44.2   %   38.8 - 50.0
Thyroid-Stimulating Hormone (TSH)   2.15   uIU/mL   0.45 - 4.5
Vitamin D (25-OH)   26.4   ng/mL   30 - 100   L`;

const res = extractMedicalParametersFromText(sampleText, 'pdf_embedded', 'demo_report.pdf');
const checks = [
  ['totalCount === 22', res.totalCount === 22, res.totalCount],
  ['reportDate === 2026-11-26', res.reportDate === '2026-11-26', res.reportDate],
  ['patientReference === Demo Patient 001', res.patientReference === 'Demo Patient 001', res.patientReference],
  ['patientAge === 35 years', res.patientAge === '35 years', res.patientAge],
  ['patientSex === Male', res.patientSex === 'Male', res.patientSex],
  ['sourceReportId === DEMO-001', res.sourceReportId === 'DEMO-001', res.sourceReportId],
  ['No phantom Serum Magnesium from mg/dL', !res.parameters.some((p) => p.name === 'Serum Magnesium'), 'ok'],
];

let failed = 0;
for (const [label, ok, val] of checks) {
  if (ok) console.log(`✅ [PASS] ${label} (${val})`);
  else { console.error(`❌ [FAIL] ${label} (got: ${val})`); failed++; }
}
process.exit(failed ? 1 : 0);
