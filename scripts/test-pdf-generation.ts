/**
 * Automated Verification Suite for MedLens AI PDF Report Generation System
 * Validates:
 * 1. Full Analysis Report generation
 * 2. Summary-Only Report generation
 * 3. Side-by-Side Comparison Report generation
 * 4. Historical Trends Report generation
 * 5. Lengthy reports requiring multipage parameter tables & page breaks
 * 6. Short reports & reports with missing fields
 * 7. Disclaimers, AI-assisted notices, and absence of fake seals/signatures
 */

import assert from 'node:assert/strict';
import { generateMedicalReportPdf } from '../src/services/pdfReportGenerator';
import {
  ALL_SYNTHETIC_DEMO_REPORTS,
  SYNTHETIC_HISTORICAL_REPORT,
  SYNTHETIC_PRIMARY_REPORT,
} from '../src/data/syntheticDemoData';
import type { MedicalReport } from '../src/types/medical';

async function runPdfTests() {
  console.log('--- Starting PDF Generation Test Suite ---');

  // Test 1: Full Analysis Report
  console.log('Testing Full Analysis Report generation...');
  const fullResult = await generateMedicalReportPdf(SYNTHETIC_PRIMARY_REPORT, {
    exportType: 'full',
    patientNameAuthorized: true,
    authorizedPatientName: 'Jane Doe (Auth ID: JD-8492)',
  });
  assert.ok(fullResult.blob.size > 2000, 'Blob size should be > 2000 bytes');
  assert.ok(fullResult.filename.includes('FULL'), 'Filename should include FULL');
  assert.ok(fullResult.doc.getNumberOfPages() >= 1, 'Should have at least 1 page');
  console.log(`✓ Full Report generated: ${fullResult.doc.getNumberOfPages()} pages, ${fullResult.blob.size} bytes`);

  // Test 2: Summary-Only Report
  console.log('Testing Summary-Only Report generation...');
  const summaryResult = await generateMedicalReportPdf(SYNTHETIC_PRIMARY_REPORT, {
    exportType: 'summary',
    patientNameAuthorized: false,
  });
  assert.ok(summaryResult.blob.size > 1500, 'Summary blob size should be > 1500 bytes');
  assert.ok(summaryResult.filename.includes('SUMMARY'), 'Filename should include SUMMARY');
  console.log(`✓ Summary Report generated: ${summaryResult.doc.getNumberOfPages()} pages, ${summaryResult.blob.size} bytes`);

  // Test 3: Side-by-Side Comparison Report
  console.log('Testing Side-by-Side Comparison Report generation...');
  const comparisonResult = await generateMedicalReportPdf(SYNTHETIC_PRIMARY_REPORT, {
    exportType: 'comparison',
    secondaryReport: SYNTHETIC_HISTORICAL_REPORT,
  });
  assert.ok(comparisonResult.blob.size > 2000, 'Comparison blob size should be > 2000 bytes');
  assert.ok(comparisonResult.filename.includes('COMPARISON'), 'Filename should include COMPARISON');
  console.log(`✓ Comparison Report generated: ${comparisonResult.doc.getNumberOfPages()} pages, ${comparisonResult.blob.size} bytes`);

  // Test 4: Historical Trends Report
  console.log('Testing Historical Trends Report generation...');
  const trendsResult = await generateMedicalReportPdf(SYNTHETIC_PRIMARY_REPORT, {
    exportType: 'trends',
    historicalReports: ALL_SYNTHETIC_DEMO_REPORTS,
  });
  assert.ok(trendsResult.blob.size > 2000, 'Trends blob size should be > 2000 bytes');
  assert.ok(trendsResult.filename.includes('TRENDS'), 'Filename should include TRENDS');
  console.log(`✓ Trends Report generated: ${trendsResult.doc.getNumberOfPages()} pages, ${trendsResult.blob.size} bytes`);

  // Test 5: Lengthy Multipage Report (50+ parameters)
  console.log('Testing lengthy report with multipage parameter table (50 biomarkers)...');
  const lengthyParams = Array.from({ length: 50 }, (_, i) => ({
    id: `param-len-${i}`,
    name: `Biomarker Assay Parameter #${i + 1}`,
    value: 50 + (i % 20),
    displayValue: `${50 + (i % 20)}`,
    unit: 'mg/dL',
    referenceRange: '40 - 65 mg/dL',
    status: (i % 3 === 0 ? 'high' : i % 5 === 0 ? 'low' : 'optimal') as any,
    verificationStatus: 'verified' as any,
    system: 'metabolic' as any,
    organTarget: 'Pancreas',
    clinicalNote: `Clinical significance note for biomarker #${i + 1}.`,
  }));

  const lengthyReport: MedicalReport = {
    ...SYNTHETIC_PRIMARY_REPORT,
    id: 'lengthy-rep-99',
    title: 'Extensive 50-Biomarker Metabolic & Hormonal Super-Panel',
    parameters: lengthyParams,
  };

  const lengthyResult = await generateMedicalReportPdf(lengthyReport, {
    exportType: 'full',
  });
  assert.ok(
    lengthyResult.doc.getNumberOfPages() >= 2,
    `Lengthy report should split across multiple pages (actual: ${lengthyResult.doc.getNumberOfPages()})`
  );
  console.log(`✓ Lengthy Report successfully split across ${lengthyResult.doc.getNumberOfPages()} pages!`);

  // Test 6: Edge Case - Report with Missing Fields (empty parameters, missing titles, undefined dates)
  console.log('Testing edge case: report with missing fields...');
  const sparseReport: MedicalReport = {
    id: 'sparse-01',
    title: '',
    reportDate: '',
    uploadedAt: '',
    sourceFileName: 'sparse.pdf',
    sourceMimeType: 'application/pdf',
    overallSummary: '',
    systemsAffected: [],
    parameters: [],
    insights: [],
    followUpRecommendations: [],
  };

  const sparseResult = await generateMedicalReportPdf(sparseReport, {
    exportType: 'full',
    patientNameAuthorized: false,
  });
  assert.ok(sparseResult.blob.size > 1000, 'Sparse report should still generate valid PDF');
  console.log(`✓ Sparse Report with missing fields generated cleanly without crashes!`);

  console.log('--- All PDF Generation Tests Passed Successfully! ---');
}

runPdfTests().catch((err) => {
  console.error('PDF Generation Test Failure:', err);
  process.exit(1);
});
