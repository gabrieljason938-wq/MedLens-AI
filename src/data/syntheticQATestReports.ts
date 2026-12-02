/**
 * Clearly Labelled Synthetic QA Medical Test Reports for MedLens AI
 * Specifically structured to rigorously validate every edge case:
 * 1. All within-range results
 * 2. Above-range results
 * 3. Below-range results
 * 4. Missing reference ranges
 * 5. Missing measurement units
 * 6. Duplicate parameters
 * 7. Different measurement units
 * 8. One-sided reference thresholds
 * 9. Unreadable OCR values
 * 10. Qualitative medical results
 */

import type { MedicalReport } from '../types/medical';
import {
  classifyParameterValue,
  normalizeParameterName,
} from '../services/referenceRangeEngine';

function enrichParams(rep: MedicalReport): MedicalReport {
  return {
    ...rep,
    parameters: rep.parameters.map((p) => {
      const canonical = normalizeParameterName(p.name);
      const comp = classifyParameterValue(
        p.value,
        p.displayValue,
        p.referenceRange,
        p.unit,
        canonical?.canonicalName || p.name
      );
      return {
        ...p,
        canonicalName: canonical?.canonicalName || p.name,
        category: canonical?.category || 'General Clinical Chemistry',
        classification: comp.classification,
        status: p.status || comp.status,
        explanation: canonical?.explanation,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// 1. All Within-Range Results (Optimal Panel)
// ---------------------------------------------------------------------------
export const QA_REPORT_ALL_WITHIN_RANGE: MedicalReport = enrichParams({
  id: 'qa-case-1-within-range',
  title: 'QA Case 1: Healthy Wellness Panel (All Within-Range Results)',
  reportDate: '2026-11-01',
  uploadedAt: '2026-11-01T08:00:00.000Z',
  sourceFileName: 'qa_within_range_sample.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'MedLens QA Testing Laboratory',
  patientReference: 'QA-CASE-01 (Synthetic Clean)',
  overallSummary: 'All tested parameters fall strictly within normal clinical reference intervals.',
  systemsAffected: ['metabolic', 'hematologic', 'renal'],
  parameters: [
    {
      id: 'p-c1-glu',
      name: 'Fasting Blood Glucose',
      value: 86,
      displayValue: '86',
      unit: 'mg/dL',
      referenceRange: '70 - 99 mg/dL',
      status: 'optimal',
      system: 'metabolic',
      organTarget: 'Pancreas',
      clinicalNote: 'Normal baseline glucose.',
    },
    {
      id: 'p-c1-creat',
      name: 'Serum Creatinine',
      value: 0.95,
      displayValue: '0.95',
      unit: 'mg/dL',
      referenceRange: '0.70 - 1.30 mg/dL',
      status: 'optimal',
      system: 'renal',
      organTarget: 'Kidneys',
      clinicalNote: 'Optimal glomerular filtration.',
    },
    {
      id: 'p-c1-hgb',
      name: 'Hemoglobin',
      value: 14.8,
      displayValue: '14.8',
      unit: 'g/dL',
      referenceRange: '13.5 - 17.5 g/dL',
      status: 'optimal',
      system: 'hematologic',
      organTarget: 'Bone Marrow',
      clinicalNote: 'Normal erythrocyte concentration.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Routine wellness follow-up.'],
});

// ---------------------------------------------------------------------------
// 2. Above-Range Results (Elevated & Critical Panel)
// ---------------------------------------------------------------------------
export const QA_REPORT_ABOVE_RANGE: MedicalReport = enrichParams({
  id: 'qa-case-2-above-range',
  title: 'QA Case 2: Acute Pathological Elevations (Above-Range Results)',
  reportDate: '2026-11-02',
  uploadedAt: '2026-11-02T08:00:00.000Z',
  sourceFileName: 'qa_above_range_sample.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'MedLens QA Testing Laboratory',
  patientReference: 'QA-CASE-02 (Synthetic Elevated)',
  overallSummary: 'Severe hepatic transaminase leak and hyperkalemia above physiological thresholds.',
  systemsAffected: ['hepatic', 'cardiovascular'],
  parameters: [
    {
      id: 'p-c2-alt',
      name: 'ALT (Alanine Aminotransferase)',
      value: 72,
      displayValue: '72',
      unit: 'U/L',
      referenceRange: '7 - 56 U/L',
      status: 'high',
      system: 'hepatic',
      organTarget: 'Liver',
      clinicalNote: 'Moderate hepatocellular transaminase elevation.',
    },
    {
      id: 'p-c2-k',
      name: 'Serum Potassium',
      value: 6.4,
      displayValue: '6.4',
      unit: 'mEq/L',
      referenceRange: '3.5 - 5.0 mEq/L',
      status: 'critical',
      system: 'cardiovascular',
      organTarget: 'Heart',
      clinicalNote: 'Critical hyperkalemia with arrhythmia risk.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Urgent clinical re-evaluation.'],
});

// ---------------------------------------------------------------------------
// 3. Below-Range Results (Depleted / Deficient Panel)
// ---------------------------------------------------------------------------
export const QA_REPORT_BELOW_RANGE: MedicalReport = enrichParams({
  id: 'qa-case-3-below-range',
  title: 'QA Case 3: Deficiencies & Reductions (Below-Range Results)',
  reportDate: '2026-11-03',
  uploadedAt: '2026-11-03T08:00:00.000Z',
  sourceFileName: 'qa_below_range_sample.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'MedLens QA Testing Laboratory',
  patientReference: 'QA-CASE-03 (Synthetic Deficient)',
  overallSummary: 'Anemia and profound hypovitaminosis D below reference intervals.',
  systemsAffected: ['hematologic', 'musculoskeletal'],
  parameters: [
    {
      id: 'p-c3-hgb',
      name: 'Hemoglobin',
      value: 8.6,
      displayValue: '8.6',
      unit: 'g/dL',
      referenceRange: '13.5 - 17.5 g/dL',
      status: 'low',
      system: 'hematologic',
      organTarget: 'Bone Marrow',
      clinicalNote: 'Moderate normocytic anemia.',
    },
    {
      id: 'p-c3-vitd',
      name: 'Vitamin D, 25-Hydroxy',
      value: 22.0,
      displayValue: '22.0',
      unit: 'ng/mL',
      referenceRange: '30 - 100 ng/mL',
      status: 'low',
      system: 'musculoskeletal',
      organTarget: 'Skeleton',
      clinicalNote: 'Moderate vitamin D deficiency.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Nutritional supplementation and clinical review.'],
});

// ---------------------------------------------------------------------------
// 4. Missing Reference Ranges (Zero Fabrication)
// ---------------------------------------------------------------------------
export const QA_REPORT_MISSING_RANGES: MedicalReport = enrichParams({
  id: 'qa-case-4-missing-ranges',
  title: 'QA Case 4: Research Biomarkers (Missing Reference Ranges)',
  reportDate: '2026-11-04',
  uploadedAt: '2026-11-04T08:00:00.000Z',
  sourceFileName: 'qa_missing_ranges.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'Experimental Bio-Assay Lab',
  patientReference: 'QA-CASE-04 (Synthetic Novel Assay)',
  overallSummary: 'Novel experimental assay without laboratory reference thresholds.',
  systemsAffected: ['metabolic'],
  parameters: [
    {
      id: 'p-c4-nov1',
      name: 'Circulating Fibroblast Growth Factor 21',
      value: 240,
      displayValue: '240',
      unit: 'pg/mL',
      referenceRange: 'Not reported in source',
      status: 'optimal',
      system: 'metabolic',
      organTarget: 'Systemic',
      clinicalNote: 'Reference interval not reported; zero artificial range invented.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Consult study protocol for exploratory interpretations.'],
});

// ---------------------------------------------------------------------------
// 5. Missing Measurement Units
// ---------------------------------------------------------------------------
export const QA_REPORT_MISSING_UNITS: MedicalReport = enrichParams({
  id: 'qa-case-5-missing-units',
  title: 'QA Case 5: Incomplete Laboratory Printout (Missing Measurement Units)',
  reportDate: '2026-11-05',
  uploadedAt: '2026-11-05T08:00:00.000Z',
  sourceFileName: 'qa_missing_units.txt',
  sourceMimeType: 'text/plain',
  laboratoryName: 'Legacy Automated Printout',
  patientReference: 'QA-CASE-05 (Synthetic Partial Header)',
  overallSummary: 'Biomarkers parsed without explicit measurement unit strings.',
  systemsAffected: ['hepatic'],
  parameters: [
    {
      id: 'p-c5-bili',
      name: 'Total Bilirubin',
      value: 0.8,
      displayValue: '0.8',
      unit: '',
      referenceRange: '0.2 - 1.2',
      status: 'optimal',
      system: 'hepatic',
      organTarget: 'Liver',
      clinicalNote: 'Measured value within numerical boundary despite omitted unit string.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Confirm laboratory unit with origin facility.'],
});

// ---------------------------------------------------------------------------
// 6. Duplicate Parameters (Multi-Lab Aggregated Report)
// ---------------------------------------------------------------------------
export const QA_REPORT_DUPLICATES: MedicalReport = enrichParams({
  id: 'qa-case-6-duplicate-parameters',
  title: 'QA Case 6: Aggregated Panel (Duplicate Parameters with Aliases)',
  reportDate: '2026-11-06',
  uploadedAt: '2026-11-06T08:00:00.000Z',
  sourceFileName: 'qa_duplicates.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'Aggregated Clinical Network',
  patientReference: 'QA-CASE-06 (Synthetic Aliased)',
  overallSummary: 'Contains Fasting Blood Sugar and Fasting Glucose from duplicate assay channels.',
  systemsAffected: ['metabolic'],
  parameters: [
    {
      id: 'p-c6-fbs',
      name: 'Fasting Blood Sugar (FBS)',
      value: 94,
      displayValue: '94',
      unit: 'mg/dL',
      referenceRange: '70 - 99 mg/dL',
      status: 'optimal',
      system: 'metabolic',
      organTarget: 'Pancreas',
      clinicalNote: 'Primary automated analyzer channel.',
    },
    {
      id: 'p-c6-fbg',
      name: 'Fasting Blood Glucose',
      value: 95,
      displayValue: '95',
      unit: 'mg/dL',
      referenceRange: '70 - 99 mg/dL',
      status: 'optimal',
      system: 'metabolic',
      organTarget: 'Pancreas',
      clinicalNote: 'Secondary enzymatic confirmation channel.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Correlate dual-channel findings.'],
});

// ---------------------------------------------------------------------------
// 7. Different Measurement Units (Unit Conversion Validation)
// ---------------------------------------------------------------------------
export const QA_REPORT_DIFFERENT_UNITS: MedicalReport = enrichParams({
  id: 'qa-case-7-different-units',
  title: 'QA Case 7: International Units (SI vs Conventional Metric)',
  reportDate: '2026-11-07',
  uploadedAt: '2026-11-07T08:00:00.000Z',
  sourceFileName: 'qa_international_units.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'International Reference Laboratory',
  patientReference: 'QA-CASE-07 (Synthetic SI Units)',
  overallSummary: 'Blood glucose measured in SI units (mmol/L) mapped against conventional reference.',
  systemsAffected: ['metabolic'],
  parameters: [
    {
      id: 'p-c7-si-glu',
      name: 'Fasting Blood Glucose',
      value: 5.2,
      displayValue: '5.2',
      unit: 'mmol/L',
      referenceRange: '70 - 99 mg/dL',
      status: 'optimal',
      system: 'metabolic',
      organTarget: 'Pancreas',
      clinicalNote: '5.2 mmol/L automatically converts to 93.7 mg/dL, correctly matching normal reference.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Standardized SI unit conversion verified.'],
});

// ---------------------------------------------------------------------------
// 8. One-Sided Reference Thresholds
// ---------------------------------------------------------------------------
export const QA_REPORT_ONE_SIDED_RANGES: MedicalReport = enrichParams({
  id: 'qa-case-8-one-sided-ranges',
  title: 'QA Case 8: Threshold Intervals (One-Sided Reference Bounds)',
  reportDate: '2026-11-08',
  uploadedAt: '2026-11-08T08:00:00.000Z',
  sourceFileName: 'qa_one_sided.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'Renal & Cardiovascular Diagnostic Center',
  patientReference: 'QA-CASE-08 (Synthetic Thresholds)',
  overallSummary: 'Validates strict one-sided boundary inequalities (> 60 and < 150).',
  systemsAffected: ['renal', 'cardiovascular'],
  parameters: [
    {
      id: 'p-c8-egfr',
      name: 'Estimated GFR (CKD-EPI)',
      value: 84,
      displayValue: '84',
      unit: 'mL/min/1.73m²',
      referenceRange: '> 60 mL/min/1.73m²',
      status: 'optimal',
      system: 'renal',
      organTarget: 'Kidneys',
      clinicalNote: 'Value 84 exceeds minimum 60 mL/min, classified within range.',
    },
    {
      id: 'p-c8-trig',
      name: 'Triglycerides',
      value: 195,
      displayValue: '195',
      unit: 'mg/dL',
      referenceRange: '< 150 mg/dL',
      status: 'high',
      system: 'cardiovascular',
      organTarget: 'Heart',
      clinicalNote: 'Value 195 exceeds upper 150 threshold, classified above range.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Address moderate hypertriglyceridemia.'],
});

// ---------------------------------------------------------------------------
// 9. Unreadable OCR Values (Safe Degradation)
// ---------------------------------------------------------------------------
export const QA_REPORT_UNREADABLE_OCR: MedicalReport = enrichParams({
  id: 'qa-case-9-unreadable-ocr',
  title: 'QA Case 9: Physical Scan Artifacts (Unreadable OCR Values)',
  reportDate: '2026-11-09',
  uploadedAt: '2026-11-09T08:00:00.000Z',
  sourceFileName: 'qa_smudged_scan.png',
  sourceMimeType: 'image/png',
  laboratoryName: 'Community Hospital Archive',
  patientReference: 'QA-CASE-09 (Synthetic Smudged)',
  overallSummary: 'Handles ink smears, degraded dot-matrix printouts, and null values safely.',
  systemsAffected: ['hematologic'],
  parameters: [
    {
      id: 'p-c9-smudge',
      name: 'Total White Blood Cell Count',
      value: null,
      displayValue: '--- (Unreadable smudged print)',
      unit: '10^3/µL',
      referenceRange: '4.5 - 11.0 10^3/µL',
      status: 'borderline',
      system: 'hematologic',
      organTarget: 'Bone Marrow',
      clinicalNote: 'Result unreadable in scan; flagged for manual laboratory re-verification.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Request re-print or direct laboratory LIS data export.'],
});

// ---------------------------------------------------------------------------
// 10. Qualitative Medical Results (Urinalysis / Dipstick)
// ---------------------------------------------------------------------------
export const QA_REPORT_QUALITATIVE: MedicalReport = enrichParams({
  id: 'qa-case-10-qualitative-results',
  title: 'QA Case 10: Complete Urinalysis (Qualitative Medical Results)',
  reportDate: '2026-11-10',
  uploadedAt: '2026-11-10T08:00:00.000Z',
  sourceFileName: 'qa_urinalysis.pdf',
  sourceMimeType: 'application/pdf',
  laboratoryName: 'Diagnostic Pathology Associates',
  patientReference: 'QA-CASE-10 (Synthetic Qualitative)',
  overallSummary: 'Assesses text-based qualitative findings (Negative, Trace, Positive, Large).',
  systemsAffected: ['renal'],
  parameters: [
    {
      id: 'p-c10-prot',
      name: 'Urinary Protein',
      value: null,
      displayValue: 'Negative',
      unit: '',
      referenceRange: 'Negative',
      status: 'optimal',
      system: 'renal',
      organTarget: 'Kidneys',
      clinicalNote: 'Qualitative finding satisfies normal reference interval.',
    },
    {
      id: 'p-c10-leuk',
      name: 'Urinary Leukocyte Esterase',
      value: null,
      displayValue: 'Trace',
      unit: '',
      referenceRange: 'Negative',
      status: 'borderline',
      system: 'renal',
      organTarget: 'Bladder',
      clinicalNote: 'Trace leukocyte esterase observed; borderline inflammatory finding.',
    },
    {
      id: 'p-c10-bld',
      name: 'Urinary Blood / Hemoglobin',
      value: null,
      displayValue: 'Large (3+)',
      unit: '',
      referenceRange: 'Negative',
      status: 'high',
      system: 'renal',
      organTarget: 'Urogenital Tract',
      clinicalNote: 'Significant hematuria finding requiring microscopic confirmation.',
    },
  ],
  insights: [],
  followUpRecommendations: ['Microscopic urine sediment evaluation and clinical correlation.'],
});

export const ALL_QA_MEDICAL_TEST_REPORTS: MedicalReport[] = [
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
];
