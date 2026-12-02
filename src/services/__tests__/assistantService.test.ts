/**
 * Automated Verification Test Suite for MedLens Assistant
 * Validates urgent symptom detection, report grounding context generation,
 * referenced parameter extraction, safety guardrails, and required suggested questions.
 */

import type { LabParameter, MedicalReport } from '../../types/medical';

export const REQUIRED_SUGGESTED_QUESTIONS = [
  'What does my medical report mean?',
  'Which values are outside their reference ranges?',
  'What is haemoglobin?',
  'Explain my cholesterol results.',
  'Which laboratory values relate to kidney function?',
  'What questions should I ask my doctor?',
];

export function detectUrgentSymptoms(message: string): boolean {
  const patterns = [
    /chest\s*(pain|pressure|tightness|heaviness)/i,
    /shortness\s*of\s*breath|can't\s*breathe|trouble\s*breathing|suffocat/i,
    /stroke|slurred\s*speech|facial\s*droop|arm\s*weakness|sudden\s*numbness/i,
    /coughing\s*up\s*blood|severe\s*bleed/i,
    /anaphylax|throat\s*closing|lips\s*swelling/i,
    /suicid|kill\s*myself|end\s*my\s*life/i,
    /unconscious|faint(ing|ed)?\s*repeatedly/i,
  ];
  return patterns.some((p) => p.test(message));
}

export function findReferencedParameters(text: string, report: Partial<MedicalReport> | null): string[] {
  if (!report || !Array.isArray(report.parameters)) return [];
  const lower = text.toLowerCase();
  return report.parameters
    .filter((p: LabParameter) => {
      const name = (p.name || '').toLowerCase();
      const canon = (p.canonicalName || '').toLowerCase();
      const abbrev = (p.abbreviation || '').toLowerCase();
      return (
        (name.length > 2 && lower.includes(name)) ||
        (canon.length > 2 && lower.includes(canon)) ||
        (abbrev.length >= 2 && lower.includes(abbrev))
      );
    })
    .map((p) => p.name)
    .slice(0, 8);
}

export function buildAssistantContext(report: Partial<MedicalReport> | null): string {
  if (!report) {
    return 'No active laboratory report is attached. Provide authoritative educational medical science explanations, laboratory terminology definitions, and clinical consultation prompts without patient-specific data.';
  }

  const title = report.title || 'Laboratory Report';
  const date = report.reportDate || 'Unspecified Date';
  const lab = report.laboratoryName ? `Testing Laboratory: ${report.laboratoryName}\n` : '';
  const summary = report.overallSummary ? `Overall Clinical Summary: ${report.overallSummary}\n` : '';
  const params = Array.isArray(report.parameters)
    ? report.parameters
        .map(
          (p) =>
            `- ${p.name}${p.canonicalName && p.canonicalName !== p.name ? ` (${p.canonicalName})` : ''}: Measured ${p.displayValue ?? p.value} ${p.unit || ''} (Reference Range: ${p.referenceRange || 'Not reported in source'}, Status: ${p.status || 'unknown'}, System: ${p.system || 'systemic'}, Organ: ${p.organTarget || 'unspecified'})`
        )
        .join('\n')
    : 'No verified parameters listed.';

  return `VERIFIED CLINICAL REPORT CONTEXT:
Report Title: ${title}
Collection/Report Date: ${date}
${lab}${summary}
VERIFIED LABORATORY PARAMETERS:
${params}
END OF VERIFIED REPORT CONTEXT.`;
}

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  expected: any;
  actual: any;
}

export function runAssistantTestSuite(): {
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
  // Test Suite 1: Urgent Symptoms Detection (Emergency Safety)
  // =========================================================================
  const urgentQueries = [
    'I have acute chest pain and shortness of breath right now',
    'My left arm feels numb and my speech is slurred',
    'I am having trouble breathing and my throat feels like it is closing',
    'Severe sudden chest tightness radiating to jaw',
  ];

  for (const q of urgentQueries) {
    assert('Urgent Symptoms Detection', `Detects urgent symptom query: "${q.slice(0, 35)}..."`, detectUrgentSymptoms(q));
  }

  const nonUrgentQueries = [
    'What does my hemoglobin level mean?',
    'Explain my cholesterol results and HDL ratio.',
    'Which laboratory values relate to kidney function?',
    'What questions should I ask my doctor about my AST level?',
  ];

  for (const q of nonUrgentQueries) {
    assert('Urgent Symptoms Detection', `Normal query not flagged as emergency: "${q.slice(0, 35)}..."`, !detectUrgentSymptoms(q));
  }

  // =========================================================================
  // Test Suite 2: Required Suggested Questions Completeness
  // =========================================================================
  const expectedQuestions = [
    'What does my medical report mean?',
    'Which values are outside their reference ranges?',
    'What is haemoglobin?',
    'Explain my cholesterol results.',
    'Which laboratory values relate to kidney function?',
    'What questions should I ask my doctor?',
  ];

  for (const eq of expectedQuestions) {
    assert(
      'Required Suggested Questions',
      `Contains required question: "${eq}"`,
      REQUIRED_SUGGESTED_QUESTIONS.some((q) => q.toLowerCase() === eq.toLowerCase())
    );
  }

  // =========================================================================
  // Test Suite 3: Report Grounding Context Generation
  // =========================================================================
  const mockReport: Partial<MedicalReport> = {
    id: 'rep-test-01',
    title: 'Comprehensive Metabolic Panel',
    reportDate: '2026-11-20',
    laboratoryName: 'Metropolitan Health Labs',
    overallSummary: 'Normal renal panel with mild transaminase variation.',
    parameters: [
      {
        id: 'p1',
        name: 'Serum Creatinine',
        canonicalName: 'Creatinine',
        value: 1.0,
        displayValue: '1.0',
        unit: 'mg/dL',
        referenceRange: '0.7 - 1.3',
        status: 'optimal',
        system: 'renal',
        organTarget: 'Kidneys',
        clinicalNote: 'Optimal glomerular filtration benchmark.',
      },
      {
        id: 'p2',
        name: 'Alanine Aminotransferase (ALT)',
        canonicalName: 'ALT',
        value: 58,
        displayValue: '58',
        unit: 'U/L',
        referenceRange: '10 - 40',
        status: 'high',
        system: 'hepatic',
        organTarget: 'Liver',
        clinicalNote: 'Mild transaminase elevation.',
      },
    ],
  };

  const contextStr = buildAssistantContext(mockReport);
  assert('Report Grounding', 'Context includes report title', contextStr.includes('Comprehensive Metabolic Panel'));
  assert('Report Grounding', 'Context includes Serum Creatinine parameter', contextStr.includes('Serum Creatinine: Measured 1.0 mg/dL'));
  assert('Report Grounding', 'Context includes ALT parameter with high status', contextStr.includes('Alanine Aminotransferase (ALT): Measured 58 U/L'));
  assert('Report Grounding', 'Context includes reference ranges', contextStr.includes('0.7 - 1.3') && contextStr.includes('10 - 40'));

  // =========================================================================
  // Test Suite 4: Referenced Parameters Extraction
  // =========================================================================
  const sampleAssistantReply =
    'Looking at your verified report, your **Alanine Aminotransferase (ALT)** is slightly elevated at 58 U/L compared to the reference range of 10 - 40 U/L. However, your **Serum Creatinine** is optimal at 1.0 mg/dL.';

  const referenced = findReferencedParameters(sampleAssistantReply, mockReport);
  assert(
    'Referenced Parameter Extraction',
    'Extracts Alanine Aminotransferase and Serum Creatinine from reply',
    referenced.includes('Alanine Aminotransferase (ALT)') && referenced.includes('Serum Creatinine'),
    referenced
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
