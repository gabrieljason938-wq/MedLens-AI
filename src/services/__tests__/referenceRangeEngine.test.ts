/**
 * Automated Verification Test Suite for MedLens AI Reference Range Comparison Engine
 * Tests deterministic classifications, unit conversions, qualitative evaluations,
 * and name normalizations across all 9 supported laboratory categories.
 */

import {
  classifyParameterValue,
  convertCompatibleUnits,
  normalizeParameterName,
  parseVerifiedReferenceRange,
  summarizeClassifications,
} from '../referenceRangeEngine';
import type { LabParameter } from '../../types/medical';

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  expected: any;
  actual: any;
}

export function runReferenceRangeTestSuite(): {
  total: number;
  passed: number;
  failed: number;
  results: TestResult[];
} {
  const results: TestResult[] = [];

  function assertEqual(suite: string, testName: string, actual: any, expected: any) {
    const passed = JSON.stringify(actual) === JSON.stringify(expected);
    results.push({ suite, testName, passed, expected, actual });
  }

  // =========================================================================
  // Test Suite 1: Normal Values (Within Reference Range)
  // =========================================================================
  {
    // Sodium in normal range [135 - 145]
    const res1 = classifyParameterValue(140, '140', '135 - 145', 'mEq/L', 'Serum Sodium');
    assertEqual('Normal Values', 'Sodium 140 mEq/L within [135 - 145]', res1.classification, 'within_range');
    assertEqual('Normal Values', 'Sodium status is optimal', res1.status, 'optimal');
    assertEqual('Normal Values', 'Sodium non-emergency', res1.isEmergencyAlert, false);

    // Fasting Glucose in normal range [70 - 99]
    const res2 = classifyParameterValue(88, '88', '70 - 99', 'mg/dL', 'Fasting Blood Glucose');
    assertEqual('Normal Values', 'Glucose 88 mg/dL within [70 - 99]', res2.classification, 'within_range');

    // Albumin in normal range [3.5 - 5.5]
    const res3 = classifyParameterValue(4.4, '4.4', '3.5 - 5.5', 'g/dL', 'Serum Albumin');
    assertEqual('Normal Values', 'Albumin 4.4 g/dL within [3.5 - 5.5]', res3.classification, 'within_range');

    // One-sided lower limit (eGFR > 60)
    const res4 = classifyParameterValue(82, '82', '> 60 mL/min/1.73m²', 'mL/min/1.73m²', 'Estimated GFR');
    assertEqual('Normal Values', 'eGFR 82 in > 60 is within range', res4.classification, 'within_range');

    // One-sided upper limit (Total Cholesterol < 200)
    const res5 = classifyParameterValue(175, '175', '< 200 mg/dL', 'mg/dL', 'Total Cholesterol');
    assertEqual('Normal Values', 'Cholesterol 175 in < 200 is within range', res5.classification, 'within_range');
  }

  // =========================================================================
  // Test Suite 2: Abnormal Values (Above & Below Range)
  // =========================================================================
  {
    // Mild / Borderline Elevation (Non-Emergency)
    // ALT 58 U/L where max is 56 (3.5% elevation) -> above_range, borderline
    const resAlt = classifyParameterValue(58, '58', '7 - 56', 'U/L', 'ALT');
    assertEqual('Abnormal Values', 'ALT 58 U/L classification', resAlt.classification, 'above_range');
    assertEqual('Abnormal Values', 'ALT 58 U/L mild elevation status is borderline', resAlt.status, 'borderline');
    assertEqual('Abnormal Values', 'ALT 58 U/L is NOT emergency alert', resAlt.isEmergencyAlert, false);

    // Cholesterol 214 mg/dL in < 200
    const resChol = classifyParameterValue(214, '214', '< 200', 'mg/dL', 'Total Cholesterol');
    assertEqual('Abnormal Values', 'Cholesterol 214 classification', resChol.classification, 'above_range');
    assertEqual('Abnormal Values', 'Cholesterol 214 status', resChol.status, 'borderline'); // 7% elevation

    // LDL-C 144 mg/dL in < 100 (44% elevation) -> high
    const resLdl = classifyParameterValue(144, '144', '< 100', 'mg/dL', 'LDL Cholesterol');
    assertEqual('Abnormal Values', 'LDL 144 classification', resLdl.classification, 'above_range');
    assertEqual('Abnormal Values', 'LDL 144 status is high', resLdl.status, 'high');

    // Below Range: Hemoglobin 9.5 g/dL in [13.5 - 17.5]
    const resHgb = classifyParameterValue(9.5, '9.5', '13.5 - 17.5', 'g/dL', 'Hemoglobin');
    assertEqual('Abnormal Values', 'Hgb 9.5 g/dL classification', resHgb.classification, 'below_range');
    assertEqual('Abnormal Values', 'Hgb 9.5 g/dL status is low', resHgb.status, 'low');

    // Severe Critical Emergency: Potassium 6.8 mEq/L in [3.5 - 5.0]
    const resCritK = classifyParameterValue(6.8, '6.8', '3.5 - 5.0', 'mEq/L', 'Serum Potassium');
    assertEqual('Abnormal Values', 'Potassium 6.8 critical status', resCritK.status, 'critical');
    assertEqual('Abnormal Values', 'Potassium 6.8 emergency alert triggered', resCritK.isEmergencyAlert, true);
  }

  // =========================================================================
  // Test Suite 3: Missing & Unstated Reference Ranges (Zero Fabrication)
  // =========================================================================
  {
    // Empty reference range string
    const resMissing1 = classifyParameterValue(45, '45', '', 'U/L', 'Unknown Enzyme');
    assertEqual('Missing Ranges', 'Empty range is unclassified', resMissing1.classification, 'unclassified');

    // "Not reported in source"
    const resMissing2 = classifyParameterValue(12.4, '12.4', 'Not reported in source', 'mg/dL', 'Custom Assay');
    assertEqual('Missing Ranges', 'Not reported is unclassified', resMissing2.classification, 'unclassified');

    // "See lab reference"
    const resMissing3 = classifyParameterValue(3.1, '3.1', 'See lab reference', 'Index', 'Special Ratio');
    assertEqual('Missing Ranges', 'See lab reference is unclassified', resMissing3.classification, 'unclassified');
  }

  // =========================================================================
  // Test Suite 4: Missing & Invalid Measured Values
  // =========================================================================
  {
    // Null value with "Review Needed" display
    const resNull1 = classifyParameterValue(null, 'Review Needed', '8.5 - 10.2', 'mg/dL', 'Serum Calcium');
    assertEqual('Invalid Values', 'Null value requires verification', resNull1.classification, 'requires_verification');

    // Null value with empty string
    const resNull2 = classifyParameterValue(null, '', '150 - 450', '10^3/µL', 'Platelet Count');
    assertEqual('Invalid Values', 'Empty value requires verification', resNull2.classification, 'requires_verification');

    // Smudged / unreadable text
    const resSmudged = classifyParameterValue(null, '[UNREADABLE]', '10 - 40', 'U/L', 'AST');
    assertEqual('Invalid Values', 'Unreadable text requires verification', resSmudged.classification, 'requires_verification');
  }

  // =========================================================================
  // Test Suite 5: Qualitative Test Results
  // =========================================================================
  {
    // Urinalysis Protein Negative
    const resQual1 = classifyParameterValue(null, 'Negative', 'Negative', '', 'Urine Protein');
    assertEqual('Qualitative Results', 'Urine Protein Negative is within range', resQual1.classification, 'within_range');
    assertEqual('Qualitative Results', 'Urine Protein Negative status', resQual1.status, 'optimal');

    // Urinalysis Protein Trace
    const resQual2 = classifyParameterValue(null, 'Trace', 'Negative', '', 'Urine Protein');
    assertEqual('Qualitative Results', 'Urine Protein Trace is above range', resQual2.classification, 'above_range');
    assertEqual('Qualitative Results', 'Trace status is borderline', resQual2.status, 'borderline');

    // Urinalysis Glucose 2+ Positive
    const resQual3 = classifyParameterValue(null, '2+ Positive', 'Negative', '', 'Urine Glucose');
    assertEqual('Qualitative Results', 'Urine Glucose Positive is above range', resQual3.classification, 'above_range');
    assertEqual('Qualitative Results', 'Glucose 2+ Positive status is high', resQual3.status, 'high');
  }

  // =========================================================================
  // Test Suite 6: Compatible Unit Conversions
  // =========================================================================
  {
    // Glucose 5.5 mmol/L converted to mg/dL (approx 99.1 mg/dL) against [70 - 99 mg/dL]
    const conv1 = convertCompatibleUnits(5.5, 'mmol/L', 'mg/dL', 'Fasting Blood Glucose');
    assertEqual('Unit Conversions', 'Glucose mmol/L to mg/dL conversion factor exists', conv1 !== null, true);
    if (conv1) {
      assertEqual('Unit Conversions', 'Glucose 5.5 mmol/L converts to ~99.1 mg/dL', conv1.convertedValue, 99.1);
    }

    // Direct classification with conversion
    const resConv = classifyParameterValue(5.0, '5.0', '70 - 99 mg/dL', 'mmol/L', 'Fasting Blood Glucose');
    assertEqual('Unit Conversions', '5.0 mmol/L evaluates as within range (90.1 mg/dL)', resConv.classification, 'within_range');
    assertEqual('Unit Conversions', 'Conversion detail attached', !!resConv.conversion, true);

    // Hemoglobin 140 g/L converted to 14.0 g/dL against [13.5 - 17.5 g/dL]
    const convHgb = convertCompatibleUnits(140, 'g/L', 'g/dL', 'Hemoglobin');
    if (convHgb) {
      assertEqual('Unit Conversions', 'Hemoglobin 140 g/L converts to 14.0 g/dL', convHgb.convertedValue, 14.0);
    }
  }

  // =========================================================================
  // Test Suite 7: Normalization of Alternative Medical Parameter Names
  // =========================================================================
  {
    // SGOT -> AST
    const normSgot = normalizeParameterName('SGOT');
    assertEqual('Normalization', 'SGOT normalizes to Aspartate Aminotransferase', normSgot?.canonicalName, 'Aspartate Aminotransferase');
    assertEqual('Normalization', 'SGOT category is Liver function tests', normSgot?.category, 'Liver function tests');

    // SGPT -> ALT
    const normSgpt = normalizeParameterName('Serum Glutamic Pyruvic Transaminase (SGPT)');
    assertEqual('Normalization', 'SGPT normalizes to Alanine Aminotransferase', normSgpt?.canonicalName, 'Alanine Aminotransferase');

    // Haemoglobin -> Hemoglobin
    const normHgb = normalizeParameterName('Haemoglobin');
    assertEqual('Normalization', 'Haemoglobin normalizes to Hemoglobin', normHgb?.canonicalName, 'Hemoglobin');
    assertEqual('Normalization', 'Haemoglobin category is Complete Blood Count', normHgb?.category, 'Complete Blood Count');

    // HbA1c -> Hemoglobin A1c
    const normA1c = normalizeParameterName('Glycated Hemoglobin (HbA1c)');
    assertEqual('Normalization', 'HbA1c normalizes to Hemoglobin A1c', normA1c?.canonicalName, 'Hemoglobin A1c');
    assertEqual('Normalization', 'HbA1c category is Blood glucose tests', normA1c?.category, 'Blood glucose tests');

    // FBS -> Fasting Blood Glucose
    const normFbs = normalizeParameterName('FBS');
    assertEqual('Normalization', 'FBS normalizes to Fasting Blood Glucose', normFbs?.canonicalName, 'Fasting Blood Glucose');
  }

  // =========================================================================
  // Test Suite 8: Summary Aggregation
  // =========================================================================
  {
    const mockParams: LabParameter[] = [
      { id: '1', name: 'Na', value: 140, displayValue: '140', unit: 'mEq/L', referenceRange: '135 - 145', status: 'optimal', classification: 'within_range', system: 'renal', organTarget: 'Kidneys', clinicalNote: '' },
      { id: '2', name: 'ALT', value: 58, displayValue: '58', unit: 'U/L', referenceRange: '7 - 56', status: 'high', classification: 'above_range', system: 'hepatic', organTarget: 'Liver', clinicalNote: '' },
      { id: '3', name: 'K', value: 3.1, displayValue: '3.1', unit: 'mEq/L', referenceRange: '3.5 - 5.0', status: 'low', classification: 'below_range', system: 'cardiovascular', organTarget: 'Heart', clinicalNote: '' },
      { id: '4', name: 'Special Ratio', value: 2.1, displayValue: '2.1', unit: '', referenceRange: 'Not reported', status: 'optimal', classification: 'unclassified', system: 'metabolic', organTarget: 'Systemic', clinicalNote: '' },
      { id: '5', name: 'Ca', value: null, displayValue: 'Review', unit: 'mg/dL', referenceRange: '8.5 - 10.2', status: 'borderline', classification: 'requires_verification', system: 'musculoskeletal', organTarget: 'Skeletal System', clinicalNote: '' },
    ];

    const sum = summarizeClassifications(mockParams);
    assertEqual('Summary Aggregation', 'Total count is 5', sum.total, 5);
    assertEqual('Summary Aggregation', 'Within range count is 1', sum.withinRange, 1);
    assertEqual('Summary Aggregation', 'Above range count is 1', sum.aboveRange, 1);
    assertEqual('Summary Aggregation', 'Below range count is 1', sum.belowRange, 1);
    assertEqual('Summary Aggregation', 'Unclassified count is 1', sum.unclassified, 1);
    assertEqual('Summary Aggregation', 'Requires verification count is 1', sum.requiresVerification, 1);
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  return {
    total: results.length,
    passed,
    failed,
    results,
  };
}
