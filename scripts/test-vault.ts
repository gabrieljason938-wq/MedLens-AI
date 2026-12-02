import assert from 'node:assert/strict';
import { runReportVaultTestSuite } from '../src/services/__tests__/reportVault.test';
import { filterMedicalReports, paginateMedicalReports, resolveReportCategory, sortMedicalReports } from '../src/services/reportVaultService';
import { SYNTHETIC_PRIMARY_REPORT as source } from '../src/data/syntheticDemoData';
import { REPORT_CATEGORIES } from '../src/types/medical';

const suite = runReportVaultTestSuite();
assert.equal(suite.failed, 0, JSON.stringify(suite.results.filter(result => !result.passed)));
for (const category of REPORT_CATEGORIES) assert.equal(resolveReportCategory({ ...source, category }), category);
const reports = [
  { ...source, id: 'last', reportDate: '2026-10-31', uploadedAt: '2026-11-01T00:00:00Z' },
  { ...source, id: 'next', reportDate: '2026-11-01', uploadedAt: '2026-11-02T00:00:00Z' },
  { ...source, id: 'invalid', reportDate: 'invalid', uploadedAt: '' },
];
assert.deepEqual(filterMedicalReports(reports, { dateFilter: 'custom', customStartDate: '2026-10-01', customEndDate: '2026-10-31' }).map(report => report.id), ['last']);
assert.equal(filterMedicalReports(reports, { dateFilter: '30d' }, new Date('2026-10-31T12:00:00Z')).length, 1);
assert.deepEqual(sortMedicalReports(reports.slice(0, 2), 'upload_asc').map(report => report.id), ['last', 'next']);
assert.deepEqual(sortMedicalReports(reports.slice(0, 2), 'upload_desc').map(report => report.id), ['next', 'last']);
assert.equal(paginateMedicalReports(reports, 100, 2).currentPage, 2);
assert.equal(paginateMedicalReports([], 100, 2).totalItems, 0);
assert.equal(paginateMedicalReports(reports, NaN, 0).items.length, 3);
console.log(`Vault regression tests passed (${suite.total} existing cases, 10 category cases, date boundaries, upload sorting and pagination edge cases).`);
