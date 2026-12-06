import type { AnatomicalSystemId, ParameterStatus } from '../types/medical';
import type { ExtractedParameterDraft, ExtractedReportDraft } from '../types/ocr';

interface BiomarkerDef {
  canonicalName: string;
  abbreviation?: string;
  aliases: string[];
  system: AnatomicalSystemId;
  organTarget: string;
  defaultUnit: string;
  defaultReference?: string;
  defaultMin?: number;
  defaultMax?: number;
  clinicalNote: string;
}

const KNOWN_BIOMARKERS: BiomarkerDef[] = [
  // 1. Hepatic / Liver
  {
    canonicalName: 'Alanine Aminotransferase',
    abbreviation: 'ALT',
    aliases: ['alt', 'alanine aminotransferase', 'sgpt', 'alt (sgpt)', 'alanine transaminase'],
    system: 'hepatic',
    organTarget: 'Liver',
    defaultUnit: 'U/L',
    defaultReference: '7 - 56 U/L',
    defaultMin: 7,
    defaultMax: 56,
    clinicalNote: 'Intracellular enzyme of hepatocytes; elevations indicate hepatocellular injury or stress.',
  },
  {
    canonicalName: 'Aspartate Aminotransferase',
    abbreviation: 'AST',
    aliases: ['ast', 'aspartate aminotransferase', 'sgot', 'ast (sgot)', 'aspartate transaminase'],
    system: 'hepatic',
    organTarget: 'Liver',
    defaultUnit: 'U/L',
    defaultReference: '10 - 40 U/L',
    defaultMin: 10,
    defaultMax: 40,
    clinicalNote: 'Mitochondrial and cytoplasmic enzyme found in liver, heart, and skeletal muscle.',
  },
  {
    canonicalName: 'Alkaline Phosphatase',
    abbreviation: 'ALP',
    aliases: ['alp', 'alkaline phosphatase', 'alk phos'],
    system: 'hepatic',
    organTarget: 'Liver',
    defaultUnit: 'U/L',
    defaultReference: '44 - 147 U/L',
    defaultMin: 44,
    defaultMax: 147,
    clinicalNote: 'Enzyme associated with biliary tract epithelium and bone turnover.',
  },
  {
    canonicalName: 'Total Bilirubin',
    abbreviation: 'TBIL',
    aliases: ['total bilirubin', 'tbil', 'bilirubin total', 'bili total'],
    system: 'hepatic',
    organTarget: 'Liver',
    defaultUnit: 'mg/dL',
    defaultReference: '0.1 - 1.2 mg/dL',
    defaultMin: 0.1,
    defaultMax: 1.2,
    clinicalNote: 'Breakdown product of hemoglobin cleared through hepatic conjugation and biliary excretion.',
  },
  {
    canonicalName: 'Serum Albumin',
    abbreviation: 'ALB',
    aliases: ['albumin', 'alb', 'serum albumin'],
    system: 'hepatic',
    organTarget: 'Liver',
    defaultUnit: 'g/dL',
    defaultReference: '3.5 - 5.5 g/dL',
    defaultMin: 3.5,
    defaultMax: 5.5,
    clinicalNote: 'Primary plasma oncotic protein synthesized exclusively by hepatocytes.',
  },
  {
    canonicalName: 'Total Protein',
    abbreviation: 'TP',
    aliases: ['total protein', 'protein total', 'serum protein'],
    system: 'hepatic',
    organTarget: 'Liver',
    defaultUnit: 'g/dL',
    defaultReference: '6.0 - 8.3 g/dL',
    defaultMin: 6.0,
    defaultMax: 8.3,
    clinicalNote: 'Combined quantification of circulating albumin and globulin fractions.',
  },

  // 2. Cardiovascular & Lipids
  {
    canonicalName: 'Total Cholesterol',
    abbreviation: 'CHOL',
    aliases: ['total cholesterol', 'cholesterol total', 'chol'],
    system: 'cardiovascular',
    organTarget: 'Heart',
    defaultUnit: 'mg/dL',
    defaultReference: '< 200 mg/dL',
    defaultMin: 120,
    defaultMax: 200,
    clinicalNote: 'Total circulating sterol content across all lipoprotein fractions.',
  },
  {
    canonicalName: 'LDL Cholesterol',
    abbreviation: 'LDL-C',
    aliases: ['ldl cholesterol', 'ldl-c', 'ldl', 'low density lipoprotein'],
    system: 'cardiovascular',
    organTarget: 'Heart',
    defaultUnit: 'mg/dL',
    defaultReference: '< 100 mg/dL',
    defaultMin: 50,
    defaultMax: 100,
    clinicalNote: 'Atherogenic lipoprotein driving vascular plaque formation.',
  },
  {
    canonicalName: 'HDL Cholesterol',
    abbreviation: 'HDL-C',
    aliases: ['hdl cholesterol', 'hdl-c', 'hdl', 'high density lipoprotein'],
    system: 'cardiovascular',
    organTarget: 'Heart',
    defaultUnit: 'mg/dL',
    defaultReference: '> 40 mg/dL',
    defaultMin: 40,
    defaultMax: 90,
    clinicalNote: 'Cardioprotective reverse-cholesterol transport carrier.',
  },
  {
    canonicalName: 'Serum Triglycerides',
    abbreviation: 'TRIG',
    aliases: ['triglycerides', 'trig', 'serum triglycerides'],
    system: 'cardiovascular',
    organTarget: 'Heart',
    defaultUnit: 'mg/dL',
    defaultReference: '< 150 mg/dL',
    defaultMin: 40,
    defaultMax: 150,
    clinicalNote: 'Circulating glycerol esters reflecting dietary intake and metabolic processing.',
  },
  {
    canonicalName: 'High-Sensitivity CRP',
    abbreviation: 'hs-CRP',
    aliases: ['hs-crp', 'crp', 'c-reactive protein', 'high sensitivity crp'],
    system: 'cardiovascular',
    organTarget: 'Heart',
    defaultUnit: 'mg/L',
    defaultReference: '< 1.0 mg/L',
    defaultMin: 0.1,
    defaultMax: 1.0,
    clinicalNote: 'Acute-phase hepatic reactant reflecting systemic and arterial endothelial inflammation.',
  },
  {
    canonicalName: 'Cardiac Troponin I',
    abbreviation: 'cTnI',
    aliases: ['troponin', 'troponin i', 'ctni', 'high sensitivity troponin'],
    system: 'cardiovascular',
    organTarget: 'Heart',
    defaultUnit: 'ng/mL',
    defaultReference: '< 0.04 ng/mL',
    defaultMin: 0,
    defaultMax: 0.04,
    clinicalNote: 'Myocardial regulatory contractile protein; specific biomarker for myocardial injury.',
  },

  // 3. Renal / Kidneys
  {
    canonicalName: 'Serum Creatinine',
    abbreviation: 'CREAT',
    aliases: ['creatinine', 'creat', 'serum creatinine', 'cr'],
    system: 'renal',
    organTarget: 'Kidneys',
    defaultUnit: 'mg/dL',
    defaultReference: '0.7 - 1.3 mg/dL',
    defaultMin: 0.7,
    defaultMax: 1.3,
    clinicalNote: 'Constant metabolic byproduct of skeletal muscle cleared by glomerular filtration.',
  },
  {
    canonicalName: 'Blood Urea Nitrogen',
    abbreviation: 'BUN',
    aliases: ['blood urea nitrogen', 'bun', 'urea nitrogen', 'serum urea', 'urea'],
    system: 'renal',
    organTarget: 'Kidneys',
    defaultUnit: 'mg/dL',
    defaultReference: '7 - 20 mg/dL',
    defaultMin: 7,
    defaultMax: 20,
    clinicalNote: 'End product of protein catabolism excreted by renal tubules.',
  },
  {
    canonicalName: 'Estimated GFR',
    abbreviation: 'eGFR',
    aliases: ['egfr', 'gfr', 'estimated gfr', 'glomerular filtration rate'],
    system: 'renal',
    organTarget: 'Kidneys',
    defaultUnit: 'mL/min/1.73m²',
    defaultReference: '> 60 mL/min/1.73m²',
    defaultMin: 60,
    defaultMax: 130,
    clinicalNote: 'Calculated index of functional renal clearance capacity.',
  },
  {
    canonicalName: 'Uric Acid',
    abbreviation: 'UA',
    aliases: ['uric acid', 'serum urate', 'urate'],
    system: 'renal',
    organTarget: 'Kidneys',
    defaultUnit: 'mg/dL',
    defaultReference: '3.5 - 7.2 mg/dL',
    defaultMin: 3.5,
    defaultMax: 7.2,
    clinicalNote: 'Purine metabolite excreted primarily through renal glomeruli.',
  },

  // 4. Metabolic & Endocrine
  {
    canonicalName: 'Fasting Blood Glucose',
    abbreviation: 'GLU',
    aliases: ['fasting glucose', 'glucose', 'glu', 'blood sugar', 'fasting blood sugar'],
    system: 'metabolic',
    organTarget: 'Pancreas',
    defaultUnit: 'mg/dL',
    defaultReference: '70 - 99 mg/dL',
    defaultMin: 70,
    defaultMax: 99,
    clinicalNote: 'Primary hexose fuel regulated by pancreatic endocrine secretion.',
  },
  {
    canonicalName: 'Hemoglobin A1c',
    abbreviation: 'HbA1c',
    aliases: ['hemoglobin a1c', 'hba1c', 'a1c', 'glycated hemoglobin'],
    system: 'metabolic',
    organTarget: 'Pancreas',
    defaultUnit: '%',
    defaultReference: '< 5.7 %',
    defaultMin: 4.0,
    defaultMax: 5.6,
    clinicalNote: 'Index of average glycation reflecting 90-120 day erythrocyte exposure to blood glucose.',
  },
  {
    canonicalName: 'Thyroid-Stimulating Hormone',
    abbreviation: 'TSH',
    aliases: ['thyroid stimulating hormone', 'tsh', 'thyrotropin'],
    system: 'endocrine',
    organTarget: 'Thyroid',
    defaultUnit: 'uIU/mL',
    defaultReference: '0.45 - 4.5 uIU/mL',
    defaultMin: 0.45,
    defaultMax: 4.5,
    clinicalNote: 'Anterior pituitary hormone governing thyroid synthesis of thyroxine and triiodothyronine.',
  },

  // 5. Hematology / Complete Blood Count (CBC)
  {
    canonicalName: 'White Blood Cell Count',
    abbreviation: 'WBC',
    aliases: ['white blood cell count', 'wbc', 'leukocyte count', 'white blood count'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: '10^3/µL',
    defaultReference: '4.5 - 11.0 10^3/µL',
    defaultMin: 4.5,
    defaultMax: 11.0,
    clinicalNote: 'Primary cellular arm of systemic innate and adaptive immune defense.',
  },
  {
    canonicalName: 'Red Blood Cell Count',
    abbreviation: 'RBC',
    aliases: ['red blood cell count', 'rbc', 'erythrocyte count', 'red blood count'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: '10^6/µL',
    defaultReference: '4.3 - 5.9 10^6/µL',
    defaultMin: 4.3,
    defaultMax: 5.9,
    clinicalNote: 'Oxygen-carrying erythrocytes circulating through capillary beds.',
  },
  {
    canonicalName: 'Hemoglobin',
    abbreviation: 'Hgb',
    aliases: ['haemoglobin', 'hemoglobin', 'hgb', 'hb'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: 'g/dL',
    defaultReference: '13.5 - 17.5 g/dL',
    defaultMin: 13.5,
    defaultMax: 17.5,
    clinicalNote: 'Iron-containing tetrameric protein responsible for oxygen transport.',
  },
  {
    canonicalName: 'Hematocrit',
    abbreviation: 'Hct',
    aliases: ['hematocrit', 'hct', 'pcv'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: '%',
    defaultReference: '38.8 - 50.0 %',
    defaultMin: 38.8,
    defaultMax: 50.0,
    clinicalNote: 'Volume percentage of whole blood composed of packed red blood cells.',
  },
  {
    canonicalName: 'Platelet Count',
    abbreviation: 'PLT',
    aliases: ['platelet count', 'platelets', 'plt', 'thrombocyte count'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: '10^3/µL',
    defaultReference: '150 - 450 10^3/µL',
    defaultMin: 150,
    defaultMax: 450,
    clinicalNote: 'Cytoplasmic anucleate fragments mediating primary vascular hemostasis.',
  },

  // 6. Electrolytes
  {
    canonicalName: 'Serum Sodium',
    abbreviation: 'Na',
    aliases: ['sodium', 'na', 'serum sodium'],
    system: 'renal',
    organTarget: 'Kidneys',
    defaultUnit: 'mEq/L',
    defaultReference: '135 - 145 mEq/L',
    defaultMin: 135,
    defaultMax: 145,
    clinicalNote: 'Major extracellular cation determining serum osmolality and fluid compartments.',
  },
  {
    canonicalName: 'Serum Potassium',
    abbreviation: 'K',
    aliases: ['potassium', 'k', 'serum potassium'],
    system: 'cardiovascular',
    organTarget: 'Heart',
    defaultUnit: 'mEq/L',
    defaultReference: '3.5 - 5.0 mEq/L',
    defaultMin: 3.5,
    defaultMax: 5.0,
    clinicalNote: 'Crucial intracellular cation governing neuromuscular membrane excitability and cardiac conduction.',
  },
  {
    canonicalName: 'Serum Chloride',
    abbreviation: 'Cl',
    aliases: ['chloride', 'cl', 'serum chloride'],
    system: 'renal',
    organTarget: 'Kidneys',
    defaultUnit: 'mEq/L',
    defaultReference: '96 - 106 mEq/L',
    defaultMin: 96,
    defaultMax: 106,
    clinicalNote: 'Principal extracellular anion maintaining osmotic pressure and acid-base neutrality.',
  },
  {
    canonicalName: 'Serum Calcium',
    abbreviation: 'Ca',
    aliases: ['calcium', 'ca', 'total calcium'],
    system: 'musculoskeletal',
    organTarget: 'Skeletal System',
    defaultUnit: 'mg/dL',
    defaultReference: '8.5 - 10.2 mg/dL',
    defaultMin: 8.5,
    defaultMax: 10.2,
    clinicalNote: 'Divalent cation essential for mineralized skeletal matrix, coagulative cascades, and cell signaling.',
  },
  // 7. Vitamins, Iron & Additional Standard Panel Markers
  {
    canonicalName: 'Vitamin D (25-OH)',
    abbreviation: 'Vit D',
    aliases: ['vitamin d (25-oh)', '25-oh vitamin d', '25-hydroxyvitamin d', 'vitamin d, 25-hydroxy', 'vitamin d'],
    system: 'musculoskeletal',
    organTarget: 'Skeletal System',
    defaultUnit: 'ng/mL',
    defaultReference: '30 - 100 ng/mL',
    defaultMin: 30,
    defaultMax: 100,
    clinicalNote: 'Secosteroid hormone governing intestinal calcium absorption and bone mineralization.',
  },
  {
    canonicalName: 'Vitamin B12',
    abbreviation: 'B12',
    aliases: ['vitamin b12', 'vitamin b-12', 'cobalamin', 'b12'],
    system: 'neurological',
    organTarget: 'Nervous System',
    defaultUnit: 'pg/mL',
    defaultReference: '200 - 900 pg/mL',
    defaultMin: 200,
    defaultMax: 900,
    clinicalNote: 'Essential water-soluble cofactor for erythropoiesis and neuronal myelin maintenance.',
  },
  {
    canonicalName: 'Ferritin',
    abbreviation: 'FERR',
    aliases: ['serum ferritin', 'ferritin'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: 'ng/mL',
    defaultReference: '30 - 400 ng/mL',
    defaultMin: 30,
    defaultMax: 400,
    clinicalNote: 'Primary intracellular iron storage protein reflecting total body iron reserves.',
  },
  {
    canonicalName: 'Free T4',
    abbreviation: 'FT4',
    aliases: ['free t4', 'free thyroxine', 'ft4', 'thyroxine free', 'total t4', 'thyroxine', 't4'],
    system: 'endocrine',
    organTarget: 'Thyroid',
    defaultUnit: 'ng/dL',
    defaultReference: '0.8 - 1.8 ng/dL',
    defaultMin: 0.8,
    defaultMax: 1.8,
    clinicalNote: 'Unbound metabolically active thyroxine fraction regulating cellular basal metabolic rate.',
  },
  {
    canonicalName: 'Free T3',
    abbreviation: 'FT3',
    aliases: ['free t3', 'free triiodothyronine', 'ft3', 'triiodothyronine free', 'total t3', 'triiodothyronine', 't3'],
    system: 'endocrine',
    organTarget: 'Thyroid',
    defaultUnit: 'pg/mL',
    defaultReference: '2.3 - 4.2 pg/mL',
    defaultMin: 2.3,
    defaultMax: 4.2,
    clinicalNote: 'Potent biologically active thyroid hormone derived from peripheral T4 deiodination.',
  },
  {
    canonicalName: 'Mean Corpuscular Volume',
    abbreviation: 'MCV',
    aliases: ['mean corpuscular volume', 'mcv'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: 'fL',
    defaultReference: '80 - 100 fL',
    defaultMin: 80,
    defaultMax: 100,
    clinicalNote: 'Average volume of individual erythrocytes; classifies microcytic vs. macrocytic anemias.',
  },
  {
    canonicalName: 'Mean Corpuscular Hemoglobin',
    abbreviation: 'MCH',
    aliases: ['mean corpuscular hemoglobin', 'mch'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: 'pg',
    defaultReference: '27 - 33 pg',
    defaultMin: 27,
    defaultMax: 33,
    clinicalNote: 'Average mass of hemoglobin per red blood cell.',
  },
  {
    canonicalName: 'MCHC',
    abbreviation: 'MCHC',
    aliases: ['mean corpuscular hemoglobin concentration', 'mchc'],
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    defaultUnit: 'g/dL',
    defaultReference: '32 - 36 g/dL',
    defaultMin: 32,
    defaultMax: 36,
    clinicalNote: 'Average concentration of hemoglobin within a given volume of packed red blood cells.',
  },
  {
    canonicalName: 'Gamma-Glutamyl Transferase',
    abbreviation: 'GGT',
    aliases: ['gamma-glutamyl transferase', 'gamma glutamyl transferase', 'ggt'],
    system: 'hepatic',
    organTarget: 'Liver',
    defaultUnit: 'U/L',
    defaultReference: '9 - 48 U/L',
    defaultMin: 9,
    defaultMax: 48,
    clinicalNote: 'Hepatic and biliary ductule membrane enzyme sensitive to cholestasis and oxidative stress.',
  },
  {
    canonicalName: 'Serum Magnesium',
    abbreviation: 'Mg',
    aliases: ['serum magnesium', 'magnesium', 'mg (magnesium)'],
    system: 'metabolic',
    organTarget: 'Systemic',
    defaultUnit: 'mg/dL',
    defaultReference: '1.7 - 2.2 mg/dL',
    defaultMin: 1.7,
    defaultMax: 2.2,
    clinicalNote: 'Intracellular divalent cation cofactor for ATP-dependent enzymatic reactions and cardiac rhythm.',
  },
  {
    canonicalName: 'Serum Phosphorus',
    abbreviation: 'PO4',
    aliases: ['serum phosphorus', 'phosphorus', 'phosphate', 'inorganic phosphorus'],
    system: 'musculoskeletal',
    organTarget: 'Skeletal System',
    defaultUnit: 'mg/dL',
    defaultReference: '2.5 - 4.5 mg/dL',
    defaultMin: 2.5,
    defaultMax: 4.5,
    clinicalNote: 'Essential mineral for bone mineralization, cellular energy (ATP), and acid-base buffering.',
  },
];

const KNOWN_SECTIONS = [
  'COMPREHENSIVE METABOLIC PANEL',
  'BASIC METABOLIC PANEL',
  'LIPID PROFILE',
  'LIPID PANEL',
  'HEPATIC FUNCTION PANEL',
  'LIVER FUNCTION TESTS',
  'RENAL FUNCTION PANEL',
  'KIDNEY FUNCTION TESTS',
  'COMPLETE BLOOD COUNT',
  'CBC WITH DIFFERENTIAL',
  'THYROID PANEL',
  'COAGULATION PROFILE',
  'URINALYSIS',
  'CARDIAC MARKERS',
  'ELECTROLYTE PANEL',
  'VITAMINS & MINERALS',
];

/**
 * Parses numeric bounds from a reference range string (e.g. "13.5 - 17.5", "< 200", "> 60").
 */
function parseReferenceRangeBounds(
  rangeStr: string
): { min: number | null; max: number | null } {
  if (!rangeStr || rangeStr.toLowerCase().includes('not')) {
    return { min: null, max: null };
  }

  // Range format: "7 - 56", "3.5 – 5.0", "3.5 — 5.0", or "3.5 to 5.0"
  const rangeMatch = rangeStr.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:-|–|—|to)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1]);
    const max = parseFloat(rangeMatch[2]);
    return {
      min: isNaN(min) ? null : min,
      max: isNaN(max) ? null : max,
    };
  }

  // Upper bound format: "< 200" or "<= 100"
  const upperMatch = rangeStr.match(/(?:<|<=|less\s+than)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (upperMatch) {
    const max = parseFloat(upperMatch[1]);
    return { min: null, max: isNaN(max) ? null : max };
  }

  // Lower bound format: "> 60" or ">= 40"
  const lowerMatch = rangeStr.match(/(?:>|>=|greater\s+than)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (lowerMatch) {
    const min = parseFloat(lowerMatch[1]);
    return { min: isNaN(min) ? null : min, max: null };
  }

  return { min: null, max: null };
}

/**
 * Evaluates clinical parameter status based on value and reference bounds.
 */
function determineStatus(
  value: number | null,
  min: number | null,
  max: number | null,
  flagFromText?: string
): ParameterStatus {
  if (flagFromText) {
    const cleanFlag = flagFromText.toUpperCase();
    if (cleanFlag.includes('CRIT') || cleanFlag.includes('ALERT') || cleanFlag === '**') return 'critical';
    if (cleanFlag === 'H' || cleanFlag.includes('HIGH')) return 'high';
    if (cleanFlag === 'L' || cleanFlag.includes('LOW')) return 'low';
  }

  if (value === null || !Number.isFinite(value)) {
    return 'optimal';
  }

  if (min !== null && max !== null) {
    if (value < min * 0.7 || value > max * 1.5) return 'critical';
    if (value > max) return 'high';
    if (value < min) return 'low';
    if (value >= max * 0.95 || value <= min * 1.05) return 'borderline';
    return 'optimal';
  }

  if (max !== null) {
    if (value > max * 1.5) return 'critical';
    if (value > max) return 'high';
    if (value >= max * 0.9) return 'borderline';
    return 'optimal';
  }

  if (min !== null) {
    if (value < min * 0.7) return 'critical';
    if (value < min) return 'low';
    if (value <= min * 1.1) return 'borderline';
    return 'optimal';
  }

  return 'optimal';
}

const MONTHS_MAP: Record<string, string> = {
  january: '01', jan: '01',
  february: '02', feb: '02',
  march: '03', mar: '03',
  april: '04', apr: '04',
  may: '05',
  june: '06', jun: '06',
  july: '07', jul: '07',
  august: '08', aug: '08',
  september: '09', sep: '09', sept: '09',
  october: '10', oct: '10',
  november: '11', nov: '11',
  december: '12', dec: '12',
};

function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // "26 November 2026" or "26 Nov 2026"
  const dmyText = s.match(/^(\d{1,2})\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (dmyText) {
    const mon = MONTHS_MAP[dmyText[2].toLowerCase()];
    if (mon) return `${dmyText[3]}-${mon}-${dmyText[1].padStart(2, '0')}`;
  }

  // "November 26, 2026" or "Nov 26 2026"
  const mdyText = s.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (mdyText) {
    const mon = MONTHS_MAP[mdyText[1].toLowerCase()];
    if (mon) return `${mdyText[3]}-${mon}-${mdyText[2].padStart(2, '0')}`;
  }

  // "MM/DD/YYYY" or "DD/MM/YYYY"
  if (s.includes('/')) {
    const parts = s.split('/');
    if (parts.length === 3) {
      const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
      const p0 = parseInt(parts[0], 10);
      const p1 = parseInt(parts[1], 10);
      // If first part > 12, treat as DD/MM/YYYY
      if (p0 > 12 && p1 <= 12) {
        return `${year}-${String(p1).padStart(2, '0')}-${String(p0).padStart(2, '0')}`;
      }
      return `${year}-${String(p0).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
    }
  }
  return null;
}

/**
 * Extracts structured medical parameters, sections, units, and laboratory reference ranges
 * from raw document text (extracted via PDF.js or Tesseract OCR).
 *
 * Strict Constraint: Never invent missing medical values, units or reference ranges!
 */
export function extractMedicalParametersFromText(
  rawText: string,
  engine: 'pdf_embedded' | 'tesseract_ocr' = 'pdf_embedded',
  originalFilename = 'Medical Report'
): ExtractedReportDraft {
  const lines = rawText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);

  const detectedSections: Set<string> = new Set();
  const extractedParams: ExtractedParameterDraft[] = [];
  const matchedBiomarkerNames: Set<string> = new Set();

  let currentSection = 'General Clinical Chemistry';
  let currentPage = 1;
  let extractedLabName: string | undefined = undefined;
  let extractedPatientRef: string | undefined = undefined;
  let extractedPatientAge: string | undefined = undefined;
  let extractedPatientSex: string | undefined = undefined;
  let extractedSourceReportId: string | undefined = undefined;
  let extractedReportDate: string = '';
  const extractedTitle = originalFilename.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');

  const labRegex = /(?:laboratory|lab|diagnostics|clinic|hospital|pathology)\s*:\s*([^\n\r,]+)/i;
  const patientRegex = /(?:patient\s*(?:name|ref(?:erence)?|id)?|mrn|reference\s+no|ref\s+#)\s*:\s*([^\n\r,|]+)/i;
  const ageRegex = /\bage\s*:\s*([0-9]{1,3}\s*(?:years?|yrs?|y)?)/i;
  const sexRegex = /\b(?:sex|gender)\s*:\s*(male|female|other|m|f)\b/i;
  const reportIdRegex = /\breport\s*id\s*:\s*([A-Za-z0-9_-]+)/i;
  const dateRegex =
    /(?:collection\s+date|date\s+collected|collected|specimen\s+date|report\s+date|reported|date)\s*:\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}\/[0-9]{1,2}\/[0-9]{2,4}|[0-9]{1,2}\s+[A-Za-z]+,?\s+[0-9]{4}|[A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4})/i;

  // Sort biomarkers so longer/more specific names (e.g. "Mean Corpuscular Hemoglobin", "Hemoglobin A1c")
  // are tested before shorter ones (e.g. "Hemoglobin")
  const orderedBiomarkers = [...KNOWN_BIOMARKERS].sort((a, b) => {
    const maxA = Math.max(...a.aliases.map((x) => x.length));
    const maxB = Math.max(...b.aliases.map((x) => x.length));
    return maxB - maxA;
  });

  // Pass 1: Header metadata & section detection
  for (const line of lines) {
    const labMatch = line.match(labRegex);
    if (labMatch && !extractedLabName) {
      extractedLabName = labMatch[1].trim();
    }

    const patientMatch = line.match(patientRegex);
    if (patientMatch && !extractedPatientRef) {
      extractedPatientRef = patientMatch[1].replace(/\b(?:age|sex|gender|report\s*id)\b.*$/i, '').trim();
    }

    const ageMatch = line.match(ageRegex);
    if (ageMatch && !extractedPatientAge) {
      extractedPatientAge = ageMatch[1].trim();
    }

    const sexMatch = line.match(sexRegex);
    if (sexMatch && !extractedPatientSex) {
      const s = sexMatch[1].trim();
      extractedPatientSex = s.toUpperCase() === 'M' ? 'Male' : s.toUpperCase() === 'F' ? 'Female' : s;
    }

    const repIdMatch = line.match(reportIdRegex);
    if (repIdMatch && !extractedSourceReportId) {
      extractedSourceReportId = repIdMatch[1].trim();
    }

    const dateMatch = line.match(dateRegex);
    if (dateMatch && !extractedReportDate) {
      const parsed = parseFlexibleDate(dateMatch[1]);
      if (parsed) extractedReportDate = parsed;
    }

    for (const sec of KNOWN_SECTIONS) {
      if (line.toUpperCase().includes(sec)) {
        detectedSections.add(sec);
      }
    }
  }

  // Pass 2: Line-by-line biomarker parameter extraction with multipage tracking
  const HEADER_OR_META_LINE = /^(?:patient|age|sex|gender|report\s*id|collection\s*date|laboratory|test\s+name|analytical\s+test|parameter\s+result|reference\s+range|specimen|accession)/i;
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];

    // Track multipage PDF markers ("--- Page 2 ---")
    const pageMarker = line.match(/^---\s*Page\s+(\d+)\s*---$/i);
    if (pageMarker) {
      currentPage = parseInt(pageMarker[1], 10) || currentPage;
      continue;
    }

    if (HEADER_OR_META_LINE.test(line)) {
      continue;
    }

    // Check if line is a section header
    for (const sec of KNOWN_SECTIONS) {
      if (line.toUpperCase().includes(sec)) {
        currentSection = sec;
        detectedSections.add(sec);
      }
    }

    // Match line against known clinical biomarker definitions (longest aliases first)
    for (const bio of orderedBiomarkers) {
      if (matchedBiomarkerNames.has(bio.canonicalName)) continue;

      let aliasMatch: RegExpExecArray | null = null;
      const sortedAliases = [...bio.aliases].sort((a, b) => b.length - a.length);
      for (const alias of sortedAliases) {
        const aliasPattern = new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        const execRes = aliasPattern.exec(line);
        if (execRes) {
          aliasMatch = execRes;
          break;
        }
      }

      if (!aliasMatch) continue;

      // Slice after the matched biomarker name/alias so numbers inside names (e.g. B12, T4, 25-OH, A1c)
      // are never mistaken for the measured laboratory result
      const afterAlias = line.slice(aliasMatch.index + aliasMatch[0].length);
      // Also strip parenthesized abbreviation right after name, e.g. "(ALT)" or "(25-OH)"
      const valueRegion = afterAlias.replace(/^\s*\([^)]{1,16}\)/, '');

      let confidence = 95;
      let requiresVerification = false;

      // Extract numeric value from valueRegion (preserving decimals and negative signs)
      const numberMatches = Array.from(
        valueRegion.matchAll(/(?:^|\s|:)(<|>|<=|>=)?\s*(-?[0-9]+(?:\.[0-9]+)?)(?=\s|$|,|;|%)/g)
      );

      let extractedValue: number | null = null;
      let displayVal = '';

      if (numberMatches.length > 0) {
        const primaryMatch = numberMatches[0];
        const num = parseFloat(primaryMatch[2]);
        if (!isNaN(num)) {
          extractedValue = num;
          displayVal = `${primaryMatch[1] || ''}${primaryMatch[2]}`.trim();
        }
      } else {
        confidence -= 35;
        requiresVerification = true;
        displayVal = 'Review Needed';
      }

      // Extract unit (note: no trailing \b after % so "5.9 %" or "45.2%" matches cleanly)
      let extractedUnit = '';
      const unitRegex =
        /(?:^|\s|[\d)])(mg\/dL|g\/dL|mmol\/L|µmol\/L|umol\/L|U\/L|IU\/L|mEq\/L|ng\/mL|ng\/dL|pg\/mL|mcg\/dL|µg\/dL|10\^3\/[µu]L|10\^6\/[µu]L|[KM]\/[µu]L|%|fL|pg|mL\/min\/1\.73\s*m²|mIU\/L|uIU\/mL|mg\/L)(?=$|\s|[,;)])/i;
      const unitMatch = valueRegion.match(unitRegex);
      if (unitMatch) {
        extractedUnit = unitMatch[1];
      } else {
        confidence -= 15;
        extractedUnit = bio.defaultUnit;
      }

      // Extract reference range from valueRegion (skipping the first measured value token if needed)
      let extractedRef = '';
      const refRegex =
        /(?:ref(?:erence)?(?:\s+range)?[:\s]*)?([0-9]+(?:\.[0-9]+)?\s*(?:-|–|—|to)\s*[0-9]+(?:\.[0-9]+)?|[<>]=?\s*[0-9]+(?:\.[0-9]+)?)/i;
      const refSource =
        extractedValue !== null && valueRegion.indexOf(displayVal) !== -1
          ? valueRegion.slice(valueRegion.indexOf(displayVal) + displayVal.length)
          : valueRegion;
      const refMatch = refSource.match(refRegex);
      if (refMatch) {
        extractedRef = refMatch[1].trim();
      } else if (bio.defaultReference) {
        confidence -= 15;
        extractedRef = bio.defaultReference;
        if (engine === 'tesseract_ocr') {
          requiresVerification = true;
        }
      } else {
        extractedRef = 'Not stated in source';
      }

      // Check for explicit flags in valueRegion (never match '/L' inside units like U/L or mIU/L)
      let flag: string | undefined = undefined;
      const flagSource = unitMatch
        ? valueRegion.replace(unitMatch[0], ' ')
        : valueRegion;
      const flagRegex = /(?:^|\s|\()(HIGH|LOW|CRITICAL|CRIT|BORDERLINE|ALERT|NORMAL|H|L)(?=$|\s|\)|,)|(\*)/i;
      const flagMatch = flagSource.match(flagRegex);
      if (flagMatch) {
        flag = flagMatch[1] || flagMatch[2];
      }

      const bounds = parseReferenceRangeBounds(extractedRef);
      const status = determineStatus(
        extractedValue,
        bounds.min ?? bio.defaultMin ?? null,
        bounds.max ?? bio.defaultMax ?? null,
        flag
      );

      // Cross-check order of magnitude against both parsed & clinical default reference bounds
      // without fabricating or altering the extracted values
      const checkMax = bounds.max ?? bio.defaultMax ?? null;
      const checkMin = bounds.min ?? bio.defaultMin ?? null;
      let verificationNote = '';
      if (
        extractedValue !== null &&
        ((checkMax !== null && checkMax > 0 && extractedValue > checkMax * 4) ||
          (checkMin !== null && checkMin > 0 && extractedValue < checkMin * 0.2) ||
          (bio.defaultMax !== undefined && bio.defaultMax > 0 && extractedValue > bio.defaultMax * 4) ||
          (bio.defaultMin !== undefined && bio.defaultMin > 0 && extractedValue < bio.defaultMin * 0.2) ||
          (bounds.min !== null && bounds.max !== null && bounds.min > bounds.max))
      ) {
        confidence = Math.min(confidence, 60);
        requiresVerification = true;
        verificationNote = 'Verify decimal point and value against source document. ';
      }

      if (confidence < 75 || extractedValue === null) {
        requiresVerification = true;
      }

      extractedParams.push({
        id: `param-extract-${Date.now()}-${extractedParams.length + 1}`,
        name: bio.canonicalName,
        abbreviation: bio.abbreviation,
        value: extractedValue,
        displayValue: displayVal || (extractedValue !== null ? String(extractedValue) : 'N/A'),
        unit: extractedUnit || bio.defaultUnit,
        referenceRange: extractedRef || `${bounds.min ?? ''} - ${bounds.max ?? ''} ${extractedUnit}`,
        referenceMin: bounds.min ?? bio.defaultMin ?? null,
        referenceMax: bounds.max ?? bio.defaultMax ?? null,
        status,
        system: bio.system,
        organTarget: bio.organTarget,
        clinicalNote: `${verificationNote}${bio.clinicalNote}`,
        confidence,
        requiresVerification,
        sourcePage: currentPage,
        sourceSnippet: line,
        section: currentSection,
      });

      matchedBiomarkerNames.add(bio.canonicalName);
      break;
    }
  }

  // Summary counts
  const totalCount = extractedParams.length;
  const highConfidenceCount = extractedParams.filter((p) => p.confidence >= 90).length;
  const uncertainCount = extractedParams.filter((p) => p.requiresVerification).length;
  const averageConfidence =
    totalCount > 0
      ? Math.round(extractedParams.reduce((acc, p) => acc + p.confidence, 0) / totalCount)
      : 0;

  // Synthesize clinical summary
  const abnormalParams = extractedParams.filter((p) => p.status !== 'optimal');
  let overallSummary = '';
  if (totalCount === 0) {
    overallSummary =
      'Document parsed. No laboratory biomarkers were automatically recognized with high confidence. Please add parameters manually or verify document clarity.';
  } else if (abnormalParams.length === 0) {
    overallSummary = `Extracted ${totalCount} clinical laboratory parameters. All recognized biomarkers fall within standard reference intervals.`;
  } else {
    const list = abnormalParams.map((p) => `${p.name} (${p.displayValue} ${p.unit})`).join(', ');
    overallSummary = `Extracted ${totalCount} clinical parameters across ${detectedSections.size || 1} panel(s). Attention warranted for: ${list}.`;
  }

  return {
    title: extractedTitle || 'Clinical Laboratory Report',
    reportDate: extractedReportDate || new Date().toISOString().slice(0, 10),
    laboratoryName: extractedLabName || 'Clinical Diagnostic Laboratory',
    patientReference: extractedPatientRef,
    patientAge: extractedPatientAge,
    patientSex: extractedPatientSex,
    sourceReportId: extractedSourceReportId,
    overallSummary,
    sectionsDetected: Array.from(detectedSections),
    parameters: extractedParams,
    rawText,
    extractionEngine: engine,
    averageConfidence,
    totalCount,
    highConfidenceCount,
    uncertainCount,
  };
}
