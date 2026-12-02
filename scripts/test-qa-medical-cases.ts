import assert from 'node:assert/strict';
import {
  ALL_QA_MEDICAL_TEST_REPORTS,
  QA_REPORT_ALL_WITHIN_RANGE,
  QA_REPORT_ABOVE_RANGE,
  QA_REPORT_BELOW_RANGE,
  QA_REPORT_MISSING_RANGES,
  QA_REPORT_MISSING_UNITS,
  QA_REPORT_DUPLICATES,
  QA_REPORT_DIFFERENT_UNITS,
  QA_REPORT_ONE_SIDED_RANGES,
  QA_REPORT_UNREADABLE_OCR,
  QA_REPORT_QUALITATIVE,
} from '../src/data/syntheticQATestReports';
import {
  classifyParameterValue,
  convertCompatibleUnits,
  normalizeParameterName,
  parseVerifiedReferenceRange,
} from '../src/services/referenceRangeEngine';
import { compareMedicalReports } from '../src/services/reportComparisonService';
import { generateMedicalReportPdf } from '../src/services/pdfReportGenerator';

console.log('🧪 Starting MedLens AI Senior QA Medical Analysis Test Suite...\n');

// ---------------------------------------------------------------------------
// Case 1: All Within-Range Results
// ---------------------------------------------------------------------------
console.log('--- Case 1: All Within-Range Results ---');
assert.equal(QA_REPORT_ALL_WITHIN_RANGE.parameters.length, 3);
for (const param of QA_REPORT_ALL_WITHIN_RANGE.parameters) {
  const result = classifyParameterValue(param.value, param.displayValue, param.referenceRange, param.unit, param.name);
  assert.equal(result.classification, 'within_range', `${param.name} must be within_range`);
  assert.equal(result.status, 'optimal', `${param.name} status must be optimal`);
}
console.log('✅ Case 1 passed: All within-range values correctly evaluated.');

// ---------------------------------------------------------------------------
// Case 2: Above-Range Results
// ---------------------------------------------------------------------------
console.log('\n--- Case 2: Above-Range Results (Elevations & Criticals) ---');
const altParam = QA_REPORT_ABOVE_RANGE.parameters.find((p) => p.name.includes('ALT'))!;
const altRes = classifyParameterValue(altParam.value, altParam.displayValue, altParam.referenceRange, altParam.unit, altParam.name);
assert.equal(altRes.classification, 'above_range');
assert.equal(altRes.status, 'high');

const kParam = QA_REPORT_ABOVE_RANGE.parameters.find((p) => p.name.includes('Potassium'))!;
const kRes = classifyParameterValue(kParam.value, kParam.displayValue, kParam.referenceRange, kParam.unit, kParam.name);
assert.equal(kRes.classification, 'above_range');
assert.equal(kRes.status, 'critical', 'Potassium 6.4 mEq/L must trigger critical status');
assert.equal(kRes.isEmergencyAlert, true, 'Critical hyperkalemia must trigger emergency flag');
console.log('✅ Case 2 passed: Pathological elevations & critical alert thresholds verified.');

// ---------------------------------------------------------------------------
// Case 3: Below-Range Results
// ---------------------------------------------------------------------------
console.log('\n--- Case 3: Below-Range Results (Anemia & Deficiency) ---');
const hgbParam = QA_REPORT_BELOW_RANGE.parameters.find((p) => p.name.includes('Hemoglobin'))!;
const hgbRes = classifyParameterValue(hgbParam.value, hgbParam.displayValue, hgbParam.referenceRange, hgbParam.unit, hgbParam.name);
assert.equal(hgbRes.classification, 'below_range');
assert.equal(hgbRes.status, 'low');

const vitDParam = QA_REPORT_BELOW_RANGE.parameters.find((p) => p.name.includes('Vitamin D'))!;
const vitDRes = classifyParameterValue(vitDParam.value, vitDParam.displayValue, vitDParam.referenceRange, vitDParam.unit, vitDParam.name);
assert.equal(vitDRes.classification, 'below_range');
assert.equal(vitDRes.status, 'low');
console.log('✅ Case 3 passed: Sub-optimal / below-range deficiencies verified.');

// ---------------------------------------------------------------------------
// Case 4: Missing Reference Ranges (Zero Fabrication)
// ---------------------------------------------------------------------------
console.log('\n--- Case 4: Missing Reference Ranges ---');
const novelParam = QA_REPORT_MISSING_RANGES.parameters[0];
const novelRes = classifyParameterValue(novelParam.value, novelParam.displayValue, novelParam.referenceRange, novelParam.unit, novelParam.name);
assert.equal(novelRes.classification, 'unclassified', 'Missing range must yield unclassified to prevent fabrication');
assert.equal(novelRes.explanationNote.includes('zero artificial range') || novelRes.explanationNote.includes('unclassified to avoid fabrication'), true);
console.log('✅ Case 4 passed: Zero artificial range fabrication verified.');

// ---------------------------------------------------------------------------
// Case 5: Missing Measurement Units
// ---------------------------------------------------------------------------
console.log('\n--- Case 5: Missing Measurement Units ---');
const biliParam = QA_REPORT_MISSING_UNITS.parameters[0];
const biliRes = classifyParameterValue(biliParam.value, biliParam.displayValue, biliParam.referenceRange, biliParam.unit, biliParam.name);
assert.equal(biliRes.classification, 'within_range', 'Numerical boundary 0.8 in [0.2 - 1.2] matches correctly without crash');
console.log('✅ Case 5 passed: Handled missing unit string safely without NaN.');

// ---------------------------------------------------------------------------
// Case 6: Duplicate Parameters (Aliasing & Canonical Resolution)
// ---------------------------------------------------------------------------
console.log('\n--- Case 6: Duplicate Parameters & Canonical Normalization ---');
const fbsParam = QA_REPORT_DUPLICATES.parameters[0];
const fbgParam = QA_REPORT_DUPLICATES.parameters[1];
const fbsCanon = normalizeParameterName(fbsParam.name);
const fbgCanon = normalizeParameterName(fbgParam.name);
assert.equal(fbsCanon?.canonicalName, 'Fasting Blood Glucose');
assert.equal(fbgCanon?.canonicalName, 'Fasting Blood Glucose');
assert.equal(fbsCanon?.canonicalName, fbgCanon?.canonicalName, 'Aliases must normalize to same canonical biomarker');
console.log('✅ Case 6 passed: Canonical biomarker aliasing verified.');

// ---------------------------------------------------------------------------
// Case 7: Different Measurement Units (Unit Conversion Engine)
// ---------------------------------------------------------------------------
console.log('\n--- Case 7: Different Measurement Units (SI Conversion) ---');
const siGluParam = QA_REPORT_DIFFERENT_UNITS.parameters[0];
const conv = convertCompatibleUnits(siGluParam.value!, 'mmol/L', 'mg/dL', 'Fasting Blood Glucose');
assert(conv !== null, 'Conversion from mmol/L to mg/dL must succeed');
assert(Math.abs(conv.convertedValue - 93.7) < 0.2, '5.2 mmol/L must convert to ~93.7 mg/dL');
const siRes = classifyParameterValue(siGluParam.value, siGluParam.displayValue, siGluParam.referenceRange, siGluParam.unit, siGluParam.name);
assert.equal(siRes.classification, 'within_range', '5.2 mmol/L must be recognized within [70-99 mg/dL]');
console.log('✅ Case 7 passed: Deterministic unit conversion mathematically verified.');

// ---------------------------------------------------------------------------
// Case 8: One-Sided Reference Thresholds
// ---------------------------------------------------------------------------
console.log('\n--- Case 8: One-Sided Reference Thresholds ---');
const egfrParam = QA_REPORT_ONE_SIDED_RANGES.parameters[0];
const egfrRes = classifyParameterValue(egfrParam.value, egfrParam.displayValue, egfrParam.referenceRange, egfrParam.unit, egfrParam.name);
assert.equal(egfrRes.classification, 'within_range', '84 in > 60 must be within range');

const trigParam = QA_REPORT_ONE_SIDED_RANGES.parameters[1];
const trigRes = classifyParameterValue(trigParam.value, trigParam.displayValue, trigParam.referenceRange, trigParam.unit, trigParam.name);
assert.equal(trigRes.classification, 'above_range', '195 in < 150 must be above range');
console.log('✅ Case 8 passed: One-sided lower/upper threshold inequalities verified.');

// ---------------------------------------------------------------------------
// Case 9: Unreadable OCR Values
// ---------------------------------------------------------------------------
console.log('\n--- Case 9: Unreadable OCR Values ---');
const unreadableParam = QA_REPORT_UNREADABLE_OCR.parameters[0];
const unreadRes = classifyParameterValue(unreadableParam.value, unreadableParam.displayValue, unreadableParam.referenceRange, unreadableParam.unit, unreadableParam.name);
assert.equal(unreadRes.classification, 'requires_verification');
assert.equal(unreadRes.status, 'borderline');
assert.equal(unreadRes.isEmergencyAlert, false);
console.log('✅ Case 9 passed: Unreadable physical scan degraded safely without NaN.');

// ---------------------------------------------------------------------------
// Case 10: Qualitative Medical Results
// ---------------------------------------------------------------------------
console.log('\n--- Case 10: Qualitative Medical Results (Urinalysis Dipstick) ---');
const protParam = QA_REPORT_QUALITATIVE.parameters[0];
const protRes = classifyParameterValue(protParam.value, protParam.displayValue, protParam.referenceRange, protParam.unit, protParam.name);
assert.equal(protRes.classification, 'within_range', 'Negative urine protein is within range');
assert.equal(protRes.status, 'optimal');

const leukParam = QA_REPORT_QUALITATIVE.parameters[1];
const leukRes = classifyParameterValue(leukParam.value, leukParam.displayValue, leukParam.referenceRange, leukParam.unit, leukParam.name);
assert.equal(leukRes.classification, 'above_range');
assert.equal(leukRes.status, 'borderline', 'Trace leukocyte esterase is borderline elevation');

const bldParam = QA_REPORT_QUALITATIVE.parameters[2];
const bldRes = classifyParameterValue(bldParam.value, bldParam.displayValue, bldParam.referenceRange, bldParam.unit, bldParam.name);
assert.equal(bldRes.classification, 'above_range');
assert.equal(bldRes.status, 'high', 'Large 3+ hematuria is high elevation');
console.log('✅ Case 10 passed: Complete qualitative medical evaluations verified.');

// ---------------------------------------------------------------------------
// Cross-Report Comparison & PDF Export Verification of QA Cases
// ---------------------------------------------------------------------------
console.log('\n--- Integration Verification: Comparison & PDF Export of QA Reports ---');

// Compare Case 1 (baseline healthy) with Case 2 (above-range elevated)
const comparison = compareMedicalReports(QA_REPORT_ALL_WITHIN_RANGE, QA_REPORT_ABOVE_RANGE);
assert(comparison !== null, 'Comparison between QA Case 1 and Case 2 must compute cleanly');
assert.equal(comparison.earlierReport.id, QA_REPORT_ALL_WITHIN_RANGE.id);
assert.equal(comparison.laterReport.id, QA_REPORT_ABOVE_RANGE.id);

// Generate PDF for Case 10 (Qualitative Urinalysis)
const pdfResult = await generateMedicalReportPdf(QA_REPORT_QUALITATIVE, {
  exportType: 'full',
});
assert.ok(pdfResult.blob.size > 2000, `Generated PDF for QA Case 10 must be valid bytes (got ${pdfResult.blob.size})`);

console.log('✅ Integration between QA synthetic reports, comparison engine, and PDF export verified.');

console.log('\n🎉 ALL 10 QA MEDICAL ANALYSIS CASES PASSED DETERMINISTICALLY WITH 100% ACCURACY!');
process.exit(0);
