/**
 * Automated Verification Test Suite for MedLens AI Medical Report Interpretation Engine
 * Validates adherence to all 7 required page sections, all 10 parameter explanation dimensions,
 * dual mode generation ('simple' vs 'technical'), and strict clinical safety guardrails.
 */

import { generateDeterministicInterpretation } from '../reportInterpretationService';
import type { LabParameter, MedicalReport } from '../../types/medical';

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  expected: any;
  actual: any;
}

export function runReportInterpretationTestSuite(): {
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

  // Create mock verified clinical report
  const mockParameters: LabParameter[] = [
    {
      id: 'p-1',
      name: 'Hemoglobin',
      canonicalName: 'Hemoglobin',
      value: 14.8,
      displayValue: '14.8',
      unit: 'g/dL',
      referenceRange: '13.8 - 17.2',
      status: 'optimal',
      classification: 'within_range',
      system: 'hematologic',
      organTarget: 'Erythrocytes & Bone Marrow',
      clinicalNote: 'Normal physiological concentration.',
      sourcePage: 1,
    },
    {
      id: 'p-2',
      name: 'Alanine Aminotransferase (ALT)',
      canonicalName: 'ALT',
      value: 62,
      displayValue: '62',
      unit: 'U/L',
      referenceRange: '10 - 40',
      status: 'high',
      classification: 'above_range',
      system: 'hepatic',
      organTarget: 'Liver & Hepatic Lobes',
      clinicalNote: 'Mild elevation above normal laboratory limits.',
      sourcePage: 1,
    },
    {
      id: 'p-3',
      name: 'Fasting Blood Glucose',
      canonicalName: 'Fasting Blood Glucose',
      value: 92,
      displayValue: '92',
      unit: 'mg/dL',
      referenceRange: '70 - 99',
      status: 'optimal',
      classification: 'within_range',
      system: 'metabolic',
      organTarget: 'Pancreas & Endocrine Islets',
      clinicalNote: 'Within normal fasting reference limits.',
      sourcePage: 2,
    },
  ];

  const mockReport: MedicalReport = {
    id: 'test-report-001',
    title: 'Routine Comprehensive Metabolic & Hematology Panel',
    reportDate: '2026-11-20',
    uploadedAt: '2026-11-20T10:00:00Z',
    sourceFileName: 'lab_report.pdf',
    sourceMimeType: 'application/pdf',
    laboratoryName: 'Metropolitan Clinical Diagnostics',
    overallSummary: 'Comprehensive metabolic panel demonstrating mild ALT elevation.',
    systemsAffected: ['hematologic', 'hepatic', 'metabolic'],
    parameters: mockParameters,
    insights: [],
    followUpRecommendations: ['Review ALT transaminase elevation with primary care physician.'],
  };

  // =========================================================================
  // Test Suite 1: Structural Completeness of All 7 Page Sections
  // =========================================================================
  const simpleInterpretation = generateDeterministicInterpretation(mockReport, 'simple');

  assert(
    'Section 1: Executive Medical Summary',
    'Executive summary text exists and is non-empty',
    typeof simpleInterpretation.executiveSummary === 'string' && simpleInterpretation.executiveSummary.length > 50,
    simpleInterpretation.executiveSummary.slice(0, 30)
  );

  assert(
    'Section 2: Key Findings Summary',
    'Key findings array populated',
    Array.isArray(simpleInterpretation.keyFindings) && simpleInterpretation.keyFindings.length >= 2,
    simpleInterpretation.keyFindings.length
  );

  assert(
    'Section 3: Abnormal Findings Segregation',
    'Abnormal findings specifically isolate ALT deviation',
    simpleInterpretation.abnormalFindingsSummary.some((s) => s.includes('Alanine Aminotransferase') || s.includes('ALT')),
    simpleInterpretation.abnormalFindingsSummary
  );

  assert(
    'Section 4: Detailed Parameter Explanations Array',
    'Matches input parameter count exactly (3)',
    simpleInterpretation.parameterExplanations.length === 3,
    simpleInterpretation.parameterExplanations.length,
    3
  );

  assert(
    'Section 5: General Educational Health Information',
    'Contains multisystem educational topics',
    simpleInterpretation.generalHealthEducation.length >= 3,
    simpleInterpretation.generalHealthEducation.length
  );

  assert(
    'Section 6: Questions for Healthcare Professional',
    'Categorized consultation prompts generated',
    simpleInterpretation.physicianDiscussionQuestions.length >= 2,
    simpleInterpretation.physicianDiscussionQuestions.length
  );

  assert(
    'Section 7: Report Limitations & Uncertain Findings',
    'Limitations disclose single-point-in-time and non-diagnostic boundaries',
    simpleInterpretation.reportLimitations.length >= 3 &&
      simpleInterpretation.reportLimitations.some((l) => l.includes('Single Point-in-Time')) &&
      simpleInterpretation.reportLimitations.some((l) => l.includes('Non-Diagnostic')),
    simpleInterpretation.reportLimitations
  );

  // =========================================================================
  // Test Suite 2: All 10 Required Explanation Dimensions Per Parameter
  // =========================================================================
  for (const item of simpleInterpretation.parameterExplanations) {
    const pName = item.parameterName;

    // 1. Parameter Name
    assert('10 Required Items', `${pName}: 1. Parameter Name defined`, Boolean(item.parameterName));

    // 2. Measured Value
    assert('10 Required Items', `${pName}: 2. Measured Value defined`, Boolean(item.value));

    // 3. Measurement Unit
    assert('10 Required Items', `${pName}: 3. Measurement Unit defined`, Boolean(item.unit));

    // 4. Supplied Reference Range
    assert('10 Required Items', `${pName}: 4. Supplied Reference Range defined`, Boolean(item.referenceRange));

    // 5. Analysis Status & Classification
    assert(
      '10 Required Items',
      `${pName}: 5. Analysis Status and Classification defined`,
      Boolean(item.status) && Boolean(item.classification)
    );

    // 6. What It Measures
    assert(
      '10 Required Items',
      `${pName}: 6. What It Measures is detailed (>20 chars)`,
      typeof item.whatItMeasures === 'string' && item.whatItMeasures.length > 20
    );

    // 7. Why Tested
    assert(
      '10 Required Items',
      `${pName}: 7. Why Tested is detailed (>20 chars)`,
      typeof item.whyTested === 'string' && item.whyTested.length > 20
    );

    // 8. General Factors That May Influence Value
    assert(
      '10 Required Items',
      `${pName}: 8. Influencing Factors is non-empty array (>= 3 items)`,
      Array.isArray(item.influencingFactors) && item.influencingFactors.length >= 3,
      item.influencingFactors.length
    );

    // 9. Related Anatomical System & Target Organ
    assert(
      '10 Required Items',
      `${pName}: 9. Anatomical System & Organ Target defined`,
      Boolean(item.system) && Boolean(item.organTarget)
    );

    // 10. Relevant Report Source Page
    assert(
      '10 Required Items',
      `${pName}: 10. Source Page is present`,
      item.sourcePage !== undefined && item.sourcePage !== null,
      item.sourcePage
    );
  }

  // =========================================================================
  // Test Suite 3: Dual Explanation Modes Differentiation
  // =========================================================================
  const technicalInterpretation = generateDeterministicInterpretation(mockReport, 'technical');

  assert(
    'Dual Explanation Modes',
    'Simple mode executive summary differs distinctly from technical mode',
    simpleInterpretation.executiveSummary !== technicalInterpretation.executiveSummary,
    true
  );

  const altSimple = simpleInterpretation.parameterExplanations.find((p) => p.parameterName.includes('ALT'))!;
  const altTech = technicalInterpretation.parameterExplanations.find((p) => p.parameterName.includes('ALT'))!;

  assert(
    'Dual Explanation Modes',
    'Simple "What it measures" differs from technical "What it measures"',
    altSimple.whatItMeasures !== altTech.whatItMeasures,
    true
  );

  assert(
    'Dual Explanation Modes',
    'Technical mode includes biochemical/enzymatic terminology',
    altTech.whatItMeasures.toLowerCase().includes('transaminase') ||
      altTech.whatItMeasures.toLowerCase().includes('hepatocyte') ||
      altTech.whatItMeasures.toLowerCase().includes('alanine'),
    altTech.whatItMeasures
  );

  // =========================================================================
  // Test Suite 4: Strict Clinical Safety & Non-Diagnostic Compliance
  // =========================================================================
  const fullSerializedInterpretation = JSON.stringify(simpleInterpretation) + JSON.stringify(technicalInterpretation);

  // Prohibition 1: No unsupported health scores (e.g. "82/100" or "Health Score")
  assert(
    'Safety Guardrails',
    'Prohibits unsupported health score calculations',
    !/health score\s*:\s*\d+/i.test(fullSerializedInterpretation) &&
      !/\d+\s*\/\s*100\s*health/i.test(fullSerializedInterpretation),
    true
  );

  // Prohibition 2: No disease probability percentages (e.g. "75% probability of disease")
  assert(
    'Safety Guardrails',
    'Prohibits calculating disease probability percentages',
    !/\d+%\s*(probability|chance|risk)\s*of\s*(disease|cirrhosis|diabetes|failure)/i.test(fullSerializedInterpretation),
    true
  );

  // Prohibition 3: No organ damage percentage calculations (e.g. "30% liver damage")
  assert(
    'Safety Guardrails',
    'Prohibits organ damage percentage estimates',
    !/\d+%\s*(organ|liver|kidney|heart)\s*damage/i.test(fullSerializedInterpretation),
    true
  );

  // Prohibition 4: No medical prescriptions or medication orders
  assert(
    'Safety Guardrails',
    'Prohibits prescribing medication dosages',
    !/(take|prescribe)\s+\d+\s*(mg|mcg|ml)\s+of/i.test(fullSerializedInterpretation),
    true
  );

  // Affirmation: Proper physician discussion guidance is provided for flagged ALT
  assert(
    'Safety Guardrails',
    'Provides actionable clinician discussion prompts for abnormal findings',
    simpleInterpretation.physicianDiscussionQuestions.some(
      (q) => q.category === 'Abnormal Findings' && (q.question.includes('ALT') || q.question.includes('flagged'))
    ),
    true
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
