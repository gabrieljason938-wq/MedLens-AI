import type { AnatomicalSystemId, LabParameter, MedicalReport } from '../types/medical';
import { correlateOrganToSystem, formatOrganDisplayName } from '../utils/organMatcher';

export const ANATOMICAL_DISCLAIMER =
  'This 3D anatomical atlas is an educational visualization derived from standardized reference anatomy (Z-Anatomy / BodyParts3D). It illustrates general organ-to-biomarker relationships and does not represent patient-specific imaging or clinical diagnosis.';

export const NON_DISEASE_DISCLAIMER =
  'Educational physiological association only. Laboratory values reflect systemic biochemical dynamics and do not constitute physical organ damage or structural pathology.';

export interface OrganRegistryEntry {
  normalizedName: string;
  meshPattern: RegExp;
  system: AnatomicalSystemId;
  biologicalFunction: string;
  educationalRole: string;
  associatedLabParameters: string[];
}

export const ORGAN_MESH_REGISTRY: OrganRegistryEntry[] = [
  {
    normalizedName: 'Heart & Ventricular Myocardium',
    meshPattern: /^(Left_ventricle|Right_ventricle|Left_atrium|Right_atrium|Interventricular_septum|Heart|Myocardium|Pericardium)/i,
    system: 'cardiovascular',
    biologicalFunction:
      'Four-chambered muscular pump driving pulmonary oxygenation and continuous systemic arterial perfusion across all peripheral organ beds.',
    educationalRole:
      'Central hemodynamic engine evaluated via myocardial injury enzymes, natriuretic volume markers, and atherogenic lipid risk profiles.',
    associatedLabParameters: ['Troponin I', 'BNP / NT-proBNP', 'CK-MB', 'LDL Cholesterol', 'HDL Cholesterol', 'Triglycerides', 'hs-CRP'],
  },
  {
    normalizedName: 'Aorta & Systemic Arterial Network',
    meshPattern: /(aort|subclavian|carotid|vertebral|axillary|brachial|radial|palmar|intercostal|mesenteric|celiac|iliac|femoral|artery|arteries)/i,
    system: 'cardiovascular',
    biologicalFunction:
      'High-pressure conduit and resistance vascular tree distributing oxygenated blood, nutrients, and endocrine hormones to tissue beds.',
    educationalRole:
      'Primary vascular interface vulnerable to atheroma formation, hypertensive remodeling, and endothelial inflammatory stress.',
    associatedLabParameters: ['Total Cholesterol', 'LDL Cholesterol', 'ApoB', 'Lp(a)', 'Homocysteine', 'hs-CRP'],
  },
  {
    normalizedName: 'Liver & Hepatic Lobes',
    meshPattern: /^(Liver|Left_medial_segment_of_liver|Left_anterior_lateral_segment_of_liver|Posterior_lateral_segment_of_liver|Posterior_segment_of_liver|Anterior_medial_segment_of_liver|Left_posterior_lateral_segment_of_liver|Posterior_medial_segment_of_liver|Anterior_lateral_segment_of_liver|Caudate_lobe|Quadrate_lobe|Papillary_process)/i,
    system: 'hepatic',
    biologicalFunction:
      'Master metabolic and detoxification organ responsible for protein synthesis, glycogen turnover, xenobiotic clearance, and bile acid formation.',
    educationalRole:
      'Diagnostic focal point for transaminase leakage, biliary cholestasis, albumin synthesis, and bilirubin conjugation pathways.',
    associatedLabParameters: ['ALT (SGPT)', 'AST (SGOT)', 'Alkaline Phosphatase', 'Total Bilirubin', 'Direct Bilirubin', 'Albumin', 'GGT', 'Total Protein'],
  },
  {
    normalizedName: 'Gallbladder & Biliary Drainage',
    meshPattern: /(gallbladder|bile_duct|cystic_duct|hepatic_duct|choledochal)/i,
    system: 'hepatic',
    biologicalFunction:
      'Stores, concentrates, and dispenses bile into the proximal duodenum to emulsify dietary lipids and excrete lipid-soluble metabolites.',
    educationalRole:
      'Directly reflects biliary patency and post-hepatic cholestatic dynamics through gamma-glutamyl transferase and conjugated bilirubin.',
    associatedLabParameters: ['Alkaline Phosphatase', 'GGT', 'Direct Bilirubin', 'Total Bilirubin'],
  },
  {
    normalizedName: 'Pancreas & Ductal Parenchyma',
    meshPattern: /(pancreas|pancreatic_duct|accessory_pancreatic_duct|islet)/i,
    system: 'endocrine',
    biologicalFunction:
      'Dual exocrine-endocrine glandular organ secreting digestive hydrolases into the digestive tract and insulin/glucagon into portal circulation.',
    educationalRole:
      'Central metabolic nexus for glycemic regulation panels (glucose, HbA1c, insulin) and acute pancreatitis biomarker monitoring.',
    associatedLabParameters: ['Fasting Glucose', 'HbA1c', 'Fasting Insulin', 'Serum Lipase', 'Serum Amylase', 'C-Peptide'],
  },
  {
    normalizedName: 'Kidneys & Glomerular Filtration',
    meshPattern: /^(Kidney|Kidneyr|Kidneyl|Renal_cortex|Renal_medulla|Renal_pelvis|Ureter)/i,
    system: 'renal',
    biologicalFunction:
      'Paired retroperitoneal organs filtering blood to eliminate metabolic nitrogenous wastes and regulate intravascular volume, pH, and electrolytes.',
    educationalRole:
      'Clinical indicator of renal clearance assessed via serum creatinine, estimated GFR, urea nitrogen, and serum electrolytes.',
    associatedLabParameters: ['Serum Creatinine', 'eGFR', 'Blood Urea Nitrogen (BUN)', 'Sodium', 'Potassium', 'Chloride', 'Bicarbonate', 'Uric Acid'],
  },
  {
    normalizedName: 'Lungs, Bronchi & Pleural Sacs',
    meshPattern: /(pleura|superior_lobe_of_right_lung|inferior_lobe_of_left_lung|middle_lobe_of_right_lung|lung|bronch|trachea)/i,
    system: 'pulmonary',
    biologicalFunction:
      'Specialized respiratory organ facilitating alveolar gas exchange (O2 uptake and CO2 clearance) and systemic acid-base balance.',
    educationalRole:
      'Correlates with arterial blood gas metrics, hemoglobin oxygenation capacity, serum bicarbonate levels, and thromboembolic markers.',
    associatedLabParameters: ['SpO2 / PaO2', 'PaCO2 / Bicarbonate', 'Hemoglobin', 'Hematocrit', 'D-Dimer', 'hs-CRP'],
  },
  {
    normalizedName: 'Pharynx & Laryngeal Airway',
    meshPattern: /(laryngopharynx|nasopharynx|oropharynx|pharynxj|pharynx|larynx|epiglottis|vocal_cord|cricoid)/i,
    system: 'pulmonary',
    biologicalFunction:
      'Upper aerodigestive conduit directing airflow into the trachea, vocalization phonation, and coordinated deglutition swallowing reflexes.',
    educationalRole:
      'Protective mucosal barrier preventing pulmonary aspiration and housing lymphoid ring surveillance (Waldeyer ring).',
    associatedLabParameters: ['WBC Count', 'C-Reactive Protein (CRP)', 'Absolute Neutrophils', 'Absolute Lymphocytes'],
  },
  {
    normalizedName: 'Thyroid & Parathyroid Glands',
    meshPattern: /(thyroid_gland|thyroid_nodes|thyroid|parathyroid)/i,
    system: 'endocrine',
    biologicalFunction:
      'Anterior cervical endocrine gland producing thyroxine (T4), triiodothyronine (T3), and calcitonin to set cellular basal metabolic rate.',
    educationalRole:
      'Monitored via hypothalamic-pituitary-thyroid negative feedback loops (TSH), free thyroid hormones, and calcium-regulating parathyroid hormone.',
    associatedLabParameters: ['TSH', 'Free T4', 'Free T3', 'Total T4', 'Thyroid Peroxidase Antibodies', 'Serum Calcium', 'PTH'],
  },
  {
    normalizedName: 'Stomach & Gastric Cavity',
    meshPattern: /(stomach|fundus_of_stomach|pylorus|cardia_of_stomach)/i,
    system: 'metabolic',
    biologicalFunction:
      'Muscular digestive reservoir executing mechanical churning, hydrochloric acid secretion, intrinsic factor production, and pepsin activation.',
    educationalRole:
      'Essential for vitamin B12 absorption through intrinsic factor and iron solubilization prior to duodenal uptake.',
    associatedLabParameters: ['Vitamin B12', 'Serum Iron', 'Total Iron Binding Capacity (TIBC)', 'Ferritin', 'Pepsinogen'],
  },
  {
    normalizedName: 'Small & Large Intestines',
    meshPattern: /(ascending_colon|descending_colon|sigmoid_colon|transverse_colon|cecum|appendix|duodenum|jejunum|ileum|rectum|intestin)/i,
    system: 'metabolic',
    biologicalFunction:
      'Extended alimentary tract responsible for enzymatic digestion, nutrient assimilation, water-electrolyte reabsorption, and immune barrier defense.',
    educationalRole:
      'Monitors gastrointestinal nutrient absorption (folate, B12, magnesium), gut mucosal integrity, and systemic metabolic homeostasis.',
    associatedLabParameters: ['Serum Folate', 'Serum Magnesium', 'Albumin', 'Total Protein', 'Fecal Calprotectin', 'Serum Potassium'],
  },
  {
    normalizedName: 'Spleen & Reticuloendothelial Nodes',
    meshPattern: /(spleen|retropharyngeal_nodes|submental_nodes|supraclavicular_nodes|jugulodigastric_node|jugular_nodes|cervical_nodes|lymph)/i,
    system: 'immune',
    biologicalFunction:
      'Secondary lymphoid organ filtering senescent erythrocytes, storing thrombocytes, and orchestrating humoral and cell-mediated immune responses.',
    educationalRole:
      'Directly reflects hematologic turnover, leukocyte proliferation, acute phase reactant surges, and systemic immune surveillance.',
    associatedLabParameters: ['White Blood Cell (WBC)', 'Lymphocytes', 'Monocytes', 'Neutrophils', 'Platelet Count', 'Erythrocyte Sedimentation Rate (ESR)', 'CRP'],
  },
  {
    normalizedName: 'Articular Joints, Ligaments & Cartilage',
    meshPattern: /(ligament|membrane|symphysis|disc|joint|capsule|meniscus|pubic_symphysis)/i,
    system: 'musculoskeletal',
    biologicalFunction:
      'Fibrocartilaginous and synovial connective tissues providing skeletal articulation, range of motion, mechanical shock absorption, and joint stability.',
    educationalRole:
      'Evaluated in the context of rheumatologic arthropathies, serum uric acid crystallization, and connective tissue inflammation.',
    associatedLabParameters: ['Uric Acid', 'Rheumatoid Factor (RF)', 'Anti-CCP', 'C-Reactive Protein (CRP)', 'ESR', 'Serum Calcium'],
  },
  {
    normalizedName: 'Osseous Skeleton & Marrow Cavities',
    meshPattern: /(tibia|femur|patella|pelvis|vertebra|rib|sternum|clavicle|scapula|humerus|radius|ulna|fibula|cranium|mandible|bone)/i,
    system: 'musculoskeletal',
    biologicalFunction:
      'Rigid mineralized skeletal matrix serving as structural framework, protective cage, mineral reservoir, and active hematopoietic marrow niche.',
    educationalRole:
      'Directly tied to mineral metabolism (calcium, phosphorus, 25-hydroxy vitamin D), bone turnover enzymes, and blood cell lineage production.',
    associatedLabParameters: ['Serum Calcium', '25-OH Vitamin D', 'Serum Phosphorus', 'Bone Alkaline Phosphatase', 'Complete Blood Count (CBC)'],
  },
  {
    normalizedName: 'Skeletal Musculature & Fascia',
    meshPattern: /(sartorius|quadriceps|gracilis|tibialis|soleus|extensor|flexor|gastrocnemius|biceps|triceps|deltoid|pectoralis|muscle|tendon)/i,
    system: 'musculoskeletal',
    biologicalFunction:
      'Voluntary somatic contractile muscle tissue responsible for locomotion, postural stabilization, venous return pumping, and thermogenesis.',
    educationalRole:
      'Reflects neuromuscular integrity and metabolic breakdown via creatine kinase enzymes, serum electrolytes, and myoglobin.',
    associatedLabParameters: ['Creatine Kinase (CK/CPK)', 'Potassium', 'Serum Lactate Dehydrogenase (LDH)', 'Myoglobin'],
  },
  {
    normalizedName: 'Brain & Central Nervous Pathways',
    meshPattern: /(gyrus|cerebellum|midbrain|cerebrum|falx|putamen|caudate|pallidus|choroid|spinal|brain|nerve)/i,
    system: 'neurological',
    biologicalFunction:
      'Central neuro-computational center orchestrating sensory integration, voluntary motor output, autonomic regulation, and cognitive functions.',
    educationalRole:
      'Dependent on tight neuro-electrolyte balance, cerebral perfusion pressure, glycemic constancy, and oxygen delivery.',
    associatedLabParameters: ['Serum Sodium', 'Serum Glucose', 'Vitamin B12', 'Serum Osmolality', 'Free T4'],
  },
  {
    normalizedName: 'Integumentary Surface & Body Regions',
    meshPattern: /(region|fossa|malleolus|integument|skin|fold)/i,
    system: 'musculoskeletal',
    biologicalFunction:
      'Continuous protective cutaneous barrier safeguarding against mechanical abrasion, pathogen ingress, dehydration, and thermoregulatory loss.',
    educationalRole:
      'Clinical topography used for physical examination, dermatological assessment, and anatomical landmark orientation.',
    associatedLabParameters: ['Serum Total Protein', 'Albumin', 'Zinc', 'Vitamin C', 'WBC Count'],
  },
];

export function lookupOrganByMeshName(rawName: string): OrganRegistryEntry {
  if (!rawName) {
    return {
      normalizedName: 'Anatomical Structure',
      meshPattern: /^/i,
      system: 'metabolic',
      biologicalFunction:
        'Specialized tissue contributing to anatomical structure and physiological homeostasis within the human body.',
      educationalRole:
        'Supports systemic physiology and anatomical continuity with adjacent organ systems.',
      associatedLabParameters: ['Complete Blood Count', 'Comprehensive Metabolic Panel'],
    };
  }

  for (const entry of ORGAN_MESH_REGISTRY) {
    if (entry.meshPattern.test(rawName)) {
      return entry;
    }
  }

  const system = correlateOrganToSystem(rawName);
  const formatted = formatOrganDisplayName(rawName);

  return {
    normalizedName: formatted,
    meshPattern: new RegExp(rawName, 'i'),
    system,
    biologicalFunction:
      'Specialized anatomical structure coordinating vital physiological functions and structural support within its system.',
    educationalRole:
      'Maintains physiological homeostasis and anatomical relationship with adjacent organ systems in the human body.',
    associatedLabParameters: ['Complete Blood Count', 'Comprehensive Metabolic Panel'],
  };
}

/**
 * Parameter-to-Anatomy Bidirectional Mapping Registry.
 * Extensible clinical mapping linking laboratory parameters to 3D anatomical structures.
 * All entries represent educational physiological associations rather than evidence of disease.
 */
export interface ParameterAnatomicalMapping {
  parameterId: string;
  canonicalName: string;
  aliases: string[];
  primaryOrganName: string;
  secondaryOrganNames?: string[];
  targetSystem: AnatomicalSystemId;
  layerId: string;
  meshPattern: RegExp;
  educationalAssociation: string;
  physiologicalRole: string;
}

export const PARAMETER_ANATOMICAL_MAPPINGS: ParameterAnatomicalMapping[] = [
  // 1. Creatinine → Kidneys
  {
    parameterId: 'creatinine',
    canonicalName: 'Creatinine',
    aliases: ['serum creatinine', 'creatinine', 'cr', 'creat', 'blood creatinine'],
    primaryOrganName: 'Kidneys & Glomerular Filtration',
    secondaryOrganNames: ['Ureters'],
    targetSystem: 'renal',
    layerId: 'visceral',
    meshPattern: /^(Kidney|Kidneyr|Kidneyl|Renal_cortex|Renal_medulla)/i,
    educationalAssociation:
      'Creatinine is a steady metabolic byproduct of skeletal muscle creatine breakdown eliminated almost exclusively via glomerular filtration in the kidneys. Measured serum levels evaluate nephron clearance capacity and estimated GFR.',
    physiologicalRole:
      'Glomerular ultrafiltration and renal clearance indicator.',
  },
  // 2. Urea / BUN → Kidneys
  {
    parameterId: 'urea',
    canonicalName: 'Blood Urea Nitrogen (BUN)',
    aliases: ['urea', 'blood urea nitrogen', 'bun', 'serum urea', 'urea nitrogen'],
    primaryOrganName: 'Kidneys & Glomerular Filtration',
    secondaryOrganNames: ['Liver & Hepatic Lobes'],
    targetSystem: 'renal',
    layerId: 'visceral',
    meshPattern: /^(Kidney|Kidneyr|Kidneyl|Renal_cortex|Renal_medulla)/i,
    educationalAssociation:
      'Urea is synthesized in the liver from ammonia generated during protein catabolism and cleared through renal tubular excretion. Evaluates renal tubular reabsorption and intravascular volume status.',
    physiologicalRole:
      'Renal excretion of hepatic protein catabolism end-products.',
  },
  // 3. eGFR → Kidneys
  {
    parameterId: 'egfr',
    canonicalName: 'Estimated Glomerular Filtration Rate (eGFR)',
    aliases: ['egfr', 'estimated gfr', 'gfr', 'glomerular filtration rate'],
    primaryOrganName: 'Kidneys & Glomerular Filtration',
    targetSystem: 'renal',
    layerId: 'visceral',
    meshPattern: /^(Kidney|Kidneyr|Kidneyl|Renal_cortex)/i,
    educationalAssociation:
      'Derived metric estimating the volume of fluid filtered through Bowman capsules per minute across functioning nephrons.',
    physiologicalRole:
      'Primary composite clinical measure of renal filtration reserve.',
  },
  // 4. ALT → Liver
  {
    parameterId: 'alt',
    canonicalName: 'Alanine Aminotransferase (ALT)',
    aliases: ['alt', 'sgpt', 'alanine aminotransferase', 'serum glutamic-pyruvic transaminase'],
    primaryOrganName: 'Liver & Hepatic Lobes',
    targetSystem: 'hepatic',
    layerId: 'visceral',
    meshPattern: /^(Liver|Left_medial_segment_of_liver|Posterior_medial_segment_of_liver|Caudate_lobe)/i,
    educationalAssociation:
      'ALT is an intracellular cytoplasmic enzyme concentrated within hepatocytes. It participates in gluconeogenesis by transferring amino groups between alanine and alpha-ketoglutarate, serving as a specific marker for hepatic cellular membrane integrity.',
    physiologicalRole:
      'Hepatocellular amino acid transamination and metabolic clearance.',
  },
  // 5. AST → Liver
  {
    parameterId: 'ast',
    canonicalName: 'Aspartate Aminotransferase (AST)',
    aliases: ['ast', 'sgot', 'aspartate aminotransferase', 'serum glutamic-oxaloacetic transaminase'],
    primaryOrganName: 'Liver & Hepatic Lobes',
    secondaryOrganNames: ['Heart & Ventricular Myocardium'],
    targetSystem: 'hepatic',
    layerId: 'visceral',
    meshPattern: /^(Liver|Left_medial_segment_of_liver|Posterior_medial_segment_of_liver)/i,
    educationalAssociation:
      'AST is located in both mitochondrial and cytosolic compartments of hepatocytes and cardiomyocytes, facilitating cellular energy generation via the malate-aspartate shuttle.',
    physiologicalRole:
      'Mitochondrial and cytosolic transaminase in high-metabolism tissues.',
  },
  // 6. Bilirubin (Total & Direct) → Liver and Biliary System
  {
    parameterId: 'bilirubin',
    canonicalName: 'Total Bilirubin',
    aliases: ['total bilirubin', 'bilirubin', 'direct bilirubin', 'conjugated bilirubin', 'indirect bilirubin', 'bili'],
    primaryOrganName: 'Liver & Hepatic Lobes',
    secondaryOrganNames: ['Gallbladder & Biliary Drainage'],
    targetSystem: 'hepatic',
    layerId: 'visceral',
    meshPattern: /^(Liver|Gallbladder|Bile_duct|Left_medial_segment_of_liver)/i,
    educationalAssociation:
      'Bilirubin is formed from the physiologic breakdown of heme in senescent red blood cells, transported to the liver for glucuronide conjugation, and secreted into the gallbladder and biliary tree for alimentary excretion.',
    physiologicalRole:
      'Hepatobiliary excretion of heme catabolites through biliary drainage.',
  },
  // 7. Alkaline Phosphatase (ALP) → Liver & Biliary System
  {
    parameterId: 'alp',
    canonicalName: 'Alkaline Phosphatase (ALP)',
    aliases: ['alkaline phosphatase', 'alp', 'alk phos'],
    primaryOrganName: 'Gallbladder & Biliary Drainage',
    secondaryOrganNames: ['Liver & Hepatic Lobes', 'Osseous Skeleton & Marrow Cavities'],
    targetSystem: 'hepatic',
    layerId: 'visceral',
    meshPattern: /(gallbladder|bile_duct|liver)/i,
    educationalAssociation:
      'Membrane-bound enzyme concentrated in biliary canalicular membranes and osteoblasts, reflecting biliary ductal patency and bone osteoblastic activity.',
    physiologicalRole:
      'Biliary canalicular transport and bone mineral deposition.',
  },
  // 8. TSH → Thyroid Gland
  {
    parameterId: 'tsh',
    canonicalName: 'Thyroid Stimulating Hormone (TSH)',
    aliases: ['tsh', 'thyroid stimulating hormone', 'thyrotropin', 'serum tsh'],
    primaryOrganName: 'Thyroid & Parathyroid Glands',
    targetSystem: 'endocrine',
    layerId: 'visceral',
    meshPattern: /^(Thyroid_gland|Thyroid)/i,
    educationalAssociation:
      'Pituitary glycoprotein regulating thyroid follicular cell synthesis and release of thyroxine (T4) and triiodothyronine (T3) through a sensitive negative feedback loop controlling whole-body basal metabolic rate.',
    physiologicalRole:
      'Hypothalamic-pituitary-thyroid axis regulation of cellular metabolism.',
  },
  // 9. Free T4 & Free T3 → Thyroid Gland
  {
    parameterId: 'thyroid_hormones',
    canonicalName: 'Free Thyroxine (Free T4)',
    aliases: ['free t4', 'ft4', 'free thyroxine', 'free t3', 'ft3', 'total t4', 'total t3', 't4', 't3'],
    primaryOrganName: 'Thyroid & Parathyroid Glands',
    targetSystem: 'endocrine',
    layerId: 'visceral',
    meshPattern: /^(Thyroid_gland|Thyroid)/i,
    educationalAssociation:
      'Active iodinated thyroid hormones acting on nuclear thyroid hormone receptors across virtually all body tissues to upregulate oxygen consumption, thermogenesis, and protein turnover.',
    physiologicalRole:
      'Endocrine stimulation of peripheral cellular metabolic rate.',
  },
  // 10. Glucose → Pancreas & Metabolic System
  {
    parameterId: 'glucose',
    canonicalName: 'Fasting Blood Glucose',
    aliases: ['fasting glucose', 'glucose', 'blood glucose', 'serum glucose', 'fbs', 'glu'],
    primaryOrganName: 'Pancreas & Ductal Parenchyma',
    secondaryOrganNames: ['Liver & Hepatic Lobes'],
    targetSystem: 'endocrine',
    layerId: 'visceral',
    meshPattern: /^Pancreas$/i,
    educationalAssociation:
      'Primary circulating metabolic carbohydrate fuel regulated by pancreatic beta-cell insulin secretion and alpha-cell glucagon release, orchestrating cellular energy uptake and hepatic glycogen storage.',
    physiologicalRole:
      'Immediate cellular energy substrate and glycemic homeostasis.',
  },
  // 11. HbA1c → Pancreas & Metabolic System
  {
    parameterId: 'hba1c',
    canonicalName: 'Hemoglobin A1c (HbA1c)',
    aliases: ['hba1c', 'hemoglobin a1c', 'glycated hemoglobin', 'a1c', 'glycohemoglobin'],
    primaryOrganName: 'Pancreas & Ductal Parenchyma',
    secondaryOrganNames: ['Heart & Ventricular Myocardium', 'Aorta & Systemic Arterial Network'],
    targetSystem: 'endocrine',
    layerId: 'visceral',
    meshPattern: /^Pancreas$/i,
    educationalAssociation:
      'Measures non-enzymatic glycation of erythrocyte hemoglobin, reflecting average glycemic exposure across the 90-120 day circulatory lifespan of red blood cells.',
    physiologicalRole:
      'Long-term index of endocrine glycemic regulation and vascular glycation.',
  },
  // 12. Cholesterol (Total, HDL, LDL, Triglycerides) → Cardiovascular System
  {
    parameterId: 'lipids_cardio',
    canonicalName: 'Lipid Profile (Cholesterol, LDL, HDL, Triglycerides)',
    aliases: [
      'cholesterol',
      'total cholesterol',
      'ldl cholesterol',
      'ldl',
      'hdl cholesterol',
      'hdl',
      'triglycerides',
      'vldl',
      'non-hdl cholesterol',
      'lipids',
    ],
    primaryOrganName: 'Heart & Ventricular Myocardium',
    secondaryOrganNames: ['Aorta & Systemic Arterial Network'],
    targetSystem: 'cardiovascular',
    layerId: 'cardiovascular',
    meshPattern: /^(Left_ventricle|Right_ventricle|Left_atrium|Right_atrium|Heart|Aorta|Subclavian)/i,
    educationalAssociation:
      'Circulating lipoproteins transport endogenous lipids through the coronary and systemic arterial tree. Balance between atherogenic LDL particles and anti-atherogenic HDL reverse-transport reflects arterial endothelial lipid dynamics.',
    physiologicalRole:
      'Hemodynamic lipid transport and coronary arterial vascular maintenance.',
  },
  // 13. Hemoglobin & RBC → Blood & Circulatory System
  {
    parameterId: 'rbc_hemoglobin',
    canonicalName: 'Hemoglobin & Red Blood Cells',
    aliases: ['hemoglobin', 'haemoglobin', 'hgb', 'hb', 'rbc', 'red blood cell count', 'erythrocytes', 'hematocrit', 'hct'],
    primaryOrganName: 'Heart & Ventricular Myocardium',
    secondaryOrganNames: ['Aorta & Systemic Arterial Network', 'Lungs, Bronchi & Pleural Sacs'],
    targetSystem: 'cardiovascular',
    layerId: 'cardiovascular',
    meshPattern: /^(Left_ventricle|Right_ventricle|Heart|Aorta|Radial|Brachial)/i,
    educationalAssociation:
      'Mature erythrocytes carry oxygen-binding hemoglobin from pulmonary alveolar capillary beds through heart chambers and the arterial tree to sustain continuous mitochondrial respiration in peripheral tissues.',
    physiologicalRole:
      'Circulatory oxygen and carbon dioxide transport across vascular beds.',
  },
  // 14. White Blood Cells (WBC) → Immune System
  {
    parameterId: 'wbc_immune',
    canonicalName: 'White Blood Cell Count (WBC)',
    aliases: ['white blood cell count', 'wbc', 'leukocyte count', 'white blood count', 'neutrophils', 'lymphocytes', 'monocytes'],
    primaryOrganName: 'Spleen & Reticuloendothelial Nodes',
    targetSystem: 'immune',
    layerId: 'lymphoid',
    meshPattern: /^(Spleen|Retropharyngeal_nodes|Submental_nodes|Supraclavicular_nodes|Jugulodigastric_node|Deep_lateral_cervical|Thyroid_nodes|Pretracheal_nodes)/i,
    educationalAssociation:
      'Circulating and tissue-resident immune cells filter through secondary lymphoid organs (spleen and lymphatic nodes) to orchestrate cellular immunity, phagocytosis, and systemic antibody defense.',
    physiologicalRole:
      'Secondary lymphoid organ filtration, immune surveillance, and defense.',
  },
  // 15. Platelets → Blood & Circulatory System
  {
    parameterId: 'platelets',
    canonicalName: 'Platelet Count (PLT)',
    aliases: ['platelet count', 'platelets', 'plt', 'thrombocytes', 'thrombocyte count'],
    primaryOrganName: 'Heart & Ventricular Myocardium',
    secondaryOrganNames: ['Spleen & Reticuloendothelial Nodes'],
    targetSystem: 'cardiovascular',
    layerId: 'cardiovascular',
    meshPattern: /^(Left_ventricle|Right_ventricle|Heart|Aorta|Brachial|Radial)/i,
    educationalAssociation:
      'Thrombocytes circulate within the arterial and venous circuit, pooling partially in the spleen and adhering to disrupted endothelial surfaces to initiate primary hemostatic plug formation.',
    physiologicalRole:
      'Primary vascular hemostasis and endothelial barrier maintenance.',
  },
  // 16. Calcium → Skeletal System & Regulatory Systems
  {
    parameterId: 'calcium',
    canonicalName: 'Serum Calcium',
    aliases: ['serum calcium', 'calcium', 'ca', 'total calcium', 'ionized calcium'],
    primaryOrganName: 'Articular Joints, Ligaments & Cartilage',
    secondaryOrganNames: ['Thyroid & Parathyroid Glands', 'Osseous Skeleton & Marrow Cavities'],
    targetSystem: 'musculoskeletal',
    layerId: 'joints',
    meshPattern: /(ligament|symphysis|disc|joint|capsule|cricothyroid|pubic_symphysis|sacrospinous|sacrotuberous)/i,
    educationalAssociation:
      'Over 99% of total body calcium is mineralized within hydroxyapatite crystals of the skeleton and articular cartilage, under tight homeostatic endocrine control via parathyroid hormone (PTH) and vitamin D to support neuromuscular signaling and cardiac contractility.',
    physiologicalRole:
      'Skeletal mineralization, joint structural integrity, and neuromuscular regulation.',
  },
  // 17. Albumin & Total Protein → Liver
  {
    parameterId: 'albumin',
    canonicalName: 'Serum Albumin',
    aliases: ['albumin', 'serum albumin', 'alb', 'total protein', 'serum protein'],
    primaryOrganName: 'Liver & Hepatic Lobes',
    targetSystem: 'hepatic',
    layerId: 'visceral',
    meshPattern: /^(Liver|Left_medial_segment_of_liver|Posterior_medial_segment_of_liver)/i,
    educationalAssociation:
      'Albumin is exclusively synthesized by hepatic parenchymal cells at approximately 10-15 grams daily. It accounts for 75-80% of plasma colloid oncotic pressure and acts as the chief vascular transport vehicle for hormones, fatty acids, and medications.',
    physiologicalRole:
      'Hepatic protein synthesis and maintenance of intravascular oncotic pressure.',
  },
  // 18. Electrolytes (Sodium, Potassium, Chloride, Bicarbonate) → Kidneys
  {
    parameterId: 'electrolytes',
    canonicalName: 'Serum Electrolytes (Sodium, Potassium, Chloride, Bicarbonate)',
    aliases: ['sodium', 'potassium', 'chloride', 'bicarbonate', 'co2', 'na', 'k', 'cl', 'hco3'],
    primaryOrganName: 'Kidneys & Glomerular Filtration',
    targetSystem: 'renal',
    layerId: 'visceral',
    meshPattern: /^(Kidney|Kidneyr|Kidneyl|Renal_cortex|Renal_medulla)/i,
    educationalAssociation:
      'Renal tubular segments (proximal tubule, loop of Henle, distal convoluted tubule, and collecting duct) dynamically regulate ion reabsorption and secretion to sustain extracellular fluid volume, cellular resting membrane potentials, and acid-base equilibrium.',
    physiologicalRole:
      'Renal tubular ion transport, osmotic balance, and acid-base homeostasis.',
  },
  // 19. Uric Acid → Kidneys & Articular Joints
  {
    parameterId: 'uric_acid',
    canonicalName: 'Serum Uric Acid',
    aliases: ['uric acid', 'serum uric acid', 'urate'],
    primaryOrganName: 'Kidneys & Glomerular Filtration',
    secondaryOrganNames: ['Articular Joints, Ligaments & Cartilage'],
    targetSystem: 'renal',
    layerId: 'visceral',
    meshPattern: /^(Kidney|Kidneyr|Kidneyl|Renal_cortex)/i,
    educationalAssociation:
      'End-product of purine metabolism eliminated approximately two-thirds by renal excretion and one-third via the gastrointestinal tract. Elevated concentrations may crystallize in peripheral synovial joints.',
    physiologicalRole:
      'Renal purine elimination and synovial crystalloid equilibrium.',
  },
  // 20. Cardiac Biomarkers (Troponin, BNP, CK-MB) → Heart
  {
    parameterId: 'cardiac_enzymes',
    canonicalName: 'Cardiac Biomarkers (Troponin, BNP, CK-MB)',
    aliases: ['troponin', 'troponin i', 'troponin t', 'hs-ctni', 'bnp', 'nt-probnp', 'ck-mb', 'creatine kinase-mb'],
    primaryOrganName: 'Heart & Ventricular Myocardium',
    targetSystem: 'cardiovascular',
    layerId: 'cardiovascular',
    meshPattern: /^(Left_ventricle|Right_ventricle|Left_atrium|Right_atrium|Heart)/i,
    educationalAssociation:
      'Troponin complexes form the contractile regulatory apparatus of cardiac sarcomeres, while B-type natriuretic peptide (BNP) is synthesized by ventricular myocytes in response to hemodynamic wall stress and ventricular stretch.',
    physiologicalRole:
      'Myocardial sarcomere contractility and ventricular wall stress response.',
  },
];

/**
 * Visual status indicator for laboratory parameters.
 * Strictly adheres to clinical viewer color rules:
 * - Green for within-range
 * - Red for above-range
 * - Amber for below-range
 * - Grey for unclassified or requiring verification
 */
export interface ParameterVisualIndicator {
  color: 'green' | 'red' | 'amber' | 'grey';
  label: string;
  badgeClass: string;
  textClass: string;
  dotClass: string;
  bgClass: string;
}

export function getParameterVisualIndicator(param: LabParameter): ParameterVisualIndicator {
  const classification = param.classification;
  const status = param.status;
  const val = param.value;
  const refMax = param.referenceMax;
  const refMin = param.referenceMin;

  // Red for above-range
  if (
    classification === 'above_range' ||
    status === 'high' ||
    (status === 'critical' && refMax !== null && refMax !== undefined && val !== null && val > refMax)
  ) {
    return {
      color: 'red',
      label: 'Above Range',
      badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
      textClass: 'text-rose-600 dark:text-rose-400',
      dotClass: 'bg-rose-500',
      bgClass: 'bg-rose-500/15',
    };
  }

  // Amber for below-range
  if (
    classification === 'below_range' ||
    status === 'low' ||
    status === 'borderline' ||
    (status === 'critical' && refMin !== null && refMin !== undefined && val !== null && val < refMin)
  ) {
    return {
      color: 'amber',
      label: 'Below Range',
      badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
      textClass: 'text-amber-600 dark:text-amber-400',
      dotClass: 'bg-amber-500',
      bgClass: 'bg-amber-500/15',
    };
  }

  // Green for within-range
  if (classification === 'within_range' || status === 'optimal') {
    return {
      color: 'green',
      label: 'Within Range',
      badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      textClass: 'text-emerald-600 dark:text-emerald-400',
      dotClass: 'bg-emerald-500',
      bgClass: 'bg-emerald-500/15',
    };
  }

  // Grey for unclassified or requiring verification
  const isRequiresVerification = classification === 'requires_verification';
  return {
    color: 'grey',
    label: isRequiresVerification ? 'Requires Verification' : 'Unclassified',
    badgeClass: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/30',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-400',
    bgClass: 'bg-slate-500/15',
  };
}

/**
 * Find matching parameter mapping entry from a parameter name or object.
 */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findAnatomicalMappingForParameter(
  paramOrName: LabParameter | string
): ParameterAnatomicalMapping | null {
  const query = typeof paramOrName === 'string'
    ? paramOrName.trim().toLowerCase()
    : (paramOrName.canonicalName || paramOrName.name || '').trim().toLowerCase();

  if (!query) return null;

  // 1. Exact canonicalName or exact alias match first
  for (const mapping of PARAMETER_ANATOMICAL_MAPPINGS) {
    if (mapping.canonicalName.toLowerCase() === query) return mapping;
    if (mapping.aliases.some((alias) => alias.toLowerCase() === query)) {
      return mapping;
    }
  }

  // 2. Word-boundary alias match (prevents short substrings like 't4', 'hb', 'cr' matching wrong organs)
  for (const mapping of PARAMETER_ANATOMICAL_MAPPINGS) {
    if (
      mapping.aliases.some((alias) => {
        const cleanAlias = alias.trim().toLowerCase();
        if (!cleanAlias) return false;
        const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(cleanAlias)}(?:$|[^a-z0-9])`, 'i');
        return re.test(query) || (cleanAlias.length >= 5 && query.includes(cleanAlias));
      })
    ) {
      return mapping;
    }
  }

  // 3. Explicit organTarget match (only when organTarget is meaningful, >= 3 chars)
  if (typeof paramOrName !== 'string') {
    const organTargetLower = (paramOrName.organTarget || '').trim().toLowerCase();
    if (organTargetLower.length >= 3) {
      for (const mapping of PARAMETER_ANATOMICAL_MAPPINGS) {
        if (mapping.primaryOrganName.toLowerCase().includes(organTargetLower)) {
          return mapping;
        }
      }
    }
  }

  return null;
}

/**
 * Find all matching report parameters for a selected anatomical structure.
 */
export function findParametersForOrgan(
  organRawOrDisplayName: string,
  report: MedicalReport | null
): Array<{
  parameter: LabParameter;
  mapping: ParameterAnatomicalMapping | null;
  indicator: ParameterVisualIndicator;
  educationalCorrelation: string;
}> {
  if (!report || !organRawOrDisplayName) return [];

  const rawLower = organRawOrDisplayName.trim().toLowerCase();
  if (rawLower.length < 3) return [];

  const results: Array<{
    parameter: LabParameter;
    mapping: ParameterAnatomicalMapping | null;
    indicator: ParameterVisualIndicator;
    educationalCorrelation: string;
  }> = [];

  for (const param of report.parameters) {
    const mapping = findAnatomicalMappingForParameter(param);
    let isMatch = false;

    if (mapping) {
      if (
        mapping.meshPattern.test(organRawOrDisplayName) ||
        mapping.primaryOrganName.toLowerCase().includes(rawLower) ||
        rawLower.includes(mapping.primaryOrganName.toLowerCase()) ||
        mapping.secondaryOrganNames?.some(
          (sec) => sec.toLowerCase().includes(rawLower) || rawLower.includes(sec.toLowerCase())
        )
      ) {
        isMatch = true;
      }
    } else {
      // Only match by organTarget when no explicit ParameterAnatomicalMapping exists and organTarget is valid
      const organTarget = (param.organTarget || '').trim().toLowerCase();
      if (organTarget.length >= 3 && (rawLower.includes(organTarget) || organTarget.includes(rawLower))) {
        isMatch = true;
      }
    }

    if (isMatch) {
      const indicator = getParameterVisualIndicator(param);
      const educationalCorrelation = mapping?.educationalAssociation ||
        `${param.name} is physiologically associated with ${param.organTarget}. Measured values reflect biochemical dynamics in this organ system.`;

      results.push({
        parameter: param,
        mapping,
        indicator,
        educationalCorrelation,
      });
    }
  }

  return results;
}

/**
 * Locate real 3D mesh for a parameter mapping in discovered organs.
 * If mesh does not exist in the active 3D model asset, return honest unavailable status
 * without creating fake geometry.
 */
export function findMatchingDiscoveredOrganForParameter(
  mapping: ParameterAnatomicalMapping,
  discoveredOrgans: Array<{
    rawName: string;
    displayName: string;
    meshUuid: string;
    center: [number, number, number];
    radius: number;
    layerId: string;
    system: AnatomicalSystemId;
  }>
): {
  matchedOrgan: {
    rawName: string;
    displayName: string;
    meshUuid: string;
    center: [number, number, number];
    radius: number;
    layerId: string;
    system: AnatomicalSystemId;
  } | null;
  isAssetAvailable: boolean;
  missingStructureMessage?: string;
} {
  for (const organ of discoveredOrgans) {
    if (mapping.meshPattern.test(organ.rawName) || mapping.meshPattern.test(organ.displayName)) {
      return {
        matchedOrgan: organ,
        isAssetAvailable: true,
      };
    }
  }

  // Structure not found in active meshes
  return {
    matchedOrgan: null,
    isAssetAvailable: false,
    missingStructureMessage: `The anatomical structure "${mapping.primaryOrganName}" is currently unavailable in the active 3D model asset (${mapping.layerId}.glb). Displaying verified laboratory results and educational physiological correlation without synthetic approximations.`,
  };
}
