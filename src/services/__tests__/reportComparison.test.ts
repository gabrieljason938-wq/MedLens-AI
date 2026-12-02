/**
 * Automated Verification Test Suite for MedLens AI Medical Report Comparison Engine
 * Validates chronological sorting, unit verification, delta and percentage calculations,
 * status transition tracking, missing and newly available biomarker isolation, and AI summary grounding.
 */

import { compareMedicalReports } from '../reportComparisonService';
import {
  SYNTHETIC_HISTORICAL_REPORT,
  SYNTHETIC_PRIMARY_REPORT,
  SYNTHETIC_PRIOR_YEAR_REPORT,
} from '../../data/syntheticDemoData';
import type { LabParameter, MedicalReport } from '../../types/medical';

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  expected: any;
  actual: any;
}

export function runReportComparisonTestSuite(): {
  total: number;
  passed: number;
  failed: number;
  results: TestResult[];
} {
  const results: TestResult[] = [];

  function assert(suite: string, testName: string, condition: boolean, actual?: any, expected?: any) {
    results.push({
      suite,
      testName,
      passed: condition,
      expected: expected ?? true,
      actual: actual ?? condition,
    });
  }

  // =========================================================================
  // Test Suite 1: Chronological Order Normalization
  // =========================================================================
  const reportEarlier: MedicalReport = {
    id: 'rep-early',
    title: 'Earlier Baseline Panel',
    reportDate: '2026-01-10',
    uploadedAt: '2026-01-10T10:00:00Z',
    sourceFileName: 'baseline.pdf',
    sourceMimeType: 'application/pdf',
    overallSummary: 'Baseline test',
    systemsAffected: ['hepatic'],
    parameters: [
      {
        id: 'p1',
        name: 'ALT',
        value: 30,
        displayValue: '30',
        unit: 'U/L',
        referenceRange: '7 - 56 U/L',
        status: 'optimal',
        system: 'hepatic',
        organTarget: 'Liver',
        clinicalNote: '',
      },
    ],
    insights: [],
    followUpRecommendations: [],
  };

  const reportLater: MedicalReport = {
    id: 'rep-late',
    title: 'Later Follow-up Panel',
    reportDate: '2026-07-15',
    uploadedAt: '2026-07-15T10:00:00Z',
    sourceFileName: 'followup.pdf',
    sourceMimeType: 'application/pdf',
    overallSummary: 'Follow-up test',
    systemsAffected: ['hepatic'],
    parameters: [
      {
        id: 'p2',
        name: 'ALT',
        value: 58,
        displayValue: '58',
        unit: 'U/L',
        referenceRange: '7 - 56 U/L',
        status: 'high',
        system: 'hepatic',
        organTarget: 'Liver',
        clinicalNote: '',
      },
    ],
    insights: [],
    followUpRecommendations: [],
  };

  // Test passed in chronological order
  const compNatural = compareMedicalReports(reportEarlier, reportLater);
  assert(
    'Chronological Sorting',
    'Natural chronological order preserves baseline as earlier',
    compNatural.earlierReport.id === 'rep-early' && compNatural.laterReport.id === 'rep-late',
    `${compNatural.earlierReport.id} -> ${compNatural.laterReport.id}`,
    'rep-early -> rep-late'
  );

  // Test passed in reverse chronological order: engine must auto-orient
  const compReversed = compareMedicalReports(reportLater, reportEarlier);
  assert(
    'Chronological Sorting',
    'Reversed input order automatically normalizes baseline as earlier',
    compReversed.earlierReport.id === 'rep-early' && compReversed.laterReport.id === 'rep-late',
    `${compReversed.earlierReport.id} -> ${compReversed.laterReport.id}`,
    'rep-early -> rep-late'
  );

  // =========================================================================
  // Test Suite 2: Delta & Percentage Calculations
  // =========================================================================
  const altDelta = compNatural.deltas.find((d) => d.name === 'ALT');
  assert('Delta Calculations', 'ALT delta found', Boolean(altDelta));
  assert('Delta Calculations', 'ALT absolute change is +28 U/L', altDelta?.absoluteChange === 28, altDelta?.absoluteChange, 28);
  assert(
    'Delta Calculations',
    'ALT percentage change is +93.3%',
    altDelta?.percentageChange === 93.3,
    altDelta?.percentageChange,
    93.3
  );
  assert(
    'Delta Calculations',
    'ALT direction is labeled increased',
    altDelta?.direction === 'increased',
    altDelta?.direction,
    'increased'
  );

  // =========================================================================
  // Test Suite 3: Incompatible Unit Restriction (Never Subtract Incompatible Units)
  // =========================================================================
  const reportUnitA: MedicalReport = {
    ...reportEarlier,
    parameters: [
      {
        id: 'chol-us',
        name: 'Total Cholesterol',
        value: 200,
        displayValue: '200',
        unit: 'mg/dL',
        referenceRange: '< 200 mg/dL',
        status: 'optimal',
        system: 'cardiovascular',
        organTarget: 'Heart',
        clinicalNote: '',
      },
    ],
  };

  const reportUnitB: MedicalReport = {
    ...reportLater,
    parameters: [
      {
        id: 'chol-si',
        name: 'Total Cholesterol',
        value: 5.2,
        displayValue: '5.2',
        unit: 'mmol/L',
        referenceRange: '< 5.2 mmol/L',
        status: 'optimal',
        system: 'cardiovascular',
        organTarget: 'Heart',
        clinicalNote: '',
      },
    ],
  };

  const compUnits = compareMedicalReports(reportUnitA, reportUnitB);
  const cholDelta = compUnits.deltas.find((d) => d.name === 'Total Cholesterol');

  assert(
    'Unit Safety',
    'Incompatible units classified as non_comparable',
    cholDelta?.direction === 'non_comparable',
    cholDelta?.direction,
    'non_comparable'
  );
  assert(
    'Unit Safety',
    'Incompatible units have null absoluteChange',
    cholDelta?.absoluteChange === null,
    cholDelta?.absoluteChange,
    null
  );
  assert(
    'Unit Safety',
    'Incompatible units have descriptive reason',
    Boolean(cholDelta?.nonComparableReason?.includes('Incompatible measurement units')),
    cholDelta?.nonComparableReason,
    'Contains Incompatible measurement units'
  );

  // =========================================================================
  // Test Suite 4: Newly Available vs Missing Parameters
  // =========================================================================
  const reportMultiA: MedicalReport = {
    ...reportEarlier,
    parameters: [
      {
        id: 'p-cbc-hb',
        name: 'Haemoglobin',
        value: 14.5,
        displayValue: '14.5',
        unit: 'g/dL',
        referenceRange: '13.5 - 17.5 g/dL',
        status: 'optimal',
        system: 'hematologic',
        organTarget: 'Blood',
        clinicalNote: '',
      },
      {
        id: 'p-tsh',
        name: 'TSH',
        value: 2.1,
        displayValue: '2.1',
        unit: 'uIU/mL',
        referenceRange: '0.4 - 4.0 uIU/mL',
        status: 'optimal',
        system: 'endocrine',
        organTarget: 'Thyroid',
        clinicalNote: '',
      },
    ],
  };

  const reportMultiB: MedicalReport = {
    ...reportLater,
    parameters: [
      {
        id: 'p-cbc-hb-2',
        name: 'Haemoglobin',
        value: 14.8,
        displayValue: '14.8',
        unit: 'g/dL',
        referenceRange: '13.5 - 17.5 g/dL',
        status: 'optimal',
        system: 'hematologic',
        organTarget: 'Blood',
        clinicalNote: '',
      },
      {
        id: 'p-vitamin-d',
        name: 'Vitamin D, 25-Hydroxy',
        value: 32,
        displayValue: '32',
        unit: 'ng/mL',
        referenceRange: '30 - 100 ng/mL',
        status: 'optimal',
        system: 'musculoskeletal',
        organTarget: 'Bones',
        clinicalNote: '',
      },
    ],
  };

  const compMulti = compareMedicalReports(reportMultiA, reportMultiB);
  const vitD = compMulti.deltas.find((d) => d.name.includes('Vitamin D'));
  const tsh = compMulti.deltas.find((d) => d.name === 'TSH');

  assert(
    'Biomarker Tracking',
    'Vitamin D (only in follow-up) identified as newly_available',
    vitD?.direction === 'newly_available',
    vitD?.direction,
    'newly_available'
  );
  assert(
    'Biomarker Tracking',
    'TSH (only in baseline) identified as missing',
    tsh?.direction === 'missing',
    tsh?.direction,
    'missing'
  );
  assert(
    'Biomarker Tracking',
    'newlyAvailableCount matches 1',
    compMulti.newlyAvailableCount === 1,
    compMulti.newlyAvailableCount,
    1
  );
  assert(
    'Biomarker Tracking',
    'missingCount matches 1',
    compMulti.missingCount === 1,
    compMulti.missingCount,
    1
  );

  // =========================================================================
  // Test Suite 5: Status Transition Classifications
  // =========================================================================
  assert(
    'Status Transitions',
    'ALT shifted from optimal to high labeled worsened',
    altDelta?.statusShift === 'worsened',
    altDelta?.statusShift,
    'worsened'
  );

  // Test improved transition (high -> optimal)
  const reportHighA: MedicalReport = {
    ...reportEarlier,
    parameters: [
      {
        id: 'glu1',
        name: 'Fasting Blood Glucose',
        value: 120,
        displayValue: '120',
        unit: 'mg/dL',
        referenceRange: '70 - 99 mg/dL',
        status: 'high',
        system: 'metabolic',
        organTarget: 'Pancreas',
        clinicalNote: '',
      },
    ],
  };

  const reportNormalB: MedicalReport = {
    ...reportLater,
    parameters: [
      {
        id: 'glu2',
        name: 'Fasting Blood Glucose',
        value: 92,
        displayValue: '92',
        unit: 'mg/dL',
        referenceRange: '70 - 99 mg/dL',
        status: 'optimal',
        system: 'metabolic',
        organTarget: 'Pancreas',
        clinicalNote: '',
      },
    ],
  };

  const compImproved = compareMedicalReports(reportHighA, reportNormalB);
  const gluDelta = compImproved.deltas.find((d) => d.name === 'Fasting Blood Glucose');
  assert(
    'Status Transitions',
    'Glucose shifted from high to optimal labeled improved',
    gluDelta?.statusShift === 'improved',
    gluDelta?.statusShift,
    'improved'
  );

  // =========================================================================
  // Test Suite 6: Full Synthetic Longitudinal Reports Comparison
  // =========================================================================
  const synthComparison = compareMedicalReports(
    SYNTHETIC_HISTORICAL_REPORT,
    SYNTHETIC_PRIMARY_REPORT
  );

  assert(
    'Synthetic Reports',
    'Chronological sort correctly orders April 2026 to October 2026',
    synthComparison.earlierReport.reportDate === '2026-04-12' &&
      synthComparison.laterReport.reportDate === '2026-10-18',
    `${synthComparison.earlierReport.reportDate} -> ${synthComparison.laterReport.reportDate}`,
    '2026-04-12 -> 2026-10-18'
  );

  assert(
    'Synthetic Reports',
    'Comparable count is greater than 10',
    synthComparison.comparableCount > 10,
    synthComparison.comparableCount,
    '> 10'
  );

  assert(
    'Synthetic Reports',
    'Grounded AI summary contains executive overview with day count',
    synthComparison.aiSummary.executiveOverview.includes('189 days'),
    synthComparison.aiSummary.executiveOverview,
    'Contains 189 days'
  );

  assert(
    'Synthetic Reports',
    'AI summary provides physician discussion questions',
    synthComparison.aiSummary.physicianDiscussionQuestions.length >= 3,
    synthComparison.aiSummary.physicianDiscussionQuestions.length,
    '>= 3'
  );

  // Prior year comparison (November 2025 vs October 2026)
  const priorYearComparison = compareMedicalReports(
    SYNTHETIC_PRIOR_YEAR_REPORT,
    SYNTHETIC_PRIMARY_REPORT
  );

  assert(
    'Synthetic Reports',
    'Prior year comparison properly identifies baseline as 2025-11-05',
    priorYearComparison.earlierReport.reportDate === '2025-11-05',
    priorYearComparison.earlierReport.reportDate,
    '2025-11-05'
  );

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  return {
    total: results.length,
    passed,
    failed,
    results,
  };
}
