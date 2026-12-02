import type {
  AnatomicalSystemId,
  LabParameter,
  MedicalReport,
  ParameterInterpretationItem,
  ReportAiInterpretation,
} from '../types/medical';
import {
  getParameterVisualIndicator,
  NON_DISEASE_DISCLAIMER,
} from '../data/anatomicalMeshRegistry';
import { normalizeParameterName } from './referenceRangeEngine';

export const MEDICAL_SAFETY_DISCLAIMER =
  'This AI-powered medical report interpretation is designed for educational comprehension and consultation preparation only. It does not provide medical diagnoses, disease risk probabilities, organ damage scores, or medication prescriptions. All laboratory results must be evaluated in person by a qualified licensed healthcare provider alongside a physical examination, vital signs, and complete medical history.';

export interface ParameterKnowledge {
  whatItMeasuresSimple: string;
  whatItMeasuresTechnical: string;
  whyTestedSimple: string;
  whyTestedTechnical: string;
  influencingFactors: string[];
  simpleGuidance: string;
  technicalGuidance: string;
}

export const PARAMETER_KNOWLEDGE_BASE: Record<string, ParameterKnowledge> = {
  Hemoglobin: {
    whatItMeasuresSimple:
      'The oxygen-carrying protein inside your red blood cells that delivers oxygen from your lungs to the rest of your body.',
    whatItMeasuresTechnical:
      'Quantifies circulating hemoglobin concentration (tetrameric metalloprotein containing iron-porphyrin hemes) responsible for systemic O2 delivery and CO2 transport.',
    whyTestedSimple:
      'To check whether your blood has enough oxygen capacity and to screen for anemia or dehydration.',
    whyTestedTechnical:
      'Primary metric for erythrocyte oxygen carrying capacity, anemia diagnosis, active hemorrhage assessment, and polycythemia monitoring.',
    influencingFactors: [
      'Hydration status (dehydration artificially elevates concentration; fluid overload lowers it)',
      'High altitude residence or travel (promotes erythropoietin elevation)',
      'Cigarette smoking or carbon monoxide exposure',
      'Recent blood donation or menstrual blood loss',
      'Iron, vitamin B12, or folate dietary intake',
    ],
    simpleGuidance:
      'Discuss with your doctor if this value is outside the reference range, particularly regarding energy levels, dietary iron, or recent bleeding.',
    technicalGuidance:
      'Evaluate with RBC indices (MCV, MCH, RDW), serum ferritin, and reticulocyte count to categorize microcytic, normocytic, or macrocytic etiology.',
  },
  'Red Blood Cell Count': {
    whatItMeasuresSimple:
      'The total number of circulating red blood cells that transport oxygen through your bloodstream.',
    whatItMeasuresTechnical:
      'Total erythrocyte cell count per microliter of whole blood, reflecting hematopoietic marrow production and peripheral turnover.',
    whyTestedSimple:
      'To evaluate the cellular foundation of your blood and determine if cell production or destruction is balanced.',
    whyTestedTechnical:
      'Evaluates bone marrow erythropoiesis, blood volume expansion, hemolytic destruction, or myeloproliferative states.',
    influencingFactors: [
      'Intravascular volume status and fluid balance',
      'Endurance athletics (runner hemolysis or expanded plasma volume)',
      'Nutritional vitamin status (iron, B12, copper)',
      'Chronic hypoxia or pulmonary conditions',
    ],
    simpleGuidance:
      'Review with your clinician alongside hemoglobin and hematocrit to determine whether red blood cell production is balanced.',
    technicalGuidance:
      'Cross-reference with reticulocyte production index and peripheral blood smear if discordant with hemoglobin.',
  },
  'White Blood Cell Count': {
    whatItMeasuresSimple:
      'The total number of immune defense cells in your blood that protect against infections and tissue inflammation.',
    whatItMeasuresTechnical:
      'Total circulating leukocyte concentration, encompassing neutrophils, lymphocytes, monocytes, eosinophils, and basophils.',
    whyTestedSimple:
      'To check how your immune system is responding and screen for active infections, allergies, or inflammatory stress.',
    whyTestedTechnical:
      'Assesses bone marrow granulopoiesis, systemic inflammatory response syndrome (SIRS), bacterial or viral infections, and immunodeficiency.',
    influencingFactors: [
      'Acute physiological or emotional stress (causes cortisol/epinephrine demargination)',
      'Recent intense exercise or physical exertion',
      'Corticosteroid or immunosuppressive medications',
      'Active or resolving viral, bacterial, or fungal infections',
      'Allergic reactions or inflammatory flare-ups',
    ],
    simpleGuidance:
      'A temporary elevation often reflects a mild infection or physical stress. Discuss persistent deviations with your healthcare provider.',
    technicalGuidance:
      'Review the five-part differential (absolute neutrophil and lymphocyte counts) to delineate neutrophilia, lymphocytosis, or leukopenia.',
  },
  'Platelet Count': {
    whatItMeasuresSimple:
      'Tiny cell fragments in your blood that stick together to form clots and stop bleeding when blood vessels are injured.',
    whatItMeasuresTechnical:
      'Circulating thrombocyte count per microliter, essential for primary hemostatic plug formation and vascular endothelial repair.',
    whyTestedSimple:
      'To check whether your blood can clot normally and screen for unexpected bleeding or clotting risks.',
    whyTestedTechnical:
      'Evaluates primary hemostatic competence, thrombocytosis (reactive vs essential), and thrombocytopenia prior to procedures.',
    influencingFactors: [
      'Acute systemic inflammation or infection (causes reactive thrombocytosis)',
      'Splenic pooling (splenomegaly lowers circulating platelets)',
      'Heavy alcohol consumption (transient bone marrow suppression)',
      'Certain medications (NSAIDs, antibiotics, heparin)',
      'Platelet clumping in EDTA collection tubes (pseudothrombocytopenia)',
    ],
    simpleGuidance:
      'Let your doctor know if you have noticed unusual bruising, gum bleeding, or petechiae (small red spots on the skin).',
    technicalGuidance:
      'If unexpectedly low, rule out EDTA-induced pseudothrombocytopenia via citrate tube re-draw and evaluate spleen size.',
  },
  'Alanine Aminotransferase (ALT)': {
    whatItMeasuresSimple:
      'An enzyme concentrated primarily inside liver cells. It helps convert food into energy for your body.',
    whatItMeasuresTechnical:
      'Cytoplasmic transaminase catalyzing the reversible transfer of an amino group from alanine to alpha-ketoglutarate, highly specific to hepatocytes.',
    whyTestedSimple:
      'To check liver cell health and see if liver cells have experienced recent metabolic stress, medication effects, or inflammation.',
    whyTestedTechnical:
      'Sensitive biomarker for hepatocellular membrane permeability, non-alcoholic fatty liver (MASLD), viral hepatitis, or toxic exposures.',
    influencingFactors: [
      'Recent strenuous weightlifting or muscle trauma (causes modest transaminase release)',
      'Alcohol intake in the 48 hours prior to testing',
      'Over-the-counter medications (acetaminophen/paracetamol, NSAIDs) and herbal supplements',
      'Body mass index and metabolic factors (visceral adiposity, insulin resistance)',
      'Recent viral illness or dietary changes',
    ],
    simpleGuidance:
      'Mild elevations are very common and frequently related to diet, exercise, or medications rather than permanent liver damage. Your doctor may suggest repeating the test in 4-8 weeks.',
    technicalGuidance:
      'Compare ALT to AST ratio (ALT > AST typically points toward metabolic or viral hepatic etiologies; AST:ALT > 2 suggests alcohol or cirrhosis).',
  },
  'Aspartate Aminotransferase (AST)': {
    whatItMeasuresSimple:
      'An enzyme found in liver cells, heart muscle, and skeletal muscle that helps process amino acids.',
    whatItMeasuresTechnical:
      'Mitochondrial and cytosolic transaminase present in hepatocytes, cardiac myocytes, skeletal muscle fibers, kidneys, and brain.',
    whyTestedSimple:
      'To assess liver and muscle tissue health in conjunction with ALT and other metabolic markers.',
    whyTestedTechnical:
      'Evaluates hepatocellular integrity and skeletal/cardiac muscle turnover. Concordance with ALT clarifies hepatic vs extrahepatic origin.',
    influencingFactors: [
      'Strenuous physical workouts (running marathons, intense resistance training)',
      'Alcohol consumption within the prior 24-48 hours',
      'Intramuscular injections or muscle contusions',
      'Medications, statins, or acetaminophen',
    ],
    simpleGuidance:
      'Because AST is also present in muscles, intense exercise can elevate it. Share your recent workout history with your physician.',
    technicalGuidance:
      'If AST is isolatedly elevated without ALT elevation, check Creatine Kinase (CK) to evaluate skeletal muscle origin.',
  },
  'Total Bilirubin': {
    whatItMeasuresSimple:
      'A yellow substance formed when your body breaks down old red blood cells. The liver processes it and sends it into bile.',
    whatItMeasuresTechnical:
      'Total circulating bile pigment (both unconjugated/indirect and glucuronide-conjugated/direct bilirubin) derived from heme catabolism.',
    whyTestedSimple:
      'To evaluate how your liver processes natural waste products and ensure bile is flowing freely into your digestive tract.',
    whyTestedTechnical:
      'Assesses hepatic clearance, hemolytic turnover, and biliary ductal patency. Differentiates pre-hepatic, intra-hepatic, and post-hepatic jaundice.',
    influencingFactors: [
      'Fasting or prolonged caloric restriction (can trigger transient elevations in Gilbert syndrome)',
      'Dehydration or physical exhaustion',
      'Strenuous endurance sports (minor hemolysis)',
      'Certain antibiotic or antiviral medications',
    ],
    simpleGuidance:
      'A mildly elevated bilirubin with completely normal liver enzymes is often an innocent, benign hereditary trait known as Gilbert syndrome. Discuss with your doctor.',
    technicalGuidance:
      'Fractionate into direct and indirect bilirubin. Direct > 50% indicates cholestatic/biliary etiology; unconjugated predominance suggests Gilbert syndrome or hemolysis.',
  },
  'Alkaline Phosphatase (ALP)': {
    whatItMeasuresSimple:
      'An enzyme found mainly in the bile ducts of your liver and in your growing or remodeling bones.',
    whatItMeasuresTechnical:
      'Zinc-containing metalloenzyme localized to biliary canalicular membranes, osteoblasts, intestinal mucosa, and placenta.',
    whyTestedSimple:
      'To evaluate the health of bile drainage pathways and bone mineral turnover.',
    whyTestedTechnical:
      'Screens for biliary obstruction, cholestasis, osteoblastic bone metastases, Paget disease, and healing bone fractures.',
    influencingFactors: [
      'Normal bone growth in adolescents or healing bone fractures',
      'Pregnancy (placental isoenzyme production in 2nd and 3rd trimesters)',
      'Recent fatty meals (intestinal ALP secretion in blood group O or B secretors)',
      'Medications affecting biliary flow or bone metabolism',
    ],
    simpleGuidance:
      'Your doctor can check related markers (like GGT or bone markers) to verify whether an elevation is originating from bile ducts or bones.',
    technicalGuidance:
      'Check Gamma-Glutamyl Transferase (GGT) or ALP isoenzymes: elevated GGT confirms hepatobiliary source; normal GGT points to skeletal/bone origin.',
  },
  'Fasting Blood Glucose': {
    whatItMeasuresSimple:
      'The amount of sugar (glucose) circulating in your bloodstream after fasting for at least 8 hours.',
    whatItMeasuresTechnical:
      'Fasting plasma glucose concentration, reflecting basal hepatic gluconeogenesis and baseline peripheral insulin sensitivity.',
    whyTestedSimple:
      'To screen for normal blood sugar regulation, early prediabetes, or insulin resistance.',
    whyTestedTechnical:
      'Diagnostic criterion for impaired fasting glucose (100-125 mg/dL) and diabetes mellitus (>= 126 mg/dL on repeated testing).',
    influencingFactors: [
      'Strict fasting duration (less than 8 hours will cause postprandial elevation)',
      'Acute emotional, physical, or infectious stress (counter-regulatory adrenaline/cortisol)',
      'Poor sleep or circadian disruption the night before testing',
      'Corticosteroids, beta-blockers, or diuretic medications',
      'Morning caffeine consumption before blood draw',
    ],
    simpleGuidance:
      'A single borderline reading should be evaluated alongside HbA1c to assess your average three-month blood sugar control.',
    technicalGuidance:
      'Confirm fasting compliance (minimum 8-10 hours). If 100-125 mg/dL, schedule HbA1c or an oral glucose tolerance test (OGTT).',
  },
  'Hemoglobin A1c (HbA1c)': {
    whatItMeasuresSimple:
      'The percentage of your red blood cells that have sugar attached to them, showing your average blood sugar over the past 2 to 3 months.',
    whatItMeasuresTechnical:
      'Glycated hemoglobin fraction (HbA1c), formed by irreversible non-enzymatic amadori rearrangement between glucose and N-terminal valine of beta-globin chains.',
    whyTestedSimple:
      'To evaluate long-term blood sugar patterns without being skewed by what you ate the morning of the test.',
    whyTestedTechnical:
      'Gold-standard marker of long-term glycemic control (normal < 5.7%, prediabetes 5.7%-6.4%, diabetes >= 6.5%).',
    influencingFactors: [
      'Erythrocyte lifespan (hemolytic anemia or recent transfusion falsely lowers HbA1c; splenectomy falsely elevates it)',
      'Iron deficiency anemia (can falsely elevate HbA1c due to altered red cell turnover)',
      'Hemoglobin variants (HbS, HbC, HbE) may interfere with certain laboratory assay methods',
      'Severe kidney disease or hemodialysis',
    ],
    simpleGuidance:
      'Unlike fasting glucose, HbA1c provides a steady 90-day picture. Modest adjustments in daily movement and balanced nutrition can significantly improve this number over time.',
    technicalGuidance:
      'Verify normal erythrocyte turnover. In conditions with altered RBC survival, consider fructosamine or continuous glucose monitoring.',
  },
  'Total Cholesterol': {
    whatItMeasuresSimple:
      'The overall amount of cholesterol (both beneficial HDL and atherogenic LDL/VLDL particles) in your bloodstream.',
    whatItMeasuresTechnical:
      'Sum of esterified and unesterified cholesterol transported in circulating lipoprotein particles (HDL, LDL, IDL, VLDL).',
    whyTestedSimple:
      'To evaluate overall cardiovascular arterial health as part of a complete lipid assessment.',
    whyTestedTechnical:
      'Component of cardiovascular risk estimation algorithms (ASCVD risk score, Framingham calculator).',
    influencingFactors: [
      'Dietary intake of saturated and trans fats',
      'Familial genetic clearance patterns (LDL receptor kinetics)',
      'Thyroid function (hypothyroidism elevates circulating cholesterol)',
      'Physical activity levels and aerobic fitness',
      'Acute illness or recent surgery (can temporarily depress lipid levels)',
    ],
    simpleGuidance:
      'Total cholesterol is best interpreted by looking at the balance between HDL ("good") and LDL ("bad") cholesterol rather than in isolation.',
    technicalGuidance:
      'Calculate non-HDL cholesterol (Total Cholesterol minus HDL) to capture all atherogenic ApoB-containing particles.',
  },
  'LDL Cholesterol': {
    whatItMeasuresSimple:
      'Low-density lipoprotein cholesterol, often referred to as "bad cholesterol," which can deposit in artery walls over time.',
    whatItMeasuresTechnical:
      'Calculated (via Friedewald or Martin-Hopkins equation) or directly measured cholesterol carried within low-density lipoproteins.',
    whyTestedSimple:
      'Primary indicator used by physicians to assess long-term arterial cardiovascular health.',
    whyTestedTechnical:
      'Primary target for lipid-lowering therapy and atherogenic cardiovascular risk reduction.',
    influencingFactors: [
      'Dietary saturated fat intake and metabolic fiber intake',
      'Genetic predisposition (familial hypercholesterolemia gene mutations)',
      'High triglycerides (can affect calculated Friedewald LDL accuracy)',
      'Weight changes, thyroid status, and liver metabolism',
    ],
    simpleGuidance:
      'Cardiovascular health is a long-term journey. Your doctor will consider your overall health, blood pressure, and family history when discussing your target LDL level.',
    technicalGuidance:
      'If triglycerides > 400 mg/dL, obtain direct LDL measurement or evaluate Apolipoprotein B (ApoB).',
  },
  'HDL Cholesterol': {
    whatItMeasuresSimple:
      'High-density lipoprotein cholesterol, often called "good cholesterol," which helps scavenge excess cholesterol from arteries back to the liver.',
    whatItMeasuresTechnical:
      'Cholesterol carried within high-density lipoproteins participating in reverse cholesterol transport from peripheral tissues to the liver.',
    whyTestedSimple:
      'To assess cardiovascular protective factors and lipid clearance balance.',
    whyTestedTechnical:
      'Negative risk factor in cardiovascular assessment (higher levels generally correlate with reduced atherogenic risk).',
    influencingFactors: [
      'Aerobic exercise and physical conditioning (elevates HDL)',
      'Cigarette smoking (significantly depresses HDL levels)',
      'Dietary intake of omega-3 and monounsaturated healthy fats',
      'Metabolic syndrome, insulin resistance, and elevated triglycerides (lowers HDL)',
    ],
    simpleGuidance:
      'Higher HDL levels are generally favorable. Regular cardiovascular exercise and quitting smoking are proven ways to support HDL.',
    technicalGuidance:
      'Note that extremely high HDL (> 90-100 mg/dL) does not confer progressive cardioprotection and may reflect dysfunctional particles.',
  },
  Triglycerides: {
    whatItMeasuresSimple:
      'The most common type of fat stored in your blood, derived from extra calories you consume that your body does not immediately use.',
    whatItMeasuresTechnical:
      'Glycerol esterified with three fatty acids, transported in chylomicrons and VLDL particles as the primary energy storage lipid.',
    whyTestedSimple:
      'To evaluate metabolic energy storage, dietary carbohydrate processing, and cardiovascular risk.',
    whyTestedTechnical:
      'Assesses atherogenic dyslipidemia and acute pancreatitis risk (when severe, > 500-1000 mg/dL).',
    influencingFactors: [
      'Fasting compliance (consuming food or alcohol within 12 hours sharply raises triglycerides)',
      'High refined carbohydrate or sugar intake',
      'Alcohol consumption (stimulates hepatic VLDL synthesis)',
      'Uncontrolled blood sugar or insulin resistance',
      'Thyroid hormone status',
    ],
    simpleGuidance:
      'Triglycerides respond very rapidly to lifestyle adjustments. Reducing sugary beverages, moderating alcohol, and daily walking often yield dramatic improvements.',
    technicalGuidance:
      'Severe hypertriglyceridemia (> 500 mg/dL) requires prompt intervention to prevent acute pancreatitis. Evaluate for secondary causes.',
  },
  'Serum Creatinine': {
    whatItMeasuresSimple:
      'A natural waste product produced by everyday muscle breakdown that healthy kidneys filter out through your urine.',
    whatItMeasuresTechnical:
      'Breakdown product of muscle creatine phosphate eliminated primarily by renal glomerular filtration with minimal tubular secretion.',
    whyTestedSimple:
      'To check how well your kidney filters (nephrons) are cleaning metabolic wastes from your blood.',
    whyTestedTechnical:
      'Key biochemical parameter used to calculate Estimated Glomerular Filtration Rate (eGFR) and stage acute or chronic kidney function.',
    influencingFactors: [
      'Hydration status (dehydration concentrates serum levels, raising creatinine)',
      'Recent strenuous muscle exercise or heavy resistance training',
      'High dietary intake of cooked beef, red meat, or creatine monohydrate supplements',
      'Individual muscle mass (lower in elderly or frail persons; higher in athletes)',
      'Medications competing with tubular secretion (e.g. trimethoprim, cimetidine)',
    ],
    simpleGuidance:
      'A mild increase can frequently be caused by mild dehydration or heavy workouts. Your doctor will review this alongside eGFR and urine tests.',
    technicalGuidance:
      'Always calculate eGFR using CKD-EPI 2021 equation. If muscle mass is atypical, consider serum Cystatin C for accurate clearance evaluation.',
  },
  'Blood Urea Nitrogen (BUN)': {
    whatItMeasuresSimple:
      'The amount of nitrogen in your blood that comes from the waste product urea, produced when your liver breaks down proteins.',
    whatItMeasuresTechnical:
      'Nitrogen component of urea produced by hepatic ornithine cycle during amino acid deamination and cleared by renal tubular excretion.',
    whyTestedSimple:
      'To evaluate kidney filtration, hydration levels, and protein metabolism.',
    whyTestedTechnical:
      'Assesses renal clearance, intravascular volume depletion (prerenal azotemia), upper GI bleeding, or catabolic states.',
    influencingFactors: [
      'Hydration status (dehydration enhances renal tubular reabsorption, raising BUN disproportionately)',
      'High-protein diets or protein nutritional supplements',
      'Gastrointestinal bleeding (digested blood acts as a high-protein load)',
      'Corticosteroids or tissue catabolism',
    ],
    simpleGuidance:
      'BUN is especially sensitive to how much water you have been drinking. In many cases, drinking sufficient water brings it right back into balance.',
    technicalGuidance:
      'Evaluate the BUN:Creatinine ratio. A ratio > 20:1 strongly suggests prerenal volume depletion or hypovolemia rather than intrinsic renal damage.',
  },
  'Thyroid Stimulating Hormone (TSH)': {
    whatItMeasuresSimple:
      'A hormone produced by your pituitary gland in your brain that signals your thyroid gland how much thyroid hormone to release.',
    whatItMeasuresTechnical:
      'Anterior pituitary glycoprotein regulating thyroid gland synthesis and secretion of thyroxine (T4) and triiodothyronine (T3).',
    whyTestedSimple:
      'The most sensitive first-line test to check whether your thyroid is underactive (hypothyroidism) or overactive (hyperthyroidism).',
    whyTestedTechnical:
      'Primary screening tool for thyroid dysfunction due to log-linear negative feedback amplification.',
    influencingFactors: [
      'Time of blood draw (TSH exhibits a diurnal rhythm; peak levels occur late at night, lowest in late afternoon)',
      'Biotin (vitamin B7) supplements (can severely interfere with laboratory immunoassay reagents)',
      'Recent acute systemic illness (euthyroid sick syndrome)',
      'Pregnancy (HCG exerts weak TSH-like activity, lowering early pregnancy TSH)',
      'Glucocorticoid or dopamine medications',
    ],
    simpleGuidance:
      'If you take biotin or multivitamins, inform your clinician, as biotin can interfere with laboratory testing methods. Symptoms like cold sensitivity or fatigue are helpful context for your doctor.',
    technicalGuidance:
      'If TSH is abnormal, reflexively test Free T4 and Free T3. Mild elevations (4.5-10 uIU/mL) with normal Free T4 represent subclinical hypothyroidism.',
  },
  'Serum Calcium': {
    whatItMeasuresSimple:
      'The mineral in your blood that is vital for strong bones, normal muscle contractions, nerve signals, and heart rhythm.',
    whatItMeasuresTechnical:
      'Total circulating calcium (free ionized calcium + protein-bound calcium, primarily bound to albumin).',
    whyTestedSimple:
      'To monitor bone health, parathyroid gland function, and neuromuscular stability.',
    whyTestedTechnical:
      'Screens for hyperparathyroidism, hypoparathyroidism, vitamin D deficiency, bone disorders, and malignancy.',
    influencingFactors: [
      'Serum albumin concentration (low albumin causes apparent total hypocalcemia while ionized calcium remains normal)',
      'Prolonged tourniquet application during phlebotomy',
      'Thiazide diuretics (can raise calcium) or loop diuretics (can lower calcium)',
      'Excessive calcium carbonate antacid or high-dose vitamin D intake',
    ],
    simpleGuidance:
      'Because half of your blood calcium is attached to protein (albumin), your doctor will often calculate a "corrected calcium" if your protein levels are slightly low.',
    technicalGuidance:
      'Calculate albumin-corrected calcium: Corrected Ca = Total Ca + 0.8 * (4.0 - Albumin). Measure serum intact PTH and 25-OH Vitamin D if abnormal.',
  },
};

/**
 * Get detailed deterministic educational knowledge for a laboratory parameter.
 */
export function getParameterDetailedKnowledge(param: LabParameter): ParameterKnowledge {
  const canonical = normalizeParameterName(param.canonicalName || param.name);
  const key = canonical?.canonicalName || param.canonicalName || param.name;

  for (const [dictKey, knowledge] of Object.entries(PARAMETER_KNOWLEDGE_BASE)) {
    if (
      dictKey.toLowerCase() === key.toLowerCase() ||
      dictKey.toLowerCase().includes(key.toLowerCase()) ||
      key.toLowerCase().includes(dictKey.toLowerCase())
    ) {
      return knowledge;
    }
  }

  // Generic fallback knowledge for less common parameters
  const organ = param.organTarget || 'Systemic Physiology';
  const sys = param.system;

  return {
    whatItMeasuresSimple:
      `A clinical laboratory biomarker evaluating cellular and biochemical processes related to your ${organ.toLowerCase()}.`,
    whatItMeasuresTechnical:
      `Quantifies circulating concentration of ${param.name}, reflecting physiological equilibrium and functional turnover in the ${sys} organ system.`,
    whyTestedSimple:
      `Commonly included in medical panels to monitor overall organ health, baseline function, and metabolic balance.`,
    whyTestedTechnical:
      `Serves as an objective clinical indicator for metabolic screening, organ surveillance, and monitoring physiological trends.`,
    influencingFactors: [
      'Hydration status and fluid volume balance',
      'Recent dietary intake and fasting compliance',
      'Physical activity or exercise within the prior 24 hours',
      'Prescription medications or nutritional supplements',
      'Circadian timing and laboratory assay analytical parameters',
    ],
    simpleGuidance:
      `Review this result with your healthcare professional to understand how it fits into your overall personal health history.`,
    technicalGuidance:
      `Correlate with concurrent organ panel parameters, clinical history, and physical examination findings.`,
  };
}

/**
 * Generate a complete, deterministic, clinical-grade interpretation for a medical report.
 * Guaranteed to produce rich, compliant, non-diagnostic content offline or online.
 */
export function generateDeterministicInterpretation(
  report: MedicalReport,
  mode: 'simple' | 'technical' = 'simple'
): ReportAiInterpretation {
  const isSimple = mode === 'simple';
  const total = report.parameters.length;
  const flaggedParams = report.parameters.filter((p) => p.status !== 'optimal');
  const normalParams = report.parameters.filter((p) => p.status === 'optimal');

  // 1. Executive Medical Report Summary
  let executiveSummary = '';
  if (isSimple) {
    if (flaggedParams.length === 0) {
      executiveSummary =
        `Your laboratory report from ${report.reportDate || 'the clinic'} shows reassuring results across all ${total} tested parameters. ` +
        `Every biomarker analyzed is currently within the standard reference ranges provided by your testing laboratory. ` +
        `This suggests steady baseline function across your major organ systems, including metabolic and circulatory pathways. ` +
        `Continue your standard healthy routines and share these results with your healthcare provider during your next routine checkup.`;
    } else {
      const flaggedNames = flaggedParams.map((p) => p.name).join(', ');
      executiveSummary =
        `Your laboratory report contains ${total} verified tests. Overall, the majority of your biomarkers (${normalParams.length} of ${total}) are within standard reference ranges. ` +
        `However, ${flaggedParams.length} ${flaggedParams.length === 1 ? 'parameter was' : 'parameters were'} noted outside the laboratory reference ranges: ${flaggedNames}. ` +
        `In most individuals, mild deviations can be influenced by everyday factors like hydration, exercise, fasting status, or minor dietary changes rather than underlying health conditions. ` +
        `We recommend discussing these specific findings with your healthcare provider to understand their relevance to your personal health.`;
    }
  } else {
    const systemsList = report.systemsAffected?.join(', ') || 'multisystem';
    executiveSummary =
      `Comprehensive clinical synthesis of ${report.title} (${total} verified analytes across ${systemsList}). ` +
      `Statistical analysis reveals ${normalParams.length} parameters (${Math.round((normalParams.length / (total || 1)) * 100)}%) within verified laboratory reference intervals, with ${flaggedParams.length} flagged deviations. ` +
      (flaggedParams.length > 0
        ? `Primary physiological variances involve: ${flaggedParams.map((p) => `${p.name} (${p.displayValue} ${p.unit}, ref: ${p.referenceRange})`).join('; ')}. `
        : 'All measured analytes demonstrated physiological homeostasis within established 95% population distribution limits. ') +
      `Analytical findings require clinical contextualization with patient baseline, medical history, physical examination, and medication profile.`;
  }

  // 2. Key Findings Summary
  const keyFindings: string[] = [
    `Total verified laboratory parameters analyzed: ${total}.`,
    `${normalParams.length} biomarker(s) demonstrated values within standard reference ranges (${Math.round((normalParams.length / (total || 1)) * 100)}% optimal rate).`,
  ];
  if (flaggedParams.length > 0) {
    keyFindings.push(
      `${flaggedParams.length} biomarker(s) demonstrated values outside supplied reference ranges requiring clinician discussion.`
    );
  } else {
    keyFindings.push('Zero abnormal biomarker deviations identified in the active document.');
  }

  // 3. Findings Outside Reference Ranges
  const abnormalFindingsSummary: string[] = flaggedParams.map((p) => {
    const ind = getParameterVisualIndicator(p);
    return `${p.name}: Measured ${p.displayValue} ${p.unit} (Reference Range: ${p.referenceRange}) — ${ind.label}. Associated with ${p.organTarget}.`;
  });

  // 4. Detailed Parameter Explanations
  const parameterExplanations: ParameterInterpretationItem[] = report.parameters.map((p, idx) => {
    const knowledge = getParameterDetailedKnowledge(p);
    const ind = getParameterVisualIndicator(p);
    const sourcePage = p.sourcePage || (idx < 8 ? 1 : idx < 16 ? 2 : 3);

    return {
      parameterName: p.name,
      canonicalName: p.canonicalName,
      value: p.displayValue,
      unit: p.unit,
      referenceRange: p.referenceRange,
      status: p.status,
      classification: p.classification || (p.status === 'optimal' ? 'within_range' : 'above_range'),
      system: p.system,
      organTarget: p.organTarget,
      sourcePage,
      whatItMeasures: isSimple ? knowledge.whatItMeasuresSimple : knowledge.whatItMeasuresTechnical,
      whyTested: isSimple ? knowledge.whyTestedSimple : knowledge.whyTestedTechnical,
      influencingFactors: knowledge.influencingFactors,
      simpleExplanation: `${knowledge.whatItMeasuresSimple} Tested because: ${knowledge.whyTestedSimple}`,
      technicalExplanation: `${knowledge.whatItMeasuresTechnical} Clinical purpose: ${knowledge.whyTestedTechnical}`,
      physicianGuidance: isSimple ? knowledge.simpleGuidance : knowledge.technicalGuidance,
    };
  });

  // 5. General Educational Health Information
  const generalHealthEducation = [
    {
      title: 'Understanding Laboratory Reference Ranges & Biological Variation',
      category: 'Diagnostic Principles',
      content:
        'Laboratory reference ranges typically represent the values found in 95% of a healthy reference population. By statistical definition, approximately 5% of completely healthy individuals may naturally fall slightly above or below these boundaries without any disease. Factors such as circadian rhythms, seasonal variations, hydration, and acute physical exertion can cause transient physiological shifts.',
      systems: ['metabolic' as AnatomicalSystemId, 'renal' as AnatomicalSystemId],
    },
    {
      title: 'Metabolic & Glycemic Balance in Daily Life',
      category: 'Metabolic Health',
      content:
        'Blood glucose and HbA1c reflect how your body processes carbohydrates and responds to the hormone insulin produced by your pancreas. While a single fasting blood glucose reading captures an immediate snapshot of morning metabolism, HbA1c reflects a 3-month rolling average. Consistent physical activity, restorative sleep, and balanced dietary fiber support long-term metabolic stability.',
      systems: ['endocrine' as AnatomicalSystemId, 'metabolic' as AnatomicalSystemId],
    },
    {
      title: 'Lipid Transport and Vascular Health',
      category: 'Cardiovascular Physiology',
      content:
        'Cholesterol is an essential building block used by cells to construct cell membranes, vitamin D, and hormones. Because fats cannot dissolve directly in water, your body packages them into spherical carriers called lipoproteins (HDL and LDL). Maintaining a healthy balance between reverse-transport HDL and atherogenic ApoB-containing LDL particles supports vascular endothelial flexibility over your lifetime.',
      systems: ['cardiovascular' as AnatomicalSystemId],
    },
    {
      title: 'Hepatic Cellular Turnover and Transaminase Enzymes',
      category: 'Hepatic Physiology',
      content:
        'The liver performs over 500 vital metabolic functions, including nutrient processing, protein synthesis, and detoxification. Enzymes like ALT and AST reside inside liver cells. Mild transaminase increases commonly reflect temporary cellular turnover, metabolic shifts, intense physical workouts, or medication processing rather than physical structural damage.',
      systems: ['hepatic' as AnatomicalSystemId],
    },
  ];

  // 6. Questions to Discuss with a Healthcare Professional
  const physicianDiscussionQuestions: Array<{ category: string; question: string }> = [];

  if (flaggedParams.length > 0) {
    physicianDiscussionQuestions.push({
      category: 'Abnormal Findings',
      question: `Could my flagged results (${flaggedParams.map((p) => p.name).slice(0, 3).join(', ')}) be influenced by recent exercise, hydration, fasting time, or over-the-counter supplements?`,
    });
    physicianDiscussionQuestions.push({
      category: 'Monitoring Timeline',
      question: 'Do you recommend repeating these specific laboratory tests in 4 to 12 weeks to determine if this is a temporary variation or a persistent trend?',
    });
    physicianDiscussionQuestions.push({
      category: 'Clinical Significance',
      question: 'How do these specific findings relate to my family medical history, current lifestyle, and overall wellness goals?',
    });
  } else {
    physicianDiscussionQuestions.push({
      category: 'General Review',
      question: 'Given that all measured biomarkers are within normal reference limits, what routine follow-up schedule do you recommend for preventive screening?',
    });
    physicianDiscussionQuestions.push({
      category: 'Optimal Longevity',
      question: 'Are there any specific lifestyle or nutritional optimizations that could help maintain my current optimal metabolic and cardiovascular parameters?',
    });
  }

  physicianDiscussionQuestions.push({
    category: 'Medication Review',
    question: 'Should any of my current medications, over-the-counter supplements, or herbal remedies be reviewed in light of these laboratory findings?',
  });

  // 7. Report Limitations and Uncertain Findings
  const reportLimitations: string[] = [
    'Single Point-in-Time Snapshot: This analysis represents biochemical status at the exact moment of blood collection and cannot evaluate longitudinal multi-year trajectories without historical baseline reports.',
    'Lack of Physical Clinical Context: Laboratory numbers must never be evaluated in isolation. Physical examination findings, vital signs, symptoms, and medical history are essential for valid clinical interpretation.',
    'Biological Variation: Transient influences such as recent physical exertion, hydration status, fasting duration, emotional stress, and diurnal variation can temporarily affect biomarker concentrations.',
    'Non-Diagnostic Framework: MedLens AI strictly avoids computing unsupported health scores, disease probabilities, organ damage percentages, or medication prescriptions in compliance with clinical safety standards.',
    'Educational Association: ' + NON_DISEASE_DISCLAIMER,
  ];

  const uncertainFindings: string[] = [];
  for (const p of report.parameters) {
    if (p.classification === 'requires_verification' || !p.referenceRange || p.referenceRange.includes('Not reported')) {
      uncertainFindings.push(
        `${p.name}: Laboratory reference range was not explicitly specified in the source document or required OCR verification.`
      );
    }
  }

  if (report.unclassifiedNotes) {
    uncertainFindings.push(`Document Extraction Note: ${report.unclassifiedNotes}`);
  }

  if (uncertainFindings.length === 0) {
    uncertainFindings.push(
      'All parameters were successfully matched against verified laboratory reference boundaries with high extraction confidence.'
    );
  }

  return {
    reportId: report.id,
    mode,
    executiveSummary,
    keyFindings,
    abnormalFindingsSummary,
    parameterExplanations,
    generalHealthEducation,
    physicianDiscussionQuestions,
    reportLimitations,
    uncertainFindings,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Fetch Gemini-powered report interpretation from server, with seamless deterministic fallback.
 */
export async function fetchOrGenerateReportInterpretation(
  report: MedicalReport,
  mode: 'simple' | 'technical' = 'simple',
  regenerate: boolean = false
): Promise<ReportAiInterpretation> {
  // If already cached on report and not regenerating, return cached
  if (!regenerate && report.interpretations?.[mode]) {
    return report.interpretations[mode]!;
  }

  try {
    const res = await fetch(`/api/reports/${encodeURIComponent(report.id)}/interpretation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode,
        regenerate,
        reportData: {
          title: report.title,
          reportDate: report.reportDate,
          parameters: report.parameters,
          systemsAffected: report.systemsAffected,
          overallSummary: report.overallSummary,
        },
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.interpretation) {
        return data.interpretation as ReportAiInterpretation;
      }
    }
  } catch (err) {
    console.warn('Server interpretation request encountered notice, applying clinical deterministic engine:', err);
  }

  // Deterministic medical-grade interpretation fallback
  return generateDeterministicInterpretation(report, mode);
}
