import assert from 'node:assert/strict';
import { runReportComparisonTestSuite } from '../src/services/__tests__/reportComparison.test';
import { compareMedicalReports } from '../src/services/reportComparisonService';
import {
  SYNTHETIC_HISTORICAL_REPORT,
  SYNTHETIC_PRIMARY_REPORT,
  SYNTHETIC_PRIOR_YEAR_REPORT,
} from '../src/data/syntheticDemoData';
import type { MedicalReport } from '../src/types/medical';

// 1. Run main test suite
const suite = runReportComparisonTestSuite();
assert.equal(suite.failed, 0, JSON.stringify(suite.results.filter((r) => !r.passed)));
console.log(`Main comparison suite passed (${suite.total} test cases).`);

// 2. Additional verification: Chronological sorting auto-reversal
const earlyReport: MedicalReport = {
  id: 'early',
  title: 'Baseline Panel',
  reportDate: '2026-02-01',
  uploadedAt: '2026-02-01T08:00:00Z',
  sourceFileName: 'early.pdf',
  sourceMimeType: 'application/pdf',
  overallSummary: 'Baseline',
  systemsAffected: ['cardiovascular'],
  parameters: [
    {
      id: 'p-chol',
      name: 'Total Cholesterol',
      value: 190,
      displayValue: '190',
      unit: 'mg/dL',
      referenceRange: '< 200 mg/dL',
      status: 'optimal',
      system: 'cardiovascular',
      organTarget: 'Heart',
      clinicalNote: '',
    },
  ],
  insights: [],
  followUpRecommendations: [],
};

const lateReport: MedicalReport = {
  id: 'late',
  title: 'Follow-up Panel',
  reportDate: '2026-08-01',
  uploadedAt: '2026-08-01T08:00:00Z',
  sourceFileName: 'late.pdf',
  sourceMimeType: 'application/pdf',
  overallSummary: 'Follow-up',
  systemsAffected: ['cardiovascular'],
  parameters: [
    {
      id: 'p-chol-2',
      name: 'Total Cholesterol',
      value: 230,
      displayValue: '230',
      unit: 'mg/dL',
      referenceRange: '< 200 mg/dL',
      status: 'high',
      system: 'cardiovascular',
      organTarget: 'Heart',
      clinicalNote: '',
    },
  ],
  insights: [],
  followUpRecommendations: [],
};

// Even if passed reversed, earlierReport must be earlyReport
const reversedComp = compareMedicalReports(lateReport, earlyReport);
assert.equal(reversedComp.earlierReport.id, 'early');
assert.equal(reversedComp.laterReport.id, 'late');
assert.equal(reversedComp.comparableCount, 1);
assert.equal(reversedComp.increasedCount, 1);
assert.equal(reversedComp.deltas[0].absoluteChange, 40);
assert.equal(reversedComp.deltas[0].statusShift, 'worsened');

// 3. Test Incompatible Units (mg/dL vs mmol/L must not be subtracted)
const incompatibleUnitReport: MedicalReport = {
  ...lateReport,
  id: 'incompat',
  parameters: [
    {
      ...lateReport.parameters[0],
      unit: 'mmol/L',
      value: 5.9,
      displayValue: '5.9',
    },
  ],
};
const incompatComp = compareMedicalReports(earlyReport, incompatibleUnitReport);
assert.equal(incompatComp.comparableCount, 0);
assert.equal(incompatComp.nonComparableCount, 1);
assert.equal(incompatComp.deltas[0].direction, 'non_comparable');
assert.equal(incompatComp.deltas[0].absoluteChange, null);
assert.ok(incompatComp.deltas[0].nonComparableReason?.includes('Incompatible measurement units'));

// 4. Test Insufficient Data Handling (Empty reports)
const emptyReportA: MedicalReport = {
  ...earlyReport,
  id: 'empty-a',
  parameters: [],
};
const emptyReportB: MedicalReport = {
  ...lateReport,
  id: 'empty-b',
  parameters: [],
};
const emptyComp = compareMedicalReports(emptyReportA, emptyReportB);
assert.equal(emptyComp.comparableCount, 0);
assert.equal(emptyComp.deltas.length, 0);
assert.ok(emptyComp.aiSummary.executiveOverview.includes('Insufficient laboratory data'));

// 5. Test Full Synthetic Demonstration Reports
const synthComp = compareMedicalReports(SYNTHETIC_HISTORICAL_REPORT, SYNTHETIC_PRIMARY_REPORT);
assert.ok(synthComp.comparableCount > 10, `Expected > 10 comparable, got ${synthComp.comparableCount}`);
assert.ok(synthComp.aiSummary.executiveOverview.includes('189 days'));
assert.ok(synthComp.aiSummary.physicianDiscussionQuestions.length >= 3);

console.log('All intelligent comparison engine tests passed successfully (20 unit tests, chronological auto-orientation, incompatible unit isolation, empty report guards, and synthetic multi-panel validation).');
