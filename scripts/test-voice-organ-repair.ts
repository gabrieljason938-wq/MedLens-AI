import {
  findAnatomicalMappingForParameter,
  findParametersForOrgan,
} from '../src/data/anatomicalMeshRegistry';
import { SYNTHETIC_PRIMARY_REPORT } from '../src/data/syntheticDemoData';
import { buildOrganNarrationScript } from '../src/services/voiceNarrationService';
import { validateTourStep } from '../src/services/tourStateMachine';
import { runTourStateMachineTestSuite } from '../src/services/__tests__/tourStateMachine.test';

function assert(cond: boolean, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

let passed = 0;
const test = (name: string, fn: () => void) => {
  fn();
  passed += 1;
  console.log(`  ✅ [PASS] ${name}`);
};

console.log('\n[MODULE: Organ Mapping & Multilingual Narration Regression]');

test('TSH maps strictly to Thyroid & Parathyroid Glands', () => {
  const m = findAnatomicalMappingForParameter('TSH');
  assert(Boolean(m && m.primaryOrganName.includes('Thyroid')), `Expected Thyroid, got ${m?.primaryOrganName}`);
});

test('Free T4 maps strictly to Thyroid & Parathyroid Glands', () => {
  const m = findAnatomicalMappingForParameter('Free T4');
  assert(Boolean(m && m.primaryOrganName.includes('Thyroid')), `Expected Thyroid, got ${m?.primaryOrganName}`);
});

test('Creatinine maps strictly to Kidneys & Glomerular Filtration', () => {
  const m = findAnatomicalMappingForParameter('Creatinine');
  assert(Boolean(m && m.primaryOrganName.includes('Kidneys')), `Expected Kidneys, got ${m?.primaryOrganName}`);
});

test('Fasting Glucose maps to Pancreas & Ductal Parenchyma', () => {
  const m = findAnatomicalMappingForParameter('Fasting Glucose');
  assert(Boolean(m && m.primaryOrganName.includes('Pancreas')), `Expected Pancreas, got ${m?.primaryOrganName}`);
});

test('Hemoglobin maps to Heart/Cardiovascular and NOT Pancreas', () => {
  const m = findAnatomicalMappingForParameter('Hemoglobin');
  assert(Boolean(m && m.targetSystem === 'cardiovascular' && !m.primaryOrganName.includes('Pancreas')), `Unexpected mapping: ${m?.primaryOrganName}`);
});

test('Pancreas organ parameter lookup excludes TSH, Free T4, and plain Hemoglobin', () => {
  const linked = findParametersForOrgan('Pancreas & Ductal Parenchyma', SYNTHETIC_PRIMARY_REPORT);
  const names = linked.map((l) => l.parameter.name.toLowerCase());
  assert(
    !names.some((n) => n.includes('tsh') || (n.includes('hemoglobin') && !n.includes('a1c')) || n.includes('thyroid')),
    `Found unrelated params on Pancreas: ${names.join(', ')}`
  );
});

test('Pancreas narration in Tamil describes Pancreas (never Thyroid, never English)', () => {
  const script = buildOrganNarrationScript({
    organName: 'Pancreas & Ductal Parenchyma',
    systemId: 'endocrine',
    report: SYNTHETIC_PRIMARY_REPORT,
    linkedParameter: null,
    relatedParameters: [],
    language: 'ta',
  });
  assert(script.fullText.includes('கணையம்'), `Expected Tamil pancreas term in: ${script.fullText}`);
  assert(!/thyroid/i.test(script.fullText) && !script.fullText.includes('தைராய்டு'), 'Must NOT contain thyroid narration on Pancreas');
  assert(!script.fullText.includes('The pancreas regulates'), 'Must NOT fall back to English function text');
});

test('Pancreas narration in Malayalam describes Pancreas (never Thyroid, never English)', () => {
  const script = buildOrganNarrationScript({
    organName: 'Pancreas & Ductal Parenchyma',
    systemId: 'endocrine',
    report: SYNTHETIC_PRIMARY_REPORT,
    linkedParameter: null,
    relatedParameters: [],
    language: 'ml',
  });
  assert(script.fullText.includes('പാൻക്രിയാസ്'), `Expected Malayalam pancreas term in: ${script.fullText}`);
  assert(!/thyroid/i.test(script.fullText) && !script.fullText.includes('തൈറോയ്ഡ്'), 'Must NOT contain thyroid narration on Pancreas');
});

test('Thyroid + TSH narration in Tamil & Malayalam uses Thyroid localized script', () => {
  const tshParam = SYNTHETIC_PRIMARY_REPORT.parameters.find((p) => p.name.toLowerCase().includes('tsh')) || {
    id: 'p-tsh',
    name: 'TSH',
    value: 2.4,
    displayValue: '2.4',
    unit: 'mIU/L',
    referenceRange: '0.4 - 4.0',
    status: 'optimal' as const,
    system: 'endocrine' as const,
    organTarget: 'Thyroid Gland',
    clinicalNote: '',
  };
  const taScript = buildOrganNarrationScript({
    organName: 'Thyroid & Parathyroid Glands',
    systemId: 'endocrine',
    report: SYNTHETIC_PRIMARY_REPORT,
    linkedParameter: tshParam,
    relatedParameters: [tshParam],
    language: 'ta',
  });
  const mlScript = buildOrganNarrationScript({
    organName: 'Thyroid & Parathyroid Glands',
    systemId: 'endocrine',
    report: SYNTHETIC_PRIMARY_REPORT,
    linkedParameter: tshParam,
    relatedParameters: [tshParam],
    language: 'ml',
  });
  assert(taScript.fullText.includes('தைராய்டு'), `Expected Tamil thyroid in: ${taScript.fullText}`);
  assert(mlScript.fullText.includes('തൈറോയ്ഡ്'), `Expected Malayalam thyroid in: ${mlScript.fullText}`);
});

test('validateTourStep rejects mismatched Pancreas + Thyroid narration', () => {
  const res = validateTourStep({
    stepId: 's1',
    reportId: 'r1',
    reportVersion: '1',
    anatomicalStructureId: 'pancreas',
    meshIds: ['Pancreas'],
    verifiedBiomarkerIds: ['glucose'],
    organDisplayName: 'Pancreas & Ductal Parenchyma',
    localizedBiologicalDescription: 'The thyroid gland produces hormones.',
    localizedMedicalExplanation: 'Test',
    narrationLanguage: 'en',
    narrationText: 'Test',
  });
  assert(!res.valid, 'Mismatched Pancreas+Thyroid step must be rejected');
});

const tourRes = runTourStateMachineTestSuite();
console.log(`\nALL TARGETED REGRESSION TESTS PASSED: ${passed + tourRes.passed}/${passed + tourRes.total}`);
