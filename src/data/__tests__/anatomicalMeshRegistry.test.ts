/**
 * Automated Verification Test Suite for MedLens AI Parameter-to-Anatomy Mapping Registry
 * Tests bidirectional parameter-to-organ mappings, visual status indicator color coding,
 * mesh matching, honest missing-structure fallbacks, and educational non-disease disclaimers.
 */

import {
  ANATOMICAL_DISCLAIMER,
  NON_DISEASE_DISCLAIMER,
  PARAMETER_ANATOMICAL_MAPPINGS,
  ORGAN_MESH_REGISTRY,
  findAnatomicalMappingForParameter,
  findParametersForOrgan,
  findMatchingDiscoveredOrganForParameter,
  getParameterVisualIndicator,
  lookupOrganByMeshName,
} from '../anatomicalMeshRegistry';
import type { LabParameter, MedicalReport } from '../../types/medical';

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  expected: any;
  actual: any;
}

export function runAnatomicalRegistryTestSuite(): {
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

  function assertTrue(suite: string, testName: string, condition: boolean) {
    results.push({ suite, testName, passed: condition, expected: true, actual: condition });
  }

  // =========================================================================
  // Test Suite 1: Required Parameter-to-Anatomy Mappings
  // =========================================================================
  {
    // 1. Creatinine and Urea → Kidneys
    const crMapping = findAnatomicalMappingForParameter('Serum Creatinine');
    assertTrue('Required Mappings', 'Creatinine mapping exists', crMapping !== null);
    assertEqual('Required Mappings', 'Creatinine maps to renal system', crMapping?.targetSystem, 'renal');
    assertTrue('Required Mappings', 'Creatinine matches Kidney mesh pattern', crMapping?.meshPattern.test('Kidneyr') ?? false);

    const ureaMapping = findAnatomicalMappingForParameter('Blood Urea Nitrogen (BUN)');
    assertTrue('Required Mappings', 'Urea/BUN mapping exists', ureaMapping !== null);
    assertEqual('Required Mappings', 'Urea maps to renal system', ureaMapping?.targetSystem, 'renal');
    assertTrue('Required Mappings', 'Urea matches Kidneyl mesh pattern', ureaMapping?.meshPattern.test('Kidneyl') ?? false);

    // 2. ALT and AST → Liver
    const altMapping = findAnatomicalMappingForParameter('ALT');
    assertTrue('Required Mappings', 'ALT mapping exists', altMapping !== null);
    assertEqual('Required Mappings', 'ALT maps to hepatic system', altMapping?.targetSystem, 'hepatic');
    assertTrue('Required Mappings', 'ALT matches Liver mesh pattern', altMapping?.meshPattern.test('Liver') ?? false);

    const astMapping = findAnatomicalMappingForParameter('AST');
    assertTrue('Required Mappings', 'AST mapping exists', astMapping !== null);
    assertEqual('Required Mappings', 'AST maps to hepatic system', astMapping?.targetSystem, 'hepatic');

    // 3. Bilirubin → Liver and Biliary System
    const biliMapping = findAnatomicalMappingForParameter('Total Bilirubin');
    assertTrue('Required Mappings', 'Bilirubin mapping exists', biliMapping !== null);
    assertEqual('Required Mappings', 'Bilirubin maps to hepatic system', biliMapping?.targetSystem, 'hepatic');
    assertTrue('Required Mappings', 'Bilirubin matches Gallbladder', biliMapping?.meshPattern.test('Gallbladder') ?? false);

    // 4. TSH, T3 and T4 → Thyroid Gland
    const tshMapping = findAnatomicalMappingForParameter('TSH');
    assertTrue('Required Mappings', 'TSH mapping exists', tshMapping !== null);
    assertEqual('Required Mappings', 'TSH maps to endocrine system', tshMapping?.targetSystem, 'endocrine');
    assertTrue('Required Mappings', 'TSH matches Thyroid_gland', tshMapping?.meshPattern.test('Thyroid_gland') ?? false);

    const t4Mapping = findAnatomicalMappingForParameter('Free T4');
    assertTrue('Required Mappings', 'Free T4 mapping exists', t4Mapping !== null);
    assertEqual('Required Mappings', 'Free T4 maps to endocrine system', t4Mapping?.targetSystem, 'endocrine');

    // 5. Glucose and HbA1c → Pancreas and Metabolic System
    const gluMapping = findAnatomicalMappingForParameter('Fasting Glucose');
    assertTrue('Required Mappings', 'Glucose mapping exists', gluMapping !== null);
    assertEqual('Required Mappings', 'Glucose maps to endocrine system', gluMapping?.targetSystem, 'endocrine');
    assertTrue('Required Mappings', 'Glucose matches Pancreas', gluMapping?.meshPattern.test('Pancreas') ?? false);

    const hba1cMapping = findAnatomicalMappingForParameter('HbA1c');
    assertTrue('Required Mappings', 'HbA1c mapping exists', hba1cMapping !== null);
    assertEqual('Required Mappings', 'HbA1c maps to endocrine system', hba1cMapping?.targetSystem, 'endocrine');

    // 6. Cholesterol, HDL and LDL → Cardiovascular System
    const ldlMapping = findAnatomicalMappingForParameter('LDL Cholesterol');
    assertTrue('Required Mappings', 'LDL mapping exists', ldlMapping !== null);
    assertEqual('Required Mappings', 'LDL maps to cardiovascular system', ldlMapping?.targetSystem, 'cardiovascular');
    assertTrue('Required Mappings', 'LDL matches Left_ventricle', ldlMapping?.meshPattern.test('Left_ventricle') ?? false);

    const hdlMapping = findAnatomicalMappingForParameter('HDL Cholesterol');
    assertTrue('Required Mappings', 'HDL mapping exists', hdlMapping !== null);
    assertEqual('Required Mappings', 'HDL maps to cardiovascular system', hdlMapping?.targetSystem, 'cardiovascular');

    // 7. Hemoglobin and RBC → Blood and Circulatory System
    const hgbMapping = findAnatomicalMappingForParameter('Hemoglobin');
    assertTrue('Required Mappings', 'Hemoglobin mapping exists', hgbMapping !== null);
    assertEqual('Required Mappings', 'Hemoglobin maps to cardiovascular/blood system', hgbMapping?.targetSystem, 'cardiovascular');

    const rbcMapping = findAnatomicalMappingForParameter('Red Blood Cell Count');
    assertTrue('Required Mappings', 'RBC mapping exists', rbcMapping !== null);
    assertEqual('Required Mappings', 'RBC maps to cardiovascular/blood system', rbcMapping?.targetSystem, 'cardiovascular');

    // 8. WBC → Immune System
    const wbcMapping = findAnatomicalMappingForParameter('White Blood Cell Count');
    assertTrue('Required Mappings', 'WBC mapping exists', wbcMapping !== null);
    assertEqual('Required Mappings', 'WBC maps to immune system', wbcMapping?.targetSystem, 'immune');
    assertTrue('Required Mappings', 'WBC matches Spleen', wbcMapping?.meshPattern.test('Spleen') ?? false);

    // 9. Platelets → Blood and Circulatory System
    const pltMapping = findAnatomicalMappingForParameter('Platelet Count');
    assertTrue('Required Mappings', 'Platelets mapping exists', pltMapping !== null);
    assertEqual('Required Mappings', 'Platelets map to cardiovascular system', pltMapping?.targetSystem, 'cardiovascular');

    // 10. Calcium → Skeletal System & Regulatory Systems
    const caMapping = findAnatomicalMappingForParameter('Serum Calcium');
    assertTrue('Required Mappings', 'Calcium mapping exists', caMapping !== null);
    assertEqual('Required Mappings', 'Calcium maps to musculoskeletal system', caMapping?.targetSystem, 'musculoskeletal');
  }

  // =========================================================================
  // Test Suite 2: Visual Indicator Color Coding
  // =========================================================================
  {
    // Green for within-range
    const paramWithin: LabParameter = {
      id: 'p1',
      name: 'Serum Sodium',
      value: 140,
      displayValue: '140',
      unit: 'mEq/L',
      referenceRange: '135 - 145',
      referenceMin: 135,
      referenceMax: 145,
      status: 'optimal',
      classification: 'within_range',
      system: 'renal',
      organTarget: 'Kidneys',
      clinicalNote: 'Normal electrolyte balance.',
    };
    const indWithin = getParameterVisualIndicator(paramWithin);
    assertEqual('Visual Indicator', 'Within range returns green', indWithin.color, 'green');
    assertEqual('Visual Indicator', 'Within range label', indWithin.label, 'Within Range');

    // Red for above-range
    const paramAbove: LabParameter = {
      id: 'p2',
      name: 'Fasting Blood Glucose',
      value: 142,
      displayValue: '142',
      unit: 'mg/dL',
      referenceRange: '70 - 99',
      referenceMin: 70,
      referenceMax: 99,
      status: 'high',
      classification: 'above_range',
      system: 'endocrine',
      organTarget: 'Pancreas',
      clinicalNote: 'Elevated fasting glycemia.',
    };
    const indAbove = getParameterVisualIndicator(paramAbove);
    assertEqual('Visual Indicator', 'Above range returns red', indAbove.color, 'red');
    assertEqual('Visual Indicator', 'Above range label', indAbove.label, 'Above Range');

    // Amber for below-range
    const paramBelow: LabParameter = {
      id: 'p3',
      name: 'Hemoglobin',
      value: 10.2,
      displayValue: '10.2',
      unit: 'g/dL',
      referenceRange: '13.8 - 17.2',
      referenceMin: 13.8,
      referenceMax: 17.2,
      status: 'low',
      classification: 'below_range',
      system: 'cardiovascular',
      organTarget: 'Heart',
      clinicalNote: 'Reduced oxygen-carrying capacity.',
    };
    const indBelow = getParameterVisualIndicator(paramBelow);
    assertEqual('Visual Indicator', 'Below range returns amber', indBelow.color, 'amber');
    assertEqual('Visual Indicator', 'Below range label', indBelow.label, 'Below Range');

    // Grey for unclassified or requiring verification
    const paramUnclass: LabParameter = {
      id: 'p4',
      name: 'Experimental Biomarker',
      value: null,
      displayValue: 'Present',
      unit: '',
      referenceRange: 'Negative',
      status: 'optimal',
      classification: 'requires_verification',
      system: 'immune',
      organTarget: 'Spleen',
      clinicalNote: 'Verification required against laboratory source.',
    };
    const indUnclass = getParameterVisualIndicator(paramUnclass);
    assertEqual('Visual Indicator', 'Requires verification returns grey', indUnclass.color, 'grey');
    assertEqual('Visual Indicator', 'Requires verification label', indUnclass.label, 'Requires Verification');
  }

  // =========================================================================
  // Test Suite 3: Organ-to-Parameter Bidirectional Lookup
  // =========================================================================
  {
    const mockReport: MedicalReport = {
      id: 'rep-test-01',
      title: 'Comprehensive Metabolic & Lipid Panel',
      reportDate: '2026-11-20',
      uploadedAt: '2026-11-20T10:00:00Z',
      sourceFileName: 'lab_report.pdf',
      patientReference: 'PATIENT-TEST',
      sourceMimeType: 'application/pdf',
      overallSummary: 'Verified clinical laboratory report.',
      systemsAffected: ['renal', 'hepatic'],
      parameters: [
        {
          id: 'p-creat',
          name: 'Serum Creatinine',
          canonicalName: 'Creatinine',
          value: 1.1,
          displayValue: '1.1',
          unit: 'mg/dL',
          referenceRange: '0.7 - 1.3',
          referenceMin: 0.7,
          referenceMax: 1.3,
          status: 'optimal',
          classification: 'within_range',
          system: 'renal',
          organTarget: 'Kidneys',
          clinicalNote: 'Stable glomerular filtration.',
        },
        {
          id: 'p-alt',
          name: 'ALT (SGPT)',
          canonicalName: 'Alanine Aminotransferase (ALT)',
          value: 32,
          displayValue: '32',
          unit: 'U/L',
          referenceRange: '7 - 56',
          referenceMin: 7,
          referenceMax: 56,
          status: 'optimal',
          classification: 'within_range',
          system: 'hepatic',
          organTarget: 'Liver',
          clinicalNote: 'Normal hepatic cellular integrity.',
        },
        {
          id: 'p-ast',
          name: 'AST (SGOT)',
          canonicalName: 'Aspartate Aminotransferase (AST)',
          value: 28,
          displayValue: '28',
          unit: 'U/L',
          referenceRange: '10 - 40',
          referenceMin: 10,
          referenceMax: 40,
          status: 'optimal',
          classification: 'within_range',
          system: 'hepatic',
          organTarget: 'Liver',
          clinicalNote: 'Normal transaminase activity.',
        },
      ],
      insights: [],
      followUpRecommendations: [],
    };

    // Find parameters for Liver
    const liverParams = findParametersForOrgan('Liver', mockReport);
    assertEqual('Bidirectional Organ Lookup', 'Liver matches 2 transaminases (ALT & AST)', liverParams.length, 2);
    assertTrue('Bidirectional Organ Lookup', 'Liver results contain ALT', liverParams.some((item) => item.parameter.id === 'p-alt'));
    assertTrue('Bidirectional Organ Lookup', 'Liver results contain AST', liverParams.some((item) => item.parameter.id === 'p-ast'));

    // Find parameters for Kidney
    const kidneyParams = findParametersForOrgan('Kidneyr', mockReport);
    assertEqual('Bidirectional Organ Lookup', 'Kidneyr matches Creatinine', kidneyParams.length, 1);
    assertEqual('Bidirectional Organ Lookup', 'Kidney parameter is Creatinine', kidneyParams[0].parameter.name, 'Serum Creatinine');
    assertEqual('Bidirectional Organ Lookup', 'Creatinine indicator is green', kidneyParams[0].indicator.color, 'green');
  }

  // =========================================================================
  // Test Suite 4: Mesh Discovered vs Missing Structure Fallback
  // =========================================================================
  {
    const discoveredOrgansMock = [
      {
        rawName: 'Liver',
        displayName: 'Liver & Hepatic Lobes',
        meshUuid: 'uuid-mesh-liver',
        center: [0.15, 1.14, 0.15] as [number, number, number],
        radius: 0.18,
        layerId: 'visceral',
        system: 'hepatic' as const,
      },
      {
        rawName: 'Kidneyr',
        displayName: 'Right Kidney',
        meshUuid: 'uuid-mesh-kidneyr',
        center: [0.14, 0.98, -0.08] as [number, number, number],
        radius: 0.12,
        layerId: 'visceral',
        system: 'renal' as const,
      },
    ];

    // Check available structure: ALT -> Liver
    const altMapping = findAnatomicalMappingForParameter('ALT')!;
    const altResult = findMatchingDiscoveredOrganForParameter(altMapping, discoveredOrgansMock);
    assertTrue('Mesh Matching', 'Liver mesh is available', altResult.isAssetAvailable);
    assertEqual('Mesh Matching', 'Liver mesh matched UUID', altResult.matchedOrgan?.meshUuid, 'uuid-mesh-liver');

    // Check missing structure: Calcium -> Bone Skeleton (when skeletal layer is absent)
    const caMapping = findAnatomicalMappingForParameter('Serum Calcium')!;
    const caResult = findMatchingDiscoveredOrganForParameter(caMapping, discoveredOrgansMock);
    assertEqual('Mesh Matching', 'Osseous skeleton is unavailable in mock asset', caResult.isAssetAvailable, false);
    assertEqual('Mesh Matching', 'Matched organ is null for missing asset', caResult.matchedOrgan, null);
    assertTrue('Mesh Matching', 'Provides honest missing structure notice', typeof caResult.missingStructureMessage === 'string' && caResult.missingStructureMessage.length > 20);
  }

  // =========================================================================
  // Test Suite 5: Educational Non-Disease Disclaimers
  // =========================================================================
  {
    assertTrue('Educational Principles', 'Atlas disclaimer is defined', typeof ANATOMICAL_DISCLAIMER === 'string' && ANATOMICAL_DISCLAIMER.length > 40);
    assertTrue('Educational Principles', 'Non-disease disclaimer emphasizes educational association', NON_DISEASE_DISCLAIMER.includes('Educational physiological association only'));
    assertTrue('Educational Principles', 'Non-disease disclaimer excludes physical pathology', NON_DISEASE_DISCLAIMER.includes('do not constitute physical organ damage'));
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
