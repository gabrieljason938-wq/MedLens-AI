import type {
  AnatomicalSystemId,
  LaboratoryCategory,
  LabParameter,
  ParameterExplanation,
  ParameterStatus,
  ReferenceClassification,
  UnitConversionDetail,
} from '../types/medical';

export interface PatientContext {
  age?: number;
  sex?: 'male' | 'female' | 'other';
}

export interface CanonicalMetadata {
  canonicalName: string;
  abbreviation: string;
  category: LaboratoryCategory;
  system: AnatomicalSystemId;
  organTarget: string;
  standardUnit: string;
  aliases: string[];
  explanation: ParameterExplanation;
  criticalLimits?: {
    low?: number;
    high?: number;
  };
}

/**
 * Comprehensive medical biomarker catalog with normalization aliases,
 * standard clinical categories, organ mappings, and patient-friendly explanations.
 */
export const CANONICAL_BIOMARKER_CATALOG: CanonicalMetadata[] = [
  // 1. Complete Blood Count
  {
    canonicalName: 'Hemoglobin',
    abbreviation: 'Hgb',
    category: 'Complete Blood Count',
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    standardUnit: 'g/dL',
    aliases: ['haemoglobin', 'hemoglobin', 'hgb', 'hb', 'serum hemoglobin'],
    explanation: {
      terminology: 'The iron-rich protein in red blood cells that binds and transports oxygen from the lungs to body tissues.',
      normalFunction: 'Maintains tissue oxygenation throughout all organ beds and facilitates carbon dioxide removal.',
      implication: 'Low levels indicate anemia or occult blood loss; high levels may reflect dehydration, smoking, or polycythemia.',
    },
    criticalLimits: { low: 7.0, high: 20.0 },
  },
  {
    canonicalName: 'Red Blood Cell Count',
    abbreviation: 'RBC',
    category: 'Complete Blood Count',
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    standardUnit: '10^6/µL',
    aliases: ['red blood cell count', 'rbc', 'erythrocytes', 'erythrocyte count', 'red blood count'],
    explanation: {
      terminology: 'Total number of circulating erythrocytes per microliter of whole blood.',
      normalFunction: 'Carries hemoglobin across microvascular networks for continuous cellular respiration.',
      implication: 'Decreased counts suggest bone marrow suppression, hemolysis, or deficiency anemias.',
    },
    criticalLimits: { low: 2.5, high: 7.0 },
  },
  {
    canonicalName: 'White Blood Cell Count',
    abbreviation: 'WBC',
    category: 'Complete Blood Count',
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    standardUnit: '10^3/µL',
    aliases: ['white blood cell count', 'wbc', 'leukocyte count', 'white blood count', 'total leucocyte count'],
    explanation: {
      terminology: 'Total population of circulating immune defense cells in peripheral blood.',
      normalFunction: 'Defends host tissue against bacterial, viral, fungal pathogens and coordinates immune clearance.',
      implication: 'Elevations typically reflect infection, acute inflammation, or physical stress; low counts indicate immune vulnerability.',
    },
    criticalLimits: { low: 2.0, high: 30.0 },
  },
  {
    canonicalName: 'Platelet Count',
    abbreviation: 'PLT',
    category: 'Complete Blood Count',
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    standardUnit: '10^3/µL',
    aliases: ['platelet count', 'platelets', 'plt', 'thrombocytes', 'thrombocyte count'],
    explanation: {
      terminology: 'Anucleate cytoplasmic cell fragments essential for primary hemostatic blood clotting.',
      normalFunction: 'Adheres to damaged endothelial blood vessel walls to form initial platelet plugs and stop bleeding.',
      implication: 'Low counts (thrombocytopenia) elevate bleeding and bruising risks; high counts indicate reactive thrombocytosis.',
    },
    criticalLimits: { low: 40, high: 1000 },
  },
  {
    canonicalName: 'Hematocrit',
    abbreviation: 'Hct',
    category: 'Complete Blood Count',
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    standardUnit: '%',
    aliases: ['hematocrit', 'hct', 'pcv', 'packed cell volume'],
    explanation: {
      terminology: 'Percentage of whole blood volume occupied by packed erythrocytes.',
      normalFunction: 'Indicates the proportion of cellular versus liquid plasma fractions in the vascular tree.',
      implication: 'Tracks closely with hemoglobin; low in hemodilution or anemia, elevated in hemoconcentration.',
    },
    criticalLimits: { low: 21, high: 60 },
  },

  // 2. Blood Glucose Tests
  {
    canonicalName: 'Fasting Blood Glucose',
    abbreviation: 'GLU',
    category: 'Blood glucose tests',
    system: 'metabolic',
    organTarget: 'Pancreas',
    standardUnit: 'mg/dL',
    aliases: ['fasting blood glucose', 'fasting glucose', 'fbs', 'glucose, fasting', 'blood sugar', 'glucose'],
    explanation: {
      terminology: 'Concentration of free circulating hexose sugar measured after an overnight fast (minimum 8 hours).',
      normalFunction: 'Serves as primary immediate cellular fuel, tightly regulated by pancreatic insulin and glucagon.',
      implication: 'Mild elevation indicates impaired fasting glucose; values >= 126 mg/dL on repeated testing indicate diabetes.',
    },
    criticalLimits: { low: 50, high: 400 },
  },
  {
    canonicalName: 'Hemoglobin A1c',
    abbreviation: 'HbA1c',
    category: 'Blood glucose tests',
    system: 'metabolic',
    organTarget: 'Pancreas',
    standardUnit: '%',
    aliases: ['hemoglobin a1c', 'hba1c', 'a1c', 'glycated hemoglobin', 'glycosylated hemoglobin'],
    explanation: {
      terminology: 'Fraction of hemoglobin with glucose molecules attached, reflecting average glycemia over 90-120 days.',
      normalFunction: 'Non-enzymatic glycation rate directly proportional to circulating plasma glucose exposure over red cell lifespan.',
      implication: '<5.7% is normal, 5.7%-6.4% indicates prediabetes, and >=6.5% establishes diabetes diagnostic threshold.',
    },
    criticalLimits: { high: 14.0 },
  },

  // 3. Lipid Profile
  {
    canonicalName: 'Total Cholesterol',
    abbreviation: 'CHOL',
    category: 'Lipid profile',
    system: 'cardiovascular',
    organTarget: 'Heart',
    standardUnit: 'mg/dL',
    aliases: ['total cholesterol', 'cholesterol total', 'chol', 'serum cholesterol'],
    explanation: {
      terminology: 'Total sum of cholesterol circulating across all lipoprotein carriers (LDL, HDL, and VLDL).',
      normalFunction: 'Essential structural building block of cell membranes and precursor for steroid hormones and bile acids.',
      implication: 'Elevated total cholesterol is an established modifiable risk factor for atherosclerotic vascular disease.',
    },
    criticalLimits: { high: 350 },
  },
  {
    canonicalName: 'LDL Cholesterol',
    abbreviation: 'LDL-C',
    category: 'Lipid profile',
    system: 'cardiovascular',
    organTarget: 'Heart',
    standardUnit: 'mg/dL',
    aliases: ['ldl cholesterol', 'ldl-c', 'ldl', 'low density lipoprotein', 'calculated ldl'],
    explanation: {
      terminology: 'Cholesterol packaged in low-density lipoproteins, often termed atherogenic or "bad" cholesterol.',
      normalFunction: 'Delivers synthesized lipids from hepatocytes to peripheral tissues for cellular maintenance.',
      implication: 'High levels penetrate vascular intima, undergo oxidation, and accelerate coronary artery plaque accumulation.',
    },
    criticalLimits: { high: 250 },
  },
  {
    canonicalName: 'HDL Cholesterol',
    abbreviation: 'HDL-C',
    category: 'Lipid profile',
    system: 'cardiovascular',
    organTarget: 'Heart',
    standardUnit: 'mg/dL',
    aliases: ['hdl cholesterol', 'hdl-c', 'hdl', 'high density lipoprotein'],
    explanation: {
      terminology: 'Cholesterol bound to dense lipoproteins, colloquially designated protective or "good" cholesterol.',
      normalFunction: 'Carries excess peripheral cholesterol back to the liver for excretion (reverse cholesterol transport).',
      implication: 'Higher levels (>40 mg/dL in males, >50 mg/dL in females) confer cardioprotective vascular resilience.',
    },
    criticalLimits: { low: 20 },
  },
  {
    canonicalName: 'Serum Triglycerides',
    abbreviation: 'TRIG',
    category: 'Lipid profile',
    system: 'cardiovascular',
    organTarget: 'Heart',
    standardUnit: 'mg/dL',
    aliases: ['triglycerides', 'trig', 'serum triglycerides', 'fasting triglycerides'],
    explanation: {
      terminology: 'Neutral lipids composed of three fatty acids esterified to a glycerol backbone.',
      normalFunction: 'Primary circulating storage form of excess metabolic calories utilized for muscular energy.',
      implication: 'Mild elevations contribute to cardiovascular risk; severe elevations (>500 mg/dL) increase acute pancreatitis risk.',
    },
    criticalLimits: { high: 500 },
  },

  // 4. Liver Function Tests
  {
    canonicalName: 'Alanine Aminotransferase',
    abbreviation: 'ALT',
    category: 'Liver function tests',
    system: 'hepatic',
    organTarget: 'Liver',
    standardUnit: 'U/L',
    aliases: ['alanine aminotransferase', 'alt', 'sgpt', 'alt (sgpt)', 'alanine transaminase'],
    explanation: {
      terminology: 'Cytoplasmic transaminase enzyme concentrated primarily in liver cells (hepatocytes).',
      normalFunction: 'Catalyzes amino acid conversion to pyruvate for glucose and cellular energy generation.',
      implication: 'Highly sensitive marker for liver cell membrane leakage resulting from fatty liver, medications, or viral hepatitis.',
    },
    criticalLimits: { high: 300 },
  },
  {
    canonicalName: 'Aspartate Aminotransferase',
    abbreviation: 'AST',
    category: 'Liver function tests',
    system: 'hepatic',
    organTarget: 'Liver',
    standardUnit: 'U/L',
    aliases: ['aspartate aminotransferase', 'ast', 'sgot', 'ast (sgot)', 'aspartate transaminase'],
    explanation: {
      terminology: 'Enzyme found within mitochondria and cytoplasm of liver cells, cardiac myocytes, and skeletal muscle.',
      normalFunction: 'Facilitates amino group transfer in cellular metabolism and Krebs cycle intermediates.',
      implication: 'Elevates in hepatocellular injury, cardiac infarction, or strenuous unaccustomed muscular exertion.',
    },
    criticalLimits: { high: 300 },
  },
  {
    canonicalName: 'Alkaline Phosphatase',
    abbreviation: 'ALP',
    category: 'Liver function tests',
    system: 'hepatic',
    organTarget: 'Liver',
    standardUnit: 'U/L',
    aliases: ['alkaline phosphatase', 'alp', 'alk phos', 'serum alp'],
    explanation: {
      terminology: 'Hydrolase enzyme anchored to canalicular membranes of hepatocytes and osteoblasts.',
      normalFunction: 'Removes phosphate groups from organic molecules in basic alkaline environments.',
      implication: 'Marked elevation suggests biliary tree duct obstruction, cholestasis, or heightened bone turnover.',
    },
    criticalLimits: { high: 450 },
  },
  {
    canonicalName: 'Total Bilirubin',
    abbreviation: 'TBIL',
    category: 'Liver function tests',
    system: 'hepatic',
    organTarget: 'Liver',
    standardUnit: 'mg/dL',
    aliases: ['total bilirubin', 'tbil', 'bilirubin total', 'bili total', 'serum bilirubin'],
    explanation: {
      terminology: 'Yellow pigment product resulting from normal reticuloendothelial degradation of heme molecules.',
      normalFunction: 'Conjugated by hepatocytes with glucuronic acid and excreted via bile into the duodenum.',
      implication: 'Elevations (>2.5 mg/dL) manifest visibly as jaundice or scleral icterus, reflecting biliary obstruction or hemolysis.',
    },
    criticalLimits: { high: 15.0 },
  },
  {
    canonicalName: 'Serum Albumin',
    abbreviation: 'ALB',
    category: 'Liver function tests',
    system: 'hepatic',
    organTarget: 'Liver',
    standardUnit: 'g/dL',
    aliases: ['albumin', 'alb', 'serum albumin'],
    explanation: {
      terminology: 'The most abundant circulating protein in human plasma, synthesized entirely by hepatocytes.',
      normalFunction: 'Provides 80% of intravascular oncotic colloidal pressure and transports hormones, ions, and medications.',
      implication: 'Low levels suggest chronic hepatic synthetic impairment, nephrotic urinary loss, or severe systemic inflammation.',
    },
    criticalLimits: { low: 2.0, high: 6.0 },
  },

  // 5. Kidney Function Tests
  {
    canonicalName: 'Serum Creatinine',
    abbreviation: 'CREAT',
    category: 'Kidney function tests',
    system: 'renal',
    organTarget: 'Kidneys',
    standardUnit: 'mg/dL',
    aliases: ['serum creatinine', 'creatinine', 'creat', 'cr'],
    explanation: {
      terminology: 'Stable metabolic breakdown product of skeletal muscle phosphocreatine.',
      normalFunction: 'Filtered uninhibited by renal glomeruli with minimal tubular secretion, serving as key clearance benchmark.',
      implication: 'Elevations reflect acute or chronic reductions in glomerular filtration capacity.',
    },
    criticalLimits: { high: 5.0 },
  },
  {
    canonicalName: 'Blood Urea Nitrogen',
    abbreviation: 'BUN',
    category: 'Kidney function tests',
    system: 'renal',
    organTarget: 'Kidneys',
    standardUnit: 'mg/dL',
    aliases: ['blood urea nitrogen', 'bun', 'urea nitrogen', 'serum urea', 'urea'],
    explanation: {
      terminology: 'Measurement of nitrogen contained within urea, a principal hepatic protein catabolic waste product.',
      normalFunction: 'Filtered at the renal glomerulus with reabsorption variable according to volume status and dehydration.',
      implication: 'Elevates in renal hypoperfusion, prerenal dehydration, excessive dietary protein, or intrinsic renal injury.',
    },
    criticalLimits: { high: 80 },
  },
  {
    canonicalName: 'Estimated GFR',
    abbreviation: 'eGFR',
    category: 'Kidney function tests',
    system: 'renal',
    organTarget: 'Kidneys',
    standardUnit: 'mL/min/1.73m²',
    aliases: ['estimated gfr', 'egfr', 'gfr', 'glomerular filtration rate'],
    explanation: {
      terminology: 'Calculated mathematical estimate of functional blood volume filtered per minute by renal glomeruli.',
      normalFunction: 'Primary clinical indicator of overall functioning nephron mass and chronic kidney disease staging.',
      implication: '>60 mL/min is normal; progressive declines below 60 denote mild, moderate, or severe renal impairment.',
    },
    criticalLimits: { low: 15 },
  },

  // 6. Thyroid Function Tests
  {
    canonicalName: 'Thyroid-Stimulating Hormone',
    abbreviation: 'TSH',
    category: 'Thyroid function tests',
    system: 'endocrine',
    organTarget: 'Thyroid',
    standardUnit: 'uIU/mL',
    aliases: ['thyroid-stimulating hormone', 'thyroid stimulating hormone', 'tsh', 'thyrotropin'],
    explanation: {
      terminology: 'Pituitary gland hormone regulating thyroid follicular synthesis and release of T4 and T3 hormones.',
      normalFunction: 'Governs basal systemic metabolic rate, heat generation, and heart rate through a negative feedback loop.',
      implication: 'Elevated TSH indicates primary hypothyroidism; depressed TSH indicates hyperthyroidism or pituitary suppression.',
    },
    criticalLimits: { low: 0.05, high: 15.0 },
  },

  // 7. Electrolyte Tests
  {
    canonicalName: 'Serum Sodium',
    abbreviation: 'Na',
    category: 'Electrolyte tests',
    system: 'renal',
    organTarget: 'Kidneys',
    standardUnit: 'mEq/L',
    aliases: ['serum sodium', 'sodium', 'na', 'serum na'],
    explanation: {
      terminology: 'The predominant extracellular cation in intravascular and interstitial fluids.',
      normalFunction: 'Determines circulating plasma osmolality and drives electrochemical gradients for neuromuscular transmission.',
      implication: 'Hyponatremia (<135 mEq/L) can cause neurological confusion and lethargy; hypernatremia reflects severe dehydration.',
    },
    criticalLimits: { low: 120, high: 160 },
  },
  {
    canonicalName: 'Serum Potassium',
    abbreviation: 'K',
    category: 'Electrolyte tests',
    system: 'cardiovascular',
    organTarget: 'Heart',
    standardUnit: 'mEq/L',
    aliases: ['serum potassium', 'potassium', 'k', 'serum k'],
    explanation: {
      terminology: 'The primary intracellular mineral cation in cardiac and skeletal muscle cells.',
      normalFunction: 'Governs resting cardiac membrane potentials and electrical impulse conduction across myocytes.',
      implication: 'Both hyperkalemia (>5.0 mEq/L) and hypokalemia (<3.5 mEq/L) predispose to serious cardiac dysrhythmias.',
    },
    criticalLimits: { low: 2.8, high: 6.0 },
  },
  {
    canonicalName: 'Serum Chloride',
    abbreviation: 'Cl',
    category: 'Electrolyte tests',
    system: 'renal',
    organTarget: 'Kidneys',
    standardUnit: 'mEq/L',
    aliases: ['serum chloride', 'chloride', 'cl'],
    explanation: {
      terminology: 'Major extracellular anion operating in tandem with sodium and bicarbonate.',
      normalFunction: 'Maintains fluid compartment neutrality and participates in gastric hydrochloric acid production.',
      implication: 'Assists in evaluating acid-base balance and calculating the diagnostic serum anion gap.',
    },
    criticalLimits: { low: 80, high: 120 },
  },
  {
    canonicalName: 'Serum Calcium',
    abbreviation: 'Ca',
    category: 'Electrolyte tests',
    system: 'musculoskeletal',
    organTarget: 'Skeletal System',
    standardUnit: 'mg/dL',
    aliases: ['serum calcium', 'calcium', 'ca', 'total calcium'],
    explanation: {
      terminology: 'Total circulating calcium circulating in ionized, protein-bound, and complexed forms.',
      normalFunction: 'Essential for bone mineral matrix crystallization, excitation-contraction coupling, and coagulative cascades.',
      implication: 'Elevations warrant parathyroid and oncologic investigation; reductions provoke tetany and neuromuscular twitching.',
    },
    criticalLimits: { low: 6.5, high: 13.0 },
  },

  // 8. Vitamin Tests
  {
    canonicalName: 'Vitamin D (25-OH)',
    abbreviation: 'Vit D',
    category: 'Vitamin tests',
    system: 'musculoskeletal',
    organTarget: 'Skeletal System',
    standardUnit: 'ng/mL',
    aliases: ['vitamin d', '25-oh vitamin d', '25-hydroxyvitamin d', 'vit d', 'calcidiol'],
    explanation: {
      terminology: 'Circulating pre-hormone formed in hepatocytes via hydroxylation of cholecalciferol.',
      normalFunction: 'Enhances intestinal absorption of calcium and phosphorus to preserve structural skeletal bone density.',
      implication: '<20 ng/mL signifies clinical deficiency; optimal ranges (30-50 ng/mL) promote skeletal and immune wellness.',
    },
    criticalLimits: { low: 10, high: 100 },
  },
  {
    canonicalName: 'Vitamin B12',
    abbreviation: 'Vit B12',
    category: 'Vitamin tests',
    system: 'hematologic',
    organTarget: 'Bone Marrow',
    standardUnit: 'pg/mL',
    aliases: ['vitamin b12', 'vit b12', 'b12', 'cobalamin', 'cyanocobalamin'],
    explanation: {
      terminology: 'Water-soluble cobalt-containing essential vitamin absorbed through intrinsic factor in the terminal ileum.',
      normalFunction: 'Cofactor for DNA synthesis in erythrocyte precursors and myelin maintenance in peripheral nerves.',
      implication: 'Deficiency induces macrocytic megaloblastic anemia and irreversible sensory peripheral neuropathy.',
    },
    criticalLimits: { low: 150 },
  },

  // 9. Urinalysis
  {
    canonicalName: 'Urine Protein',
    abbreviation: 'U-Prot',
    category: 'Urinalysis',
    system: 'renal',
    organTarget: 'Kidneys',
    standardUnit: 'mg/dL',
    aliases: ['urine protein', 'protein, urine', 'u-prot', 'protein (urinalysis)'],
    explanation: {
      terminology: 'Detection of albumin or globulins in a spot or 24-hour urine collection.',
      normalFunction: 'The intact glomerular podocyte filtration slit barrier strictly prevents albumin filtration into urine.',
      implication: 'Persistent proteinuria indicates glomerular endothelial injury or progressive nephropathy.',
    },
  },
  {
    canonicalName: 'Urine Glucose',
    abbreviation: 'U-Glu',
    category: 'Urinalysis',
    system: 'metabolic',
    organTarget: 'Kidneys',
    standardUnit: 'mg/dL',
    aliases: ['urine glucose', 'glucose, urine', 'u-glu', 'glycosuria'],
    explanation: {
      terminology: 'Qualitative or quantitative excretion of filtered glucose into the urine.',
      normalFunction: 'Under normal blood glucose conditions, proximal tubules completely reabsorb 100% of filtered glucose.',
      implication: 'Glucosuria appears when circulating blood glucose exceeds the renal threshold (approx. 180 mg/dL).',
    },
  },
  // 10. Inflammatory & Cardiac Biomarkers
  {
    canonicalName: 'High-Sensitivity C-Reactive Protein',
    abbreviation: 'hs-CRP',
    category: 'General Clinical Chemistry',
    system: 'cardiovascular',
    organTarget: 'Liver & Vascular Endothelium',
    standardUnit: 'mg/L',
    aliases: [
      'high-sensitivity c-reactive protein',
      'high sensitivity c-reactive protein',
      'hs-crp',
      'crp',
      'c-reactive protein',
      'hscrp',
    ],
    explanation: {
      terminology: 'Acute-phase hepatic reactant protein elevated during systemic inflammatory cascades.',
      normalFunction: 'Binds to exposed lysophospholipids on dead or damaged host cells to activate complement.',
      implication: 'Assesses subclinical atherogenic vascular inflammation; values > 2.0 mg/L indicate heightened risk.',
    },
    criticalLimits: { high: 10.0 },
  },
];

/**
 * Normalizes raw lab parameter text to its canonical metadata definition.
 * Employs strict exact matching followed by longest-alias boundary matching
 * to prevent sub-string collision (e.g. "Hemoglobin A1c" vs "Hemoglobin", "LDL Cholesterol" vs "Total Cholesterol").
 */
export function normalizeParameterName(rawName: string): CanonicalMetadata | null {
  if (!rawName) return null;
  const cleaned = rawName.trim().toLowerCase();

  // 1. Exact match on canonicalName, abbreviation, or exact alias
  for (const item of CANONICAL_BIOMARKER_CATALOG) {
    if (item.canonicalName.toLowerCase() === cleaned) return item;
    if (item.abbreviation.toLowerCase() === cleaned) return item;
    for (const alias of item.aliases) {
      if (alias.toLowerCase() === cleaned) return item;
    }
  }

  // 2. Substring match with word boundaries, preferring longest alias
  let bestMatch: CanonicalMetadata | null = null;
  let longestMatchLength = 0;

  for (const item of CANONICAL_BIOMARKER_CATALOG) {
    const candidateStrings = [
      item.canonicalName.toLowerCase(),
      ...item.aliases.map((a) => a.toLowerCase()),
    ];

    for (const candidate of candidateStrings) {
      const escaped = candidate.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i');
      if (regex.test(cleaned) && candidate.length > longestMatchLength) {
        bestMatch = item;
        longestMatchLength = candidate.length;
      }
    }
  }

  return bestMatch;
}

/**
 * Checks if two units are compatible and converts the measured value if required.
 * e.g. Glucose: mmol/L -> mg/dL, Cholesterol: mmol/L -> mg/dL.
 */
export function convertCompatibleUnits(
  value: number,
  measuredUnit: string,
  referenceUnit: string,
  biomarkerName: string
): UnitConversionDetail | null {
  const mUnit = (measuredUnit || '').trim().toLowerCase();
  const rUnit = (referenceUnit || '').trim().toLowerCase();

  if (!mUnit || !rUnit || mUnit === rUnit) return null;

  const bName = biomarkerName.toLowerCase();

  // Glucose conversion: mmol/L <-> mg/dL (Factor ~18.0182)
  if (bName.includes('glucose') || bName.includes('glu') || bName.includes('sugar')) {
    if (mUnit === 'mmol/l' && rUnit.includes('mg/dl')) {
      const factor = 18.0182;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor * 10) / 10,
        targetUnit: referenceUnit,
        factor,
      };
    }
    if (mUnit === 'mg/dl' && rUnit.includes('mmol/l')) {
      const factor = 1 / 18.0182;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor * 100) / 100,
        targetUnit: referenceUnit,
        factor,
      };
    }
  }

  // Cholesterol / HDL / LDL: mmol/L <-> mg/dL (Factor ~38.67)
  if (bName.includes('cholesterol') || bName.includes('hdl') || bName.includes('ldl')) {
    if (mUnit === 'mmol/l' && rUnit.includes('mg/dl')) {
      const factor = 38.67;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor * 10) / 10,
        targetUnit: referenceUnit,
        factor,
      };
    }
    if (mUnit === 'mg/dl' && rUnit.includes('mmol/l')) {
      const factor = 1 / 38.67;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor * 100) / 100,
        targetUnit: referenceUnit,
        factor,
      };
    }
  }

  // Triglycerides: mmol/L <-> mg/dL (Factor ~88.57)
  if (bName.includes('triglyceride')) {
    if (mUnit === 'mmol/l' && rUnit.includes('mg/dl')) {
      const factor = 88.57;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor * 10) / 10,
        targetUnit: referenceUnit,
        factor,
      };
    }
  }

  // Creatinine: mg/dL <-> µmol/L (Factor ~88.4)
  if (bName.includes('creatinine')) {
    if (mUnit === 'mg/dl' && (rUnit.includes('µmol') || rUnit.includes('umol'))) {
      const factor = 88.4;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor),
        targetUnit: referenceUnit,
        factor,
      };
    }
    if ((mUnit.includes('µmol') || mUnit.includes('umol')) && rUnit.includes('mg/dl')) {
      const factor = 1 / 88.4;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor * 100) / 100,
        targetUnit: referenceUnit,
        factor,
      };
    }
  }

  // Hemoglobin: g/dL <-> g/L (Factor 10)
  if (bName.includes('hemoglobin') || bName.includes('haemoglobin') || bName.includes('hgb')) {
    if (mUnit === 'g/dl' && rUnit === 'g/l') {
      const factor = 10;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor),
        targetUnit: referenceUnit,
        factor,
      };
    }
    if (mUnit === 'g/l' && rUnit === 'g/dl') {
      const factor = 0.1;
      return {
        originalValue: value,
        originalUnit: measuredUnit,
        convertedValue: Math.round(value * factor * 10) / 10,
        targetUnit: referenceUnit,
        factor,
      };
    }
  }

  return null;
}

/**
 * Parses numeric bounds from a verified report reference range string.
 * Supports:
 *  - Numeric intervals: "70 - 99", "3.5 to 5.0", "13.5 - 17.5"
 *  - Greater-than limits: "> 60", ">= 40", "greater than 40"
 *  - Less-than limits: "< 200", "<= 100", "less than 150"
 */
export function parseVerifiedReferenceRange(rangeStr: string): {
  min: number | null;
  max: number | null;
  isOneSided: boolean;
  type: 'interval' | 'upper_bound' | 'lower_bound' | 'qualitative' | 'missing';
} {
  if (!rangeStr || typeof rangeStr !== 'string') {
    return { min: null, max: null, isOneSided: false, type: 'missing' };
  }

  const clean = rangeStr.trim();
  const lower = clean.toLowerCase();

  if (
    lower === 'n/a' ||
    lower === 'none' ||
    lower === 'not reported in source' ||
    lower === 'see lab reference' ||
    lower === 'unspecified' ||
    clean.length === 0
  ) {
    return { min: null, max: null, isOneSided: false, type: 'missing' };
  }

  // Qualitative checks
  if (
    lower.includes('negative') ||
    lower.includes('non-reactive') ||
    lower.includes('normal') ||
    lower.includes('nil') ||
    lower.includes('absent')
  ) {
    return { min: null, max: null, isOneSided: false, type: 'qualitative' };
  }

  // Numeric interval [min, max]
  const intervalMatch = clean.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:-|–|to)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (intervalMatch) {
    const min = parseFloat(intervalMatch[1]);
    const max = parseFloat(intervalMatch[2]);
    if (!isNaN(min) && !isNaN(max)) {
      return { min, max, isOneSided: false, type: 'interval' };
    }
  }

  // One-sided upper threshold: "< 200"
  const upperMatch = clean.match(/(?:<|<=|less\s+than)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (upperMatch) {
    const max = parseFloat(upperMatch[1]);
    if (!isNaN(max)) {
      return { min: null, max, isOneSided: true, type: 'upper_bound' };
    }
  }

  // One-sided lower threshold: "> 60"
  const lowerMatch = clean.match(/(?:>|>=|greater\s+than)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (lowerMatch) {
    const min = parseFloat(lowerMatch[1]);
    if (!isNaN(min)) {
      return { min, max: null, isOneSided: true, type: 'lower_bound' };
    }
  }

  return { min: null, max: null, isOneSided: false, type: 'missing' };
}

export interface ClassificationResult {
  classification: ReferenceClassification;
  status: ParameterStatus;
  deviationPercent?: number;
  isEmergencyAlert: boolean;
  explanationNote: string;
  conversion?: UnitConversionDetail;
}

/**
 * Deterministic medical reference-range comparison algorithm.
 * Guarantees zero-hallucination, mathematical reference comparison based on
 * the verified medical report parameters.
 */
export function classifyParameterValue(
  value: number | null,
  displayValue: string,
  referenceRange: string,
  measuredUnit: string,
  biomarkerName: string,
  context?: PatientContext
): ClassificationResult {
  // 1. Missing or unreadable measured value
  if (value === null && (!displayValue || displayValue.toLowerCase().includes('review') || displayValue.toLowerCase().includes('unreadable'))) {
    return {
      classification: 'requires_verification',
      status: 'borderline',
      isEmergencyAlert: false,
      explanationNote: 'Measured analytical result was unreadable or absent in the source document.',
    };
  }

  const rangeInfo = parseVerifiedReferenceRange(referenceRange);

  // 2. Qualitative test results handling (e.g. Urinalysis "Negative", "Normal", "Trace")
  if (rangeInfo.type === 'qualitative' || (value === null && displayValue)) {
    const disp = (displayValue || '').trim().toLowerCase();
    const isQualNegative =
      disp === 'negative' ||
      disp === 'normal' ||
      disp === 'non-reactive' ||
      disp === 'nil' ||
      disp === 'not detected';

    if (isQualNegative) {
      return {
        classification: 'within_range',
        status: 'optimal',
        isEmergencyAlert: false,
        explanationNote: `Qualitative finding (${displayValue}) satisfies normal reference interval.`,
      };
    }

    if (disp === 'trace' || disp.includes('trace') || disp === '1+' || disp.includes('small')) {
      return {
        classification: 'above_range',
        status: 'borderline',
        isEmergencyAlert: false,
        explanationNote: `Trace qualitative analytical finding (${displayValue}) observed.`,
      };
    }

    if (
      disp.includes('positive') ||
      disp.includes('reactive') ||
      disp.includes('2+') ||
      disp.includes('3+') ||
      disp.includes('moderate') ||
      disp.includes('large')
    ) {
      return {
        classification: 'above_range',
        status: 'high',
        isEmergencyAlert: false,
        explanationNote: `Elevated qualitative finding (${displayValue}) requires clinical confirmation.`,
      };
    }

    // Unrecognized qualitative text
    return {
      classification: 'unclassified',
      status: 'optimal',
      isEmergencyAlert: false,
      explanationNote: `Qualitative result (${displayValue}) cannot be compared deterministically without standardized reference.`,
    };
  }

  // 3. Missing reference range -> Never invent a reference range!
  if (rangeInfo.type === 'missing' || (rangeInfo.min === null && rangeInfo.max === null)) {
    return {
      classification: 'unclassified',
      status: 'optimal',
      isEmergencyAlert: false,
      explanationNote: 'No reference interval was provided in source document; parameter is unclassified to avoid fabrication.',
    };
  }

  // 4. Numeric value evaluation with unit conversion
  let evalValue = value !== null ? value : parseFloat(displayValue);
  if (isNaN(evalValue)) {
    return {
      classification: 'requires_verification',
      status: 'borderline',
      isEmergencyAlert: false,
      explanationNote: 'Non-numeric analytical result requires manual verification.',
    };
  }

  let conversionDetail: UnitConversionDetail | undefined = undefined;

  // Extract reference unit from range string if present
  const refUnitMatch = referenceRange.match(/\b(mg\/dL|g\/dL|mmol\/L|µmol\/L|umol\/L|U\/L|IU\/L|mEq\/L|ng\/mL|pg\/mL|mcg\/dL|10\^3\/µL|10\^6\/µL|%|fl|pg|mL\/min)\b/i);
  const refUnit = refUnitMatch ? refUnitMatch[1] : measuredUnit;

  if (refUnit && measuredUnit && refUnit.toLowerCase() !== measuredUnit.toLowerCase()) {
    const conv = convertCompatibleUnits(evalValue, measuredUnit, refUnit, biomarkerName);
    if (conv) {
      conversionDetail = conv;
      evalValue = conv.convertedValue;
    }
  }

  // Retrieve canonical critical alert limits if available
  const canonical = normalizeParameterName(biomarkerName);
  const critLimits = canonical?.criticalLimits;

  // 5. Evaluation for numeric interval [min, max]
  if (rangeInfo.type === 'interval' && rangeInfo.min !== null && rangeInfo.max !== null) {
    const { min, max } = rangeInfo;

    // Within Range
    if (evalValue >= min && evalValue <= max) {
      return {
        classification: 'within_range',
        status: 'optimal',
        isEmergencyAlert: false,
        explanationNote: `Value (${evalValue} ${measuredUnit}) falls squarely within standard reference interval [${min} - ${max}].`,
        conversion: conversionDetail,
      };
    }

    // Above Range
    if (evalValue > max) {
      const devPct = Math.round(((evalValue - max) / max) * 100);
      const isCritical = (critLimits?.high && evalValue >= critLimits.high) || devPct >= 70;
      const isBorderline = devPct <= 10;

      return {
        classification: 'above_range',
        status: isCritical ? 'critical' : isBorderline ? 'borderline' : 'high',
        deviationPercent: devPct,
        isEmergencyAlert: isCritical,
        explanationNote: isCritical
          ? `Marked elevation (${devPct}% above threshold ${max}); requires prompt physician review.`
          : isBorderline
          ? `Mild borderline elevation (${devPct}% above threshold ${max}); non-emergency observation.`
          : `Analytical finding exceeds upper reference boundary (${devPct}% above ${max}).`,
        conversion: conversionDetail,
      };
    }

    // Below Range
    if (evalValue < min) {
      const devPct = Math.round(((min - evalValue) / min) * 100);
      const isCritical = (critLimits?.low && evalValue <= critLimits.low) || devPct >= 50;
      const isBorderline = devPct <= 10;

      return {
        classification: 'below_range',
        status: isCritical ? 'critical' : isBorderline ? 'borderline' : 'low',
        deviationPercent: devPct,
        isEmergencyAlert: isCritical,
        explanationNote: isCritical
          ? `Marked deficit (${devPct}% below lower boundary ${min}); warrants clinical evaluation.`
          : isBorderline
          ? `Mild borderline reduction (${devPct}% below threshold ${min}); non-emergency observation.`
          : `Analytical finding falls below lower reference boundary (${devPct}% below ${min}).`,
        conversion: conversionDetail,
      };
    }
  }

  // 6. Evaluation for One-Sided Upper Threshold ("< 200")
  if (rangeInfo.type === 'upper_bound' && rangeInfo.max !== null) {
    const max = rangeInfo.max;
    if (evalValue <= max) {
      return {
        classification: 'within_range',
        status: 'optimal',
        isEmergencyAlert: false,
        explanationNote: `Value (${evalValue} ${measuredUnit}) meets target threshold (<= ${max}).`,
        conversion: conversionDetail,
      };
    } else {
      const devPct = Math.round(((evalValue - max) / max) * 100);
      const isCritical = (critLimits?.high && evalValue >= critLimits.high) || devPct >= 70;
      const isBorderline = devPct <= 10;
      return {
        classification: 'above_range',
        status: isCritical ? 'critical' : isBorderline ? 'borderline' : 'high',
        deviationPercent: devPct,
        isEmergencyAlert: isCritical,
        explanationNote: `Value exceeds maximum acceptable cutoff (${devPct}% above ${max}).`,
        conversion: conversionDetail,
      };
    }
  }

  // 7. Evaluation for One-Sided Lower Threshold ("> 60")
  if (rangeInfo.type === 'lower_bound' && rangeInfo.min !== null) {
    const min = rangeInfo.min;
    if (evalValue >= min) {
      return {
        classification: 'within_range',
        status: 'optimal',
        isEmergencyAlert: false,
        explanationNote: `Value (${evalValue} ${measuredUnit}) satisfies minimum target threshold (>= ${min}).`,
        conversion: conversionDetail,
      };
    } else {
      const devPct = Math.round(((min - evalValue) / min) * 100);
      const isCritical = (critLimits?.low && evalValue <= critLimits.low) || devPct >= 50;
      const isBorderline = devPct <= 10;
      return {
        classification: 'below_range',
        status: isCritical ? 'critical' : isBorderline ? 'borderline' : 'low',
        deviationPercent: devPct,
        isEmergencyAlert: isCritical,
        explanationNote: `Value falls below desired minimum threshold (${devPct}% below ${min}).`,
        conversion: conversionDetail,
      };
    }
  }

  // Fallback
  return {
    classification: 'unclassified',
    status: 'optimal',
    isEmergencyAlert: false,
    explanationNote: 'Parameter cannot be evaluated deterministically.',
  };
}

/**
 * Summarizes parameters by their deterministic reference classification.
 */
export function summarizeClassifications(parameters: LabParameter[]): {
  total: number;
  withinRange: number;
  aboveRange: number;
  belowRange: number;
  unclassified: number;
  requiresVerification: number;
} {
  let withinRange = 0;
  let aboveRange = 0;
  let belowRange = 0;
  let unclassified = 0;
  let requiresVerification = 0;

  for (const p of parameters) {
    const cls = p.classification || (
      p.status === 'optimal'
        ? 'within_range'
        : p.status === 'high' || p.status === 'critical'
        ? 'above_range'
        : p.status === 'low'
        ? 'below_range'
        : 'within_range'
    );

    if (cls === 'within_range') withinRange++;
    else if (cls === 'above_range') aboveRange++;
    else if (cls === 'below_range') belowRange++;
    else if (cls === 'requires_verification') requiresVerification++;
    else unclassified++;
  }

  return {
    total: parameters.length,
    withinRange,
    aboveRange,
    belowRange,
    unclassified,
    requiresVerification,
  };
}
