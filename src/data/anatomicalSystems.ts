import type { AnatomicalSystemId } from '../types/medical';

export interface AnatomicalSystemMeta {
  id: AnatomicalSystemId;
  label: string;
  description: string;
  organFocus: string;
  position: [number, number, number];
  cameraTarget: [number, number, number];
  cameraOffset: [number, number, number];
}

export const ANATOMICAL_SYSTEMS: AnatomicalSystemMeta[] = [
  {
    id: 'cardiovascular',
    label: 'Cardiovascular',
    description:
      'Heart chambers, coronary circulation, aortic arch, and systemic arterial/venous lipid transport.',
    organFocus: 'Heart, Aorta & Vascular Tree',
    position: [0.05, 1.28, 0.12],
    cameraTarget: [0.02, 1.26, 0.04],
    cameraOffset: [0.45, 1.38, 1.35],
  },
  {
    id: 'hepatic',
    label: 'Liver & Gallbladder',
    description:
      'Hepatic parenchyma, transaminase metabolism, bilirubin conjugation, and gallbladder biliary tree.',
    organFocus: 'Liver, Gallbladder & Bile Ducts',
    position: [0.14, 1.14, 0.13],
    cameraTarget: [0.08, 1.13, 0.04],
    cameraOffset: [0.55, 1.24, 1.25],
  },
  {
    id: 'renal',
    label: 'Kidneys & Urinary System',
    description:
      'Glomerular filtration, creatinine clearance, electrolyte balance, and retroperitoneal kidneys.',
    organFocus: 'Kidneys, Ureters & Bladder',
    position: [0.12, 1.01, -0.06],
    cameraTarget: [0, 1.0, -0.02],
    cameraOffset: [0.65, 1.08, -1.25],
  },
  {
    id: 'pulmonary',
    label: 'Lungs & Breathing',
    description:
      'Tracheobronchial tree, pleural cavities, alveolar gas exchange, and acid-base respiratory control.',
    organFocus: 'Lungs, Bronchi & Pleura',
    position: [-0.15, 1.34, 0.1],
    cameraTarget: [0, 1.33, 0.02],
    cameraOffset: [-0.5, 1.44, 1.45],
  },
  {
    id: 'endocrine',
    label: 'Hormonal Health',
    description:
      'Thyroid axis (TSH/T4), pancreatic islet insulin regulation, and adrenal hormonal signaling.',
    organFocus: 'Thyroid, Pancreas & Adrenals',
    position: [0, 1.54, 0.06],
    cameraTarget: [0, 1.32, 0.02],
    cameraOffset: [0.35, 1.46, 1.45],
  },
  {
    id: 'hematologic',
    label: 'Blood Health',
    description:
      'Erythropoiesis, hemoglobin oxygen transport, leukocyte differentials, platelets, and iron stores.',
    organFocus: 'Vascular Blood & Bone Marrow',
    position: [-0.08, 1.24, 0.08],
    cameraTarget: [0, 1.18, 0.02],
    cameraOffset: [-0.45, 1.25, 1.65],
  },
  {
    id: 'metabolic',
    label: 'Digestion & Metabolism',
    description:
      'Glycemic homeostasis, HbA1c, gastrointestinal absorption, and systemic nutrient processing.',
    organFocus: 'Stomach, Intestines & Pancreas',
    position: [-0.08, 1.02, 0.14],
    cameraTarget: [0, 1.02, 0.05],
    cameraOffset: [-0.38, 1.12, 1.35],
  },
  {
    id: 'neurological',
    label: 'Brain & Nerves',
    description:
      'Cerebral cortex, cerebellum, brainstem, cranial nerves, and neuro-electrolyte conduction.',
    organFocus: 'Brain, Spinal Cord & Nerves',
    position: [0, 1.72, 0.05],
    cameraTarget: [0, 1.66, 0.02],
    cameraOffset: [0.42, 1.74, 1.12],
  },
  {
    id: 'musculoskeletal',
    label: 'Bones & Muscles',
    description:
      'Axial skeleton, articular ligaments, bone mineral turnover, calcium, and creatine kinase activity.',
    organFocus: 'Skeleton, Joints & Ligaments',
    position: [-0.22, 0.94, 0.02],
    cameraTarget: [0, 0.94, 0],
    cameraOffset: [0.65, 1.05, 2.35],
  },
  {
    id: 'immune',
    label: 'Immune System',
    description:
      'Splenic filtration, lymphatic node chains, inflammatory cytokines, and systemic immune surveillance.',
    organFocus: 'Spleen, Thymus & Lymph Nodes',
    position: [-0.18, 1.15, 0.04],
    cameraTarget: [-0.08, 1.18, 0.02],
    cameraOffset: [-0.62, 1.26, 1.35],
  },
];

export const SYSTEM_META_MAP: Record<AnatomicalSystemId, AnatomicalSystemMeta> =
  ANATOMICAL_SYSTEMS.reduce(
    (acc, sys) => {
      acc[sys.id] = sys;
      return acc;
    },
    {} as Record<AnatomicalSystemId, AnatomicalSystemMeta>
  );
