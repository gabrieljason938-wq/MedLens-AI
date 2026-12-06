import { MedicalText } from '../../i18n/MedicalText';
import { UiText, ui } from '../../i18n/UiText';
import { useLanguage } from '../../context/LanguageContext';
import { VoiceExplanationPanel } from './VoiceExplanationPanel';
import { loadVoiceSettings, stopVoiceNarration } from '../../services/voiceNarrationService';
import {
  createInitialTourSnapshot,
  isTourActiveState,
  tourReducer,
} from '../../services/tourStateMachine';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  Grid3X3,
  Heart,
  Info,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  MousePointer,
  Move,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Sliders,
  Sparkles,
  Tag,
  Undo2,
  Upload,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ANATOMICAL_SYSTEMS, SYSTEM_META_MAP } from '../../data/anatomicalSystems';
import {
  Z_ANATOMY_ATTRIBUTIONS,
  Z_ANATOMY_REFERENCE_CREDITS,
  type ZAnatomyManifest,
  type ZAnatomyManifestLayer,
} from '../../data/zAnatomyAttribution';
import {
  ANATOMICAL_DISCLAIMER,
  NON_DISEASE_DISCLAIMER,
  lookupOrganByMeshName,
  ORGAN_MESH_REGISTRY,
  type OrganRegistryEntry,
  findAnatomicalMappingForParameter,
  findParametersForOrgan,
  findMatchingDiscoveredOrganForParameter,
  getParameterVisualIndicator,
  type ParameterAnatomicalMapping,
  type ParameterVisualIndicator,
} from '../../data/anatomicalMeshRegistry';
import type {
  AnatomicalLayerState,
  AnatomicalSystemId,
  AnatomyModelAsset,
  LabParameter,
  MedicalReport,
  NavRoute,
  SelectedOrganInfo,
} from '../../types/medical';
import type { AnatomicalPreferences } from '../../types/firestore';
import { correlateOrganToSystem, formatOrganDisplayName } from '../../utils/organMatcher';
import { getStatusClasses, getStatusLabel } from '../../utils/formatters';

export type CameraPreset = 'anterior' | 'posterior' | 'lateral' | 'superior' | 'reset';
export type RenderStyle = 'standard' | 'ghost-skeleton' | 'xray' | 'wireframe';

export type AnatomicalVisualizationMode =
  | 'external-body'
  | 'transparent-skin'
  | 'internal-organs'
  | 'skeletal'
  | 'muscular'
  | 'circulatory'
  | 'nervous'
  | 'digestive'
  | 'respiratory';

export interface DiscoveredOrganEntry {
  rawName: string;
  displayName: string;
  layerId: string;
  system: AnatomicalSystemId;
  meshUuid: string;
  center: [number, number, number];
  radius: number;
}

export interface AnatomyViewerProps {
  activeReport: MedicalReport | null;
  selectedSystem: AnatomicalSystemId | null;
  onSelectSystem: (system: AnatomicalSystemId | null) => void;
  selectedOrgan?: SelectedOrganInfo | null;
  onSelectOrgan?: (organ: SelectedOrganInfo | null) => void;
  linkedParameter?: LabParameter | null;
  onSelectLinkedParameter?: (param: LabParameter | null) => void;
  explorationMode?: 'full' | 'report-linked';
  onExplorationModeChange?: (mode: 'full' | 'report-linked') => void;
  modelAsset: AnatomyModelAsset | null;
  onUploadModelFile: (file: File) => Promise<void>;
  onNavigate: (route: NavRoute) => void;
  isDark: boolean;
  compact?: boolean;
  anatomicalPreferences?: AnatomicalPreferences | null;
  onOrgansDiscovered?: (organs: DiscoveredOrganEntry[]) => void;
  onLayersStateChange?: (layers: AnatomicalLayerState[]) => void;
}

interface QuickAnatomyTarget {
  id: string;
  label: string;
  layerId: string;
  meshPattern?: RegExp;
  system?: AnatomicalSystemId;
  elevateOpacity?: number;
}

const QUICK_ANATOMY_TARGETS: QuickAnatomyTarget[] = [
  { id: 'body', label: 'External Body', layerId: 'body', elevateOpacity: 0.72 },
  {
    id: 'brain',
    label: 'Brain',
    layerId: 'nervous',
    meshPattern: /^(Superior_frontal_gyrus|Middle_frontal_gyrus|Tonsil_of_cerebellum|Cerebellum|Midbrain)/i,
    system: 'neurological',
  },
  {
    id: 'heart',
    label: 'Heart',
    layerId: 'cardiovascular',
    meshPattern: /^(Left_ventricle|Right_ventricle|Left_atrium|Right_atrium)$/i,
    system: 'cardiovascular',
  },
  {
    id: 'lungs',
    label: 'Lungs',
    layerId: 'visceral',
    meshPattern: /^(Pleura|Superior_lobe_of_right_lung|Inferior_lobe_of_left_lung|Right_main_bronchus)/i,
    system: 'pulmonary',
  },
  {
    id: 'liver',
    label: 'Liver',
    layerId: 'visceral',
    meshPattern: /^(Liver|Left_medial_segment_of_liver|Posterior_medial_segment_of_liver)$/i,
    system: 'hepatic',
  },
  {
    id: 'kidneys',
    label: 'Kidneys',
    layerId: 'visceral',
    meshPattern: /^(Kidneyr|Kidneyl)$/i,
    system: 'renal',
  },
  {
    id: 'pancreas',
    label: 'Pancreas',
    layerId: 'visceral',
    meshPattern: /^Pancreas$/i,
    system: 'endocrine',
  },
  {
    id: 'stomach',
    label: 'Stomach',
    layerId: 'visceral',
    meshPattern: /^Stomach$/i,
    system: 'metabolic',
  },
  {
    id: 'intestines',
    label: 'Intestines',
    layerId: 'visceral',
    meshPattern: /^(Ascending_colon|Descending_colon|Sigmoid_colon|Ileum|Jejunum|Duodenum)/i,
    system: 'metabolic',
  },
  {
    id: 'thyroid',
    label: 'Thyroid Gland',
    layerId: 'visceral',
    meshPattern: /^Thyroid_gland$/i,
    system: 'endocrine',
  },
  {
    id: 'spleen',
    label: 'Spleen',
    layerId: 'lymphoid',
    meshPattern: /^Spleen$/i,
    system: 'immune',
  },
  { id: 'skeleton', label: 'Skeleton', layerId: 'skeletal', system: 'musculoskeletal' },
  { id: 'muscles', label: 'Muscles', layerId: 'muscular', system: 'musculoskeletal' },
  { id: 'vessels', label: 'Blood Vessels', layerId: 'cardiovascular', system: 'cardiovascular' },
  { id: 'nerves', label: 'Nervous System', layerId: 'nervous', system: 'neurological' },
];

export const ANATOMY_MODES_CONFIG: Array<{
  id: AnatomicalVisualizationMode;
  label: string;
  description: string;
  icon: string;
  requiredLayers: string[];
}> = [
  {
    id: 'external-body',
    label: 'External Body',
    description: 'Integumentary surface anatomy & human contours',
    icon: 'body',
    requiredLayers: ['body'],
  },
  {
    id: 'transparent-skin',
    label: 'Transparent Skin',
    description: 'Translucent skin shell revealing internal thoracic & abdominal organs',
    icon: 'translucent',
    requiredLayers: ['body', 'visceral'],
  },
  {
    id: 'internal-organs',
    label: 'Internal Organs',
    description: 'Visceral organs, cardiovascular pump & lymphatic clearance',
    icon: 'visceral',
    requiredLayers: ['visceral'],
  },
  {
    id: 'skeletal',
    label: 'Skeletal System',
    description: 'Axial & appendicular osseous skeleton and articular joints',
    icon: 'skeleton',
    requiredLayers: ['skeletal'],
  },
  {
    id: 'muscular',
    label: 'Muscular System',
    description: 'Superficial and deep skeletal muscular groups',
    icon: 'muscles',
    requiredLayers: ['muscular'],
  },
  {
    id: 'circulatory',
    label: 'Circulatory System',
    description: 'Arterial tree, heart chambers and venous drainage network',
    icon: 'vessels',
    requiredLayers: ['cardiovascular'],
  },
  {
    id: 'nervous',
    label: 'Nervous System',
    description: 'Cerebrum, cerebellum, spinal cord and somatic nerves',
    icon: 'nerves',
    requiredLayers: ['nervous'],
  },
  {
    id: 'digestive',
    label: 'Digestive System',
    description: 'Alimentary canal: stomach, liver, pancreas and intestines',
    icon: 'digestive',
    requiredLayers: ['visceral'],
  },
  {
    id: 'respiratory',
    label: 'Respiratory System',
    description: 'Lungs & Breathing parenchyma, bronchial arborization and pleura',
    icon: 'respiratory',
    requiredLayers: ['visceral'],
  },
];

export function isModeAvailable(
  modeId: AnatomicalVisualizationMode,
  availableLayerIds: Set<string>
): boolean {
  const cfg = ANATOMY_MODES_CONFIG.find((m) => m.id === modeId);
  if (!cfg) return false;
  return cfg.requiredLayers.every((layerId) => availableLayerIds.has(layerId));
}

const LAYER_EXPLODED_OFFSETS: Record<string, [number, number, number]> = {
  body: [0, 0, 0.45],
  muscular: [0, 0, 0.24],
  visceral: [0, 0, 0.36],
  cardiovascular: [0, 0, 0.18],
  nervous: [0, 0.05, -0.22],
  lymphoid: [-0.26, 0, 0.14],
  skeletal: [0, 0, 0],
  joints: [0, 0, 0],
};

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 0.96, 3.15);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.92, 0);
const NOOP_RAYCAST = () => {};

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createConfiguredGltfLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

function disposeMaterial(mat: THREE.Material | THREE.Material[] | undefined) {
  if (!mat) return;
  if (Array.isArray(mat)) {
    for (const m of mat) m.dispose();
  } else {
    mat.dispose();
  }
}

interface CameraRigProps {
  selectedSystem: AnatomicalSystemId | null;
  selectedOrgan: SelectedOrganInfo | null;
  preset: CameraPreset | null;
  presetNonce: number;
  zoomRequest: { delta: number; nonce: number } | null;
  autoRotate: boolean;
  isSoftwareGl: boolean;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _viewDir = new THREE.Vector3();

function CameraRig({
  selectedSystem,
  selectedOrgan,
  preset,
  presetNonce,
  zoomRequest,
  autoRotate,
  isSoftwareGl,
}: CameraRigProps) {
  const { camera, invalidate, size } = useThree();
  const bodyDistance = Math.max(3.15, 0.9 / (2 * Math.tan(19 * Math.PI / 180) * Math.max(size.width / size.height, 0.35) * 0.82));
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const activeTransition = useRef(false);

  useEffect(() => {
    if (!selectedOrgan) return;
    const controls = controlsRef.current;
    _desiredTarget.set(...selectedOrgan.center);

    if (controls) {
      _viewDir.subVectors(camera.position, controls.target);
    } else {
      _viewDir.set(0.2, 0.15, 1);
    }
    if (_viewDir.lengthSq() < 0.001) {
      _viewDir.set(0.25, 0.15, 1);
    }
    _viewDir.normalize();

    const dist = THREE.MathUtils.clamp(selectedOrgan.radius * 3.2, 0.36, 1.85);
    _desiredPos.copy(_desiredTarget).addScaledVector(_viewDir, dist);
    activeTransition.current = true;
    invalidate();
  }, [selectedOrgan, camera, invalidate]);

  useEffect(() => {
    if (selectedOrgan || !selectedSystem) return;
    const meta = SYSTEM_META_MAP[selectedSystem];
    if (meta) {
      _desiredTarget.set(...meta.cameraTarget);
      _desiredPos.set(...meta.cameraOffset);
      activeTransition.current = true;
      invalidate();
    }
  }, [selectedSystem, selectedOrgan, invalidate]);

  useEffect(() => {
    if (!preset) return;
    if (preset === 'anterior') {
      _desiredTarget.copy(DEFAULT_TARGET);
      _desiredPos.set(0, 0.96, bodyDistance);
    } else if (preset === 'posterior') {
      _desiredTarget.copy(DEFAULT_TARGET);
      _desiredPos.set(0, 0.96, -bodyDistance);
    } else if (preset === 'lateral') {
      _desiredTarget.copy(DEFAULT_TARGET);
      _desiredPos.set(3.75, 0.96, 0.2);
    } else if (preset === 'superior') {
      _desiredTarget.copy(DEFAULT_TARGET);
      _desiredPos.set(0, 3.8, 0.25);
    } else if (preset === 'reset') {
      _desiredTarget.copy(DEFAULT_TARGET);
      _desiredPos.set(0, 0.96, bodyDistance);
    }
    activeTransition.current = true;
    invalidate();
  }, [preset, presetNonce, invalidate, bodyDistance]);

  useEffect(() => {
    if (!zoomRequest) return;
    const controls = controlsRef.current;
    const target = controls ? controls.target : DEFAULT_TARGET;
    _desiredTarget.copy(target);
    _viewDir.subVectors(camera.position, target);
    const currentDist = _viewDir.length() || 2.5;
    _viewDir.normalize();
    const nextDist = THREE.MathUtils.clamp(currentDist * zoomRequest.delta, 0.24, 6.2);
    _desiredPos.copy(target).addScaledVector(_viewDir, nextDist);
    activeTransition.current = true;
    invalidate();
  }, [zoomRequest, camera, invalidate]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (activeTransition.current) {
      const dampLambda = isSoftwareGl ? 14 : 5.8;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, dampLambda, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, dampLambda, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, dampLambda, delta);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, dampLambda, delta);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, dampLambda, delta);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, dampLambda, delta);

      if (
        camera.position.distanceTo(_desiredPos) < 0.008 &&
        controls.target.distanceTo(_desiredTarget) < 0.008
      ) {
        activeTransition.current = false;
      } else {
        invalidate();
      }
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 0.92, 0]}
      enableRotate
      enableZoom
      enablePan
      screenSpacePanning
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      autoRotate={autoRotate}
      autoRotateSpeed={1.1}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.06}
      minDistance={0.16}
      maxDistance={6.5}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI * 0.72}
      onStart={() => {
        activeTransition.current = false;
      }}
    />
  );
}

function cloneMaterialWithOverrides(
  base: THREE.Material,
  opts: {
    opacity: number;
    wireframe: boolean;
    xray: boolean;
    highlighted: boolean;
    dimmed: boolean;
    isolated: boolean;
  }
): THREE.Material {
  const std =
    base instanceof THREE.MeshStandardMaterial
      ? base.clone()
      : new THREE.MeshStandardMaterial({ color: '#cbd5e1' });

  const baseOpacity = base.transparent ? base.opacity : 1;
  let targetOpacity = baseOpacity * opts.opacity;

  if (opts.highlighted) {
    targetOpacity = 1;
  } else if (opts.isolated) {
    targetOpacity = 0.04;
  } else if (opts.dimmed) {
    targetOpacity = Math.min(targetOpacity, 0.14);
  } else if (opts.xray) {
    targetOpacity = Math.min(0.24, targetOpacity);
  }

  std.wireframe = opts.wireframe || (opts.isolated && !opts.highlighted);
  std.transparent = targetOpacity < 0.98 || opts.dimmed;
  std.opacity = targetOpacity;
  std.depthWrite = targetOpacity >= 0.9 && !opts.dimmed;

  if (opts.highlighted) {
    // Preserve natural organ color and tissue PBR; use thin silhouette outline + subtle illumination lift
    std.emissive = new THREE.Color('#f8fafc');
    std.emissiveIntensity = 0.06;
    std.roughness = Math.max(0.36, std.roughness);
    std.metalness = Math.min(0.06, std.metalness);
  } else {
    std.emissive = new THREE.Color('#000000');
    std.emissiveIntensity = 0;
    // Enhanced organic tissue PBR properties: realistic soft anatomical sheen without metallic reflections
    if (std.roughness < 0.28) std.roughness = 0.48;
    if (std.metalness > 0.12) std.metalness = 0.03;
  }
  std.needsUpdate = true;
  return std;
}

const OUTLINE_HELPER_NAME = '__cyan_outline_helper';

interface ZAnatomyLayerMeshProps {
  layerMeta: ZAnatomyManifestLayer;
  visible: boolean;
  layerOpacity: number;
  globalOpacity: number;
  renderStyle: RenderStyle;
  selectedOrganUuid: string | null;
  selectedSystem: AnatomicalSystemId | null;
  isolatedOrganUuid: string | null;
  hiddenMeshUuids: Set<string>;
  explodedFactor: number;
  normalizeTransform: { scale: number; offset: [number, number, number] };
  onLayerProgress: (layerId: string, loadedBytes: number, totalBytes: number) => void;
  onLayerLoaded: (layerId: string, organs: DiscoveredOrganEntry[]) => void;
  onLayerError: (layerId: string, error: string) => void;
  onOrganHover: (info: { displayName: string; layerLabel: string; system: AnatomicalSystemId } | null) => void;
  onOrganClick: (organ: SelectedOrganInfo) => void;
}

const ZAnatomyLayerMesh: React.FC<ZAnatomyLayerMeshProps> = ({
  layerMeta,
  visible,
  layerOpacity,
  globalOpacity,
  renderStyle,
  selectedOrganUuid,
  selectedSystem,
  isolatedOrganUuid,
  hiddenMeshUuids,
  explodedFactor,
  normalizeTransform,
  onLayerProgress,
  onLayerLoaded,
  onLayerError,
  onOrganHover,
  onOrganClick,
}) => {
  const { invalidate } = useThree();
  const [sceneRoot, setSceneRoot] = useState<THREE.Group | null>(null);
  const originalMaterialsRef = useRef<Map<THREE.Mesh, THREE.Material | THREE.Material[]>>(new Map());
  const hasStartedLoad = useRef(false);

  useEffect(() => {
    if (!visible || hasStartedLoad.current) return;
    hasStartedLoad.current = true;
    let cancelled = false;

    const loader = createConfiguredGltfLoader();
    onLayerProgress(layerMeta.id, 0, layerMeta.sizeBytes || 1);

    loader.load(
      layerMeta.url,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        root.scale.setScalar(normalizeTransform.scale);
        root.position.set(...normalizeTransform.offset);
        root.updateMatrixWorld(true);

        const organs: DiscoveredOrganEntry[] = [];
        const matMap = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
        const tmpBox = new THREE.Box3();
        const tmpCenter = new THREE.Vector3();
        const tmpSphere = new THREE.Sphere();

        root.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const mesh = obj as THREE.Mesh;
          const matArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          if (matArr.every((m) => /__DEFAULT/i.test(m?.name || ''))) {
            mesh.visible = false;
            return;
          }
          mesh.castShadow = layerMeta.id !== 'body';
          mesh.receiveShadow = true;
          matMap.set(mesh, mesh.material);

          const rawName = mesh.name || 'Structure';
          const system = correlateOrganToSystem(rawName, layerMeta.id);
          mesh.userData.layerId = layerMeta.id;
          mesh.userData.layerLabel = layerMeta.label;
          mesh.userData.system = system;

          tmpBox.setFromObject(mesh);
          if (!tmpBox.isEmpty()) {
            tmpBox.getCenter(tmpCenter);
            tmpBox.getBoundingSphere(tmpSphere);
            organs.push({
              rawName,
              displayName: formatOrganDisplayName(rawName),
              layerId: layerMeta.id,
              system,
              meshUuid: mesh.uuid,
              center: [tmpCenter.x, tmpCenter.y, tmpCenter.z],
              radius: tmpSphere.radius || 0.12,
            });
          }
        });

        originalMaterialsRef.current = matMap;
        onLayerProgress(layerMeta.id, layerMeta.sizeBytes || 1, layerMeta.sizeBytes || 1);
        setSceneRoot(root);
        onLayerLoaded(layerMeta.id, organs);
        invalidate();
      },
      (evt) => {
        if (cancelled) return;
        const total = evt.lengthComputable && evt.total > 0 ? evt.total : layerMeta.sizeBytes || 1;
        onLayerProgress(layerMeta.id, Math.min(evt.loaded, total), total);
      },
      (err) => {
        if (cancelled) return;
        hasStartedLoad.current = false;
        const msg = err instanceof Error ? err.message : `Failed to load ${layerMeta.fileName}`;
        onLayerError(layerMeta.id, msg);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [visible, layerMeta, normalizeTransform, onLayerProgress, onLayerLoaded, onLayerError, invalidate]);

  useFrame((_, delta) => {
    if (!sceneRoot) return;
    const explOffset = LAYER_EXPLODED_OFFSETS[layerMeta.id] || [0, 0, 0];
    const targetX = normalizeTransform.offset[0] + explOffset[0] * explodedFactor;
    const targetY = normalizeTransform.offset[1] + explOffset[1] * explodedFactor;
    const targetZ = normalizeTransform.offset[2] + explOffset[2] * explodedFactor;

    if (
      Math.abs(sceneRoot.position.x - targetX) > 0.001 ||
      Math.abs(sceneRoot.position.y - targetY) > 0.001 ||
      Math.abs(sceneRoot.position.z - targetZ) > 0.001
    ) {
      sceneRoot.position.x = THREE.MathUtils.damp(sceneRoot.position.x, targetX, 6.5, delta);
      sceneRoot.position.y = THREE.MathUtils.damp(sceneRoot.position.y, targetY, 6.5, delta);
      sceneRoot.position.z = THREE.MathUtils.damp(sceneRoot.position.z, targetZ, 6.5, delta);
      invalidate();
    }
  });

  useEffect(() => {
    if (!sceneRoot) return;
    sceneRoot.visible = visible;
    if (!visible) {
      invalidate();
      return;
    }

    const isGhostLayer =
      renderStyle === 'ghost-skeleton' &&
      (layerMeta.id === 'skeletal' || layerMeta.id === 'muscular' || layerMeta.id === 'joints' || layerMeta.id === 'body');
    const effectiveLayerOpacity = isGhostLayer
      ? Math.min(layerOpacity, 0.18)
      : layerOpacity * globalOpacity;

    const passThroughBodyShell = layerMeta.id === 'body' && effectiveLayerOpacity < 0.45;

    sceneRoot.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const orig = originalMaterialsRef.current.get(mesh);
      if (!orig) return;

      if (hiddenMeshUuids.has(mesh.uuid)) {
        mesh.visible = false;
        mesh.raycast = NOOP_RAYCAST;
        return;
      }

      mesh.visible = true;
      mesh.raycast = passThroughBodyShell ? NOOP_RAYCAST : THREE.Mesh.prototype.raycast;

      const isSelected = Boolean(selectedOrganUuid && mesh.uuid === selectedOrganUuid);
      const isIsolated = Boolean(isolatedOrganUuid && mesh.uuid !== isolatedOrganUuid);
      const meshSys = mesh.userData.system as AnatomicalSystemId | undefined;

      // Subtle BackSide silhouette outline for the selected organ (preserves natural surface colors)
      let existingOutline = mesh.getObjectByName(OUTLINE_HELPER_NAME) as THREE.Mesh | undefined;
      if (isSelected) {
        if (!existingOutline && mesh.geometry) {
          const outlineMat = new THREE.MeshBasicMaterial({
            color: '#38bdf8',
            side: THREE.BackSide,
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
            depthTest: true,
          });
          existingOutline = new THREE.Mesh(mesh.geometry, outlineMat);
          existingOutline.name = OUTLINE_HELPER_NAME;
          existingOutline.scale.set(1.022, 1.022, 1.022);
          existingOutline.raycast = NOOP_RAYCAST;
          mesh.add(existingOutline);
        } else if (existingOutline) {
          existingOutline.visible = true;
        }
      } else if (existingOutline) {
        existingOutline.visible = false;
        mesh.remove(existingOutline);
        disposeMaterial(existingOutline.material);
      }

      const dimmed = Boolean(
        selectedOrganUuid && !isSelected && !isIsolated
      ) || Boolean(
        !selectedOrganUuid && selectedSystem && meshSys && meshSys !== selectedSystem && layerMeta.id !== 'body'
      );

      const opts = {
        opacity: effectiveLayerOpacity,
        wireframe: renderStyle === 'wireframe',
        xray: renderStyle === 'xray',
        highlighted: isSelected,
        dimmed,
        isolated: isIsolated,
      };

      if (mesh.material !== orig) {
        disposeMaterial(mesh.material);
      }
      if (Array.isArray(orig)) {
        mesh.material = orig.map((m) => cloneMaterialWithOverrides(m, opts));
      } else {
        mesh.material = cloneMaterialWithOverrides(orig, opts);
      }
    });
    invalidate();
  }, [
    sceneRoot,
    visible,
    layerOpacity,
    globalOpacity,
    renderStyle,
    selectedOrganUuid,
    selectedSystem,
    isolatedOrganUuid,
    hiddenMeshUuids,
    layerMeta.id,
    invalidate,
  ]);

  useEffect(() => {
    if (!sceneRoot) return;
    return () => {
      sceneRoot.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        const outline = mesh.getObjectByName(OUTLINE_HELPER_NAME) as THREE.Mesh | undefined;
        if (outline) {
          mesh.remove(outline);
          disposeMaterial(outline.material);
        }
        mesh.geometry?.dispose();
        disposeMaterial(mesh.material);
        const orig = originalMaterialsRef.current.get(mesh);
        if (orig && orig !== mesh.material) {
          disposeMaterial(orig);
        }
      });
    };
  }, [sceneRoot]);

  if (!sceneRoot || !visible) return null;

  return (
    <primitive
      object={sceneRoot}
      onPointerOver={(e: { stopPropagation: () => void; object: THREE.Object3D }) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        const mesh = e.object as THREE.Mesh;
        onOrganHover({
          displayName: formatOrganDisplayName(mesh.name || 'Structure'),
          layerLabel: layerMeta.label,
          system: (mesh.userData.system as AnatomicalSystemId) || 'metabolic',
        });
      }}
      onPointerOut={(e: { stopPropagation: () => void }) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
        onOrganHover(null);
      }}
      onClick={(e: { stopPropagation: () => void; object: THREE.Object3D }) => {
        e.stopPropagation();
        const mesh = e.object as THREE.Mesh;
        const box = new THREE.Box3().setFromObject(mesh);
        const center = new THREE.Vector3();
        const sphere = new THREE.Sphere();
        box.getCenter(center);
        box.getBoundingSphere(sphere);
        const rawName = mesh.name || 'Structure';
        const system = correlateOrganToSystem(rawName, layerMeta.id);

        onOrganClick({
          rawName,
          displayName: formatOrganDisplayName(rawName),
          layerId: layerMeta.id,
          system,
          meshUuid: mesh.uuid,
          center: [center.x, center.y, center.z],
          radius: sphere.radius || 0.12,
        });
      }}
    />
  );
};

interface AnatomicalLabelsProps {
  onSelectTarget: (target: QuickAnatomyTarget) => void;
  isDark: boolean;
  labelMode: 'off' | 'selected' | 'report' | 'all';
  selectedOrganName?: string | null;
  reportSystems?: Set<string>;
}

const LANDMARK_LABELS: Array<{ id: string; label: string; pos: [number, number, number] }> = [
  { id: 'brain', label: 'Brain / Cerebrum', pos: [0, 1.72, 0.05] },
  { id: 'thyroid', label: 'Thyroid Gland', pos: [0, 1.55, 0.06] },
  { id: 'lungs', label: 'Lungs & Pleura', pos: [-0.18, 1.34, 0.12] },
  { id: 'heart', label: 'Heart & Aorta', pos: [0.06, 1.28, 0.14] },
  { id: 'liver', label: 'Liver', pos: [0.16, 1.14, 0.15] },
  { id: 'stomach', label: 'Stomach', pos: [-0.12, 1.16, 0.14] },
  { id: 'pancreas', label: 'Pancreas', pos: [0, 1.08, 0.08] },
  { id: 'kidneys', label: 'Kidneys', pos: [0.14, 0.98, -0.08] },
  { id: 'spleen', label: 'Spleen', pos: [-0.22, 1.15, 0.04] },
  { id: 'intestines', label: 'Intestinal Tract', pos: [0, 0.88, 0.14] },
  { id: 'skeleton', label: 'Osseous Skeleton', pos: [-0.28, 0.95, 0] },
];

function AnatomicalLabels({
  onSelectTarget,
  isDark,
  labelMode,
  selectedOrganName,
  reportSystems,
}: AnatomicalLabelsProps) {
  if (labelMode === 'off') return null;

  const visibleLandmarks = LANDMARK_LABELS.filter((lm) => {
    if (labelMode === 'all') return true;
    if (labelMode === 'selected') {
      if (!selectedOrganName) return false;
      const sel = selectedOrganName.toLowerCase();
      return sel.includes(lm.id) || lm.label.toLowerCase().includes(sel.split(' ')[0]);
    }
    if (labelMode === 'report') {
      if (!reportSystems || reportSystems.size === 0) return false;
      const target = QUICK_ANATOMY_TARGETS.find((t) => t.id === lm.id);
      return target?.system ? reportSystems.has(target.system) : false;
    }
    return false;
  });

  return (
    <group>
      {visibleLandmarks.map((lm) => (
        <group key={lm.id} position={lm.pos}>
          <mesh>
            <sphereGeometry args={[0.01, 14, 14]} />
            <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={0.65} />
          </mesh>
          <Html position={[0.022, 0.015, 0]} zIndexRange={[15, 0]}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const target = QUICK_ANATOMY_TARGETS.find((t) => t.id === lm.id);
                if (target) onSelectTarget(target);
              }}
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium tracking-tight whitespace-nowrap border cursor-pointer shadow-xs transition-colors ${
                isDark
                  ? 'bg-[#0B1222]/90 text-cyan-200 border-cyan-500/40 hover:bg-cyan-950/90'
                  : 'bg-white/90 text-cyan-950 border-cyan-400/70 hover:bg-cyan-50'
              }`}
            >
              <UiText value={lm.label} />
            </button>
          </Html>
        </group>
      ))}
    </group>
  );
}

interface DiagnosticStageProps {
  activeReport: MedicalReport | null;
  selectedSystem: AnatomicalSystemId | null;
  onSelectSystem: (sys: AnatomicalSystemId) => void;
  showGrid: boolean;
  showSystemMarkers: boolean;
  isDark: boolean;
}

function DiagnosticStage({
  activeReport,
  selectedSystem,
  onSelectSystem,
  showGrid,
  showSystemMarkers,
  isDark,
}: DiagnosticStageProps) {
  const paramsBySystem = useMemo(() => {
    const map = new Map<AnatomicalSystemId, LabParameter[]>();
    if (!activeReport) return map;
    for (const p of activeReport.parameters) {
      const list = map.get(p.system) ?? [];
      list.push(p);
      map.set(p.system, list);
    }
    return map;
  }, [activeReport]);

  const plinthColor = isDark ? '#0b1426' : '#e2e8f0';
  const ringColor = isDark ? '#1e3a5f' : '#94a3b8';

  return (
    <group>
      {/* Futuristic circular platform beneath the human atlas */}
      <mesh position={[0, -0.025, 0]} receiveShadow>
        <cylinderGeometry args={[0.92, 1.02, 0.05, 64]} />
        <meshStandardMaterial color={plinthColor} roughness={0.48} metalness={0.42} />
      </mesh>

      <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.74, 0.76, 64]} />
        <meshBasicMaterial color="#06b6d4" transparent opacity={0.65} />
      </mesh>

      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.88, 0.89, 64]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.32} />
      </mesh>

      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.48, 0.488, 64]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.45} />
      </mesh>

      {showGrid && (
        <gridHelper
          args={[8, 24, isDark ? '#153252' : '#cbd5e1', isDark ? '#0c1a30' : '#e2e8f0']}
          position={[0, -0.049, 0]}
        />
      )}

      {showSystemMarkers &&
        ANATOMICAL_SYSTEMS.map((sys) => {
          const sysParams = paramsBySystem.get(sys.id) ?? [];
          if (sysParams.length === 0 && selectedSystem !== sys.id) return null;

          const hasFlagged = sysParams.some((p) => p.status !== 'optimal');
          const isCritical = sysParams.some((p) => p.status === 'critical');
          const isSelected = selectedSystem === sys.id;
          const nodeColor = isCritical
            ? '#f43f5e'
            : hasFlagged
              ? '#f59e0b'
              : sysParams.length > 0
                ? '#10b981'
                : '#38bdf8';

          return (
            <group key={sys.id} position={sys.position}>
              <mesh
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSystem(sys.id);
                }}
              >
                <sphereGeometry args={[isSelected ? 0.026 : 0.018, 20, 20]} />
                <meshStandardMaterial
                  color={nodeColor}
                  emissive={nodeColor}
                  emissiveIntensity={0.65}
                  roughness={0.25}
                />
              </mesh>
              <Html position={[0.04, 0.02, 0]} zIndexRange={[5, 0]}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSystem(sys.id);
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap border cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-semibold'
                      : isDark
                        ? 'bg-[#0B1222]/90 text-slate-200 border-slate-700/80'
                        : 'bg-white/95 text-slate-800 border-slate-300'
                  }`}
                >
                  <UiText value={sys.label} />
                  <UiText value={sysParams.length > 0 ? ` · ${sysParams.length}` : ''} />
                </button>
              </Html>
            </group>
          );
        })}
    </group>
  );
}

export const AnatomyViewer: React.FC<AnatomyViewerProps> = ({
  activeReport,
  selectedSystem,
  onSelectSystem,
  selectedOrgan: controlledOrgan,
  onSelectOrgan: onControlledSelectOrgan,
  linkedParameter,
  onSelectLinkedParameter,
  explorationMode: controlledExplorationMode,
  onExplorationModeChange,
  modelAsset,
  onUploadModelFile,
  onNavigate,
  isDark,
  compact = false,
  anatomicalPreferences,
  onOrgansDiscovered,
  onLayersStateChange,
}) => {
  const modelQuality = anatomicalPreferences?.modelQuality || 'high';
  const shadowQuality = anatomicalPreferences?.shadowQuality || 'high';
  const autoRotateSpeed = anatomicalPreferences?.autoRotateSpeed ?? 1.0;
  const initialMode = (anatomicalPreferences?.defaultMode as AnatomicalVisualizationMode) || 'transparent-skin';
  const initialOrientation = (anatomicalPreferences?.cameraOrientation as CameraPreset) || 'anterior';
  const containerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const root = containerRef.current;
    const toolbar = root?.querySelector('.anatomy-toolbar');
    if (!root || !toolbar || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => root.style.setProperty('--anatomy-toolbar-height', toolbar.getBoundingClientRect().height + 'px'));
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, []);
  const [isSoftwareGl] = useState(() => detectSoftwareGl());
  const [preset, setPreset] = useState<CameraPreset | null>(null);
  const [presetNonce, setPresetNonce] = useState(0);
  const [zoomRequest, setZoomRequest] = useState<{ delta: number; nonce: number } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Exploration Mode: Full Anatomy vs My Report (+ Outside-Range / Within-Range filter)
  const [internalExplorationMode, setInternalExplorationMode] = useState<'full' | 'report-linked'>(
    activeReport ? 'report-linked' : 'full'
  );
  const activeExplorationMode = controlledExplorationMode ?? internalExplorationMode;
  const { language: appLanguage } = useLanguage();
  const [reportResultFilter, setReportResultFilter] = useState<'all' | 'outside-range' | 'within-range'>('all');
  const [tourSnap, dispatchTour] = useReducer(tourReducer, undefined, createInitialTourSnapshot);
  const tourActive = isTourActiveState(tourSnap.state);
  const tourPaused = tourSnap.state === 'paused';
  const tourIndex = tourSnap.stepIndex;
  const prevReportIdRef = useRef<string | null>(activeReport?.id || null);

  // Selected parameter & missing structure notifications
  const [selectedLinkedParam, setSelectedLinkedParam] = useState<LabParameter | null>(null);
  const [missingStructureNotice, setMissingStructureNotice] = useState<{
    title: string;
    message: string;
    parameter: LabParameter;
    mapping?: ParameterAnatomicalMapping | null;
  } | null>(null);
  const [reportParamsDrawerOpen, setReportParamsDrawerOpen] = useState(false);
  const pendingParameterTargetRef = useRef<{
    param: LabParameter;
    mapping: ParameterAnatomicalMapping;
  } | null>(null);

  // Advanced Visual Modes & Controls
  const [activeMode, setActiveMode] = useState<AnatomicalVisualizationMode>(initialMode);
  const [renderStyle, setRenderStyle] = useState<RenderStyle>('standard');
  const [skinOpacity, setSkinOpacity] = useState(
    anatomicalPreferences?.skinOpacity ?? (anatomicalPreferences?.transparentSkin ?? true ? 0.2 : 1.0)
  );
  const [globalOpacity, setGlobalOpacity] = useState(1);
  const [explodedFactor, setExplodedFactor] = useState(anatomicalPreferences?.explodedDistance ?? 0);
  const [showLabels, setShowLabels] = useState(anatomicalPreferences?.showLabels ?? false);
  const [labelMode, setLabelMode] = useState<'off' | 'selected' | 'report' | 'all'>(
    activeReport ? 'off' : anatomicalPreferences?.showLabels ? 'all' : 'off'
  );
  const [cleanView, setCleanView] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [qualityTier, setQualityTier] = useState<'auto' | 'standard' | 'high' | 'ultra'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('medlens_3d_quality');
      if (saved && ['auto', 'standard', 'high', 'ultra'].includes(saved)) {
        return saved as 'auto' | 'standard' | 'high' | 'ultra';
      }
    }
    return 'auto';
  });
  const [tourAudioEnabled, setTourAudioEnabled] = useState(true);
  const [tourPlayNonce, setTourPlayNonce] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [showSystemMarkers, setShowSystemMarkers] = useState(false);
  const [autoRotate, setAutoRotate] = useState(anatomicalPreferences?.autoRotate ?? false);

  // Organ Isolation & Structure Hiding
  const [isolatedOrganUuid, setIsolatedOrganUuid] = useState<string | null>(null);
  const [hiddenMeshUuids, setHiddenMeshUuids] = useState<Set<string>>(new Set());

  // Search & Navigation
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(compact);
  const [modesDrawerOpen, setModesDrawerOpen] = useState(false);
  const [layersDrawerOpen, setLayersDrawerOpen] = useState(false);
  const [structuresOpen, setStructuresOpen] = useState(false);
  const [attributionOpen, setAttributionOpen] = useState(false);
  const [disclaimerOpen, setDisclaimerOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [organSheetExpanded, setOrganSheetExpanded] = useState(false);

  // Model & Layers State
  const [manifest, setManifest] = useState<ZAnatomyManifest | null>(null);
  const [manifestChecked, setManifestChecked] = useState(false);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [layerVisibility, setLayerVisibility] = useState<Record<string, boolean>>({});
  const [layerOpacities, setLayerOpacities] = useState<Record<string, number>>({});
  const [loadedLayers, setLoadedLayers] = useState<Record<string, boolean>>({});
  const [layerProgress, setLayerProgress] = useState<Record<string, { loaded: number; total: number }>>({});
  const [layerErrors, setLayerErrors] = useState<Record<string, string>>({});
  const organsByLayerRef = useRef<Map<string, DiscoveredOrganEntry[]>>(new Map());
  const pendingTargetRef = useRef<QuickAnatomyTarget | null>(null);

  const [internalSelectedOrgan, setInternalSelectedOrgan] = useState<SelectedOrganInfo | null>(null);
  const activeOrgan = controlledOrgan !== undefined ? controlledOrgan : internalSelectedOrgan;
  const [hoveredOrgan, setHoveredOrgan] = useState<{
    displayName: string;
    layerLabel: string;
    system: AnatomicalSystemId;
  } | null>(null);

  const activeOrganRegistryEntry: OrganRegistryEntry | null = useMemo(() => {
    if (!activeOrgan) return null;
    return lookupOrganByMeshName(activeOrgan.rawName);
  }, [activeOrgan]);

  // Bidirectional mapping: find report parameters mapped to selected organ
  const organLinkedReportParameters = useMemo(() => {
    if (!activeOrgan || !activeReport) return [];
    return findParametersForOrgan(activeOrgan.rawName, activeReport);
  }, [activeOrgan, activeReport]);

  const allDiscoveredOrgans: DiscoveredOrganEntry[] = useMemo(() => {
    const list: DiscoveredOrganEntry[] = [];
    for (const arr of organsByLayerRef.current.values()) {
      list.push(...arr);
    }
    return list;
  }, [loadedLayers]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      } else if (document.fullscreenElement === containerRef.current) {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/models/z-anatomy/manifest.json')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading /models/z-anatomy/manifest.json`);
        }
        return res.json();
      })
      .then((data: ZAnatomyManifest | null) => {
        if (cancelled) return;
        if (data && Array.isArray(data.layers) && data.layers.length > 0) {
          setManifest(data);
          setManifestError(null);
          const vis: Record<string, boolean> = {};
          const opac: Record<string, number> = {};
          for (const l of data.layers) {
            vis[l.id] = l.defaultVisible;
            opac[l.id] = l.defaultOpacity ?? 1;
          }
          setLayerVisibility(vis);
          setLayerOpacities(opac);
          if (opac.body !== undefined) {
            setSkinOpacity(opac.body);
          }
        } else {
          setManifestError('Z-Anatomy manifest contained no anatomical layer entries.');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setManifestError(
            err instanceof Error ? err.message : 'Unable to fetch /models/z-anatomy/manifest.json'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setManifestChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const zAnatomyTransform = useMemo(() => {
    if (!manifest) return { scale: 0.01, offset: [0, 0.02, 0] as [number, number, number] };
    const [minX, minY, minZ] = manifest.globalBounds.min;
    const [maxX, maxY, maxZ] = manifest.globalBounds.max;
    const sizeX = maxX - minX;
    const sizeY = maxY - minY;
    const sizeZ = maxZ - minZ;
    const maxDim = Math.max(sizeX, sizeY, sizeZ) || 1;
    const scale = 1.85 / maxDim;
    const centerX = (minX + maxX) * 0.5;
    const centerZ = (minZ + maxZ) * 0.5;
    return {
      scale,
      offset: [-centerX * scale, -minY * scale + 0.02, -centerZ * scale] as [number, number, number],
    };
  }, [manifest]);

  // Synchronize layers state to parent views
  useEffect(() => {
    if (!manifest || !onLayersStateChange) return;
    const list: AnatomicalLayerState[] = manifest.layers.map((l) => {
      const visible = Boolean(layerVisibility[l.id]);
      const loaded = Boolean(loadedLayers[l.id]);
      const err = layerErrors[l.id] || null;
      return {
        id: l.id,
        label: l.label,
        visible,
        opacity: layerOpacities[l.id] ?? 1,
        meshCount: l.meshCount,
        loaded,
        loading: visible && !loaded && !err,
        error: err,
      };
    });
    onLayersStateChange(list);
  }, [manifest, layerVisibility, layerOpacities, loadedLayers, layerErrors, onLayersStateChange]);

  const handleOrganSelect = useCallback(
    (organ: SelectedOrganInfo | null) => {
      if (onControlledSelectOrgan) {
        onControlledSelectOrgan(organ);
      } else {
        setInternalSelectedOrgan(organ);
      }
      if (organ) {
        onSelectSystem(organ.system);
      }
    },
    [onControlledSelectOrgan, onSelectSystem]
  );

  const applyQuickTarget = useCallback(
    (target: QuickAnatomyTarget, organs: DiscoveredOrganEntry[]) => {
      if (target.elevateOpacity !== undefined) {
        setLayerOpacities((prev) => ({ ...prev, [target.layerId]: target.elevateOpacity! }));
      }
      if (target.meshPattern) {
        const match = organs.find((o) => target.meshPattern!.test(o.rawName));
        if (match) {
          handleOrganSelect(match);
          return true;
        }
      }
      handleOrganSelect(null);
      if (target.system) {
        onSelectSystem(target.system);
      } else {
        onSelectSystem(null);
        setPreset('anterior');
        setPresetNonce((n) => n + 1);
      }
      return true;
    },
    [handleOrganSelect, onSelectSystem]
  );

  const handleLayerProgress = useCallback(
    (layerId: string, loadedBytes: number, totalBytes: number) => {
      setLayerProgress((prev) => ({
        ...prev,
        [layerId]: { loaded: loadedBytes, total: Math.max(totalBytes, 1) },
      }));
    },
    []
  );

  const handleLayerLoaded = useCallback(
    (layerId: string, organs: DiscoveredOrganEntry[]) => {
      setLoadedLayers((prev) => ({ ...prev, [layerId]: true }));
      organsByLayerRef.current.set(layerId, organs);
      if (onOrgansDiscovered) {
        const merged: DiscoveredOrganEntry[] = [];
        for (const arr of organsByLayerRef.current.values()) {
          merged.push(...arr);
        }
        onOrgansDiscovered(merged);
      }
      const pending = pendingTargetRef.current;
      if (pending && pending.layerId === layerId) {
        pendingTargetRef.current = null;
        applyQuickTarget(pending, organs);
      }

      const pendingParam = pendingParameterTargetRef.current;
      if (pendingParam && pendingParam.mapping.layerId === layerId) {
        pendingParameterTargetRef.current = null;
        const result = findMatchingDiscoveredOrganForParameter(pendingParam.mapping, organs);
        if (result.isAssetAvailable && result.matchedOrgan) {
          setMissingStructureNotice(null);
          handleOrganSelect(result.matchedOrgan);
        } else {
          setMissingStructureNotice({
            title: pendingParam.mapping.primaryOrganName,
            message:
              result.missingStructureMessage ||
              `The anatomical structure "${pendingParam.mapping.primaryOrganName}" is not present in the active 3D model asset.`,
            parameter: pendingParam.param,
            mapping: pendingParam.mapping,
          });
          handleOrganSelect(null);
          onSelectSystem(pendingParam.param.system);
        }
      }
    },
    [onOrgansDiscovered, applyQuickTarget, handleOrganSelect, onSelectSystem]
  );

  const handleLayerError = useCallback((layerId: string, error: string) => {
    setLayerErrors((prev) => ({ ...prev, [layerId]: error }));
  }, []);

  const handleQuickStructureSelect = (target: QuickAnatomyTarget) => {
    setStructuresOpen(false);
    setSearchOpen(false);
    setLayerVisibility((prev) => ({ ...prev, [target.layerId]: true }));
    if (loadedLayers[target.layerId]) {
      const layerOrgans = organsByLayerRef.current.get(target.layerId) || [];
      applyQuickTarget(target, layerOrgans);
    } else {
      pendingTargetRef.current = target;
      if (target.elevateOpacity !== undefined) {
        setLayerOpacities((prev) => ({ ...prev, [target.layerId]: target.elevateOpacity! }));
      }
      if (!target.meshPattern && target.system) {
        handleOrganSelect(null);
        onSelectSystem(target.system);
      }
    }
  };

  // Bidirectional interaction: select medical parameter and locate corresponding real 3D mesh
  const handleSelectParameter = useCallback(
    (param: LabParameter | null) => {
      setSelectedLinkedParam(param);
      if (onSelectLinkedParameter) {
        onSelectLinkedParameter(param);
      }
      if (!param) {
        setMissingStructureNotice(null);
        return;
      }

      const mapping = findAnatomicalMappingForParameter(param);
      if (mapping) {
        // Ensure the required layer is turned on
        setLayerVisibility((prev) => ({ ...prev, [mapping.layerId]: true }));
        if (mapping.layerId !== 'body') {
          setSkinOpacity(0.18);
          setLayerOpacities((prev) => ({ ...prev, body: 0.18 }));
        }

        if (loadedLayers[mapping.layerId]) {
          const layerOrgans = organsByLayerRef.current.get(mapping.layerId) || [];
          const result = findMatchingDiscoveredOrganForParameter(mapping, layerOrgans);
          if (result.isAssetAvailable && result.matchedOrgan) {
            setMissingStructureNotice(null);
            handleOrganSelect(result.matchedOrgan);
          } else {
            // Missing structure in 3D model: report honestly without fake geometry
            setMissingStructureNotice({
              title: mapping.primaryOrganName,
              message:
                result.missingStructureMessage ||
                `The anatomical structure "${mapping.primaryOrganName}" is not present in the currently loaded 3D model asset . Displaying verified laboratory results and educational physiological correlation.`,
              parameter: param,
              mapping,
            });
            handleOrganSelect(null);
            onSelectSystem(param.system);
          }
        } else {
          // Layer is still loading: queue target for activation when loaded
          pendingParameterTargetRef.current = { param, mapping };
          handleOrganSelect(null);
          onSelectSystem(param.system);
        }
      } else {
        handleOrganSelect(null);
        onSelectSystem(param.system);
      }
    },
    [loadedLayers, handleOrganSelect, onSelectSystem, onSelectLinkedParameter]
  );

  // Sync external linkedParameter prop
  useEffect(() => {
    if (linkedParameter !== undefined) {
      handleSelectParameter(linkedParameter);
    }
  }, [linkedParameter, handleSelectParameter]);

  // Sync report updates & clear stale markers when switching reports
  useEffect(() => {
    const nextId = activeReport?.id || null;
    if (nextId !== prevReportIdRef.current) {
      prevReportIdRef.current = nextId;
      setSelectedLinkedParam(null);
      setMissingStructureNotice(null);
      setIsolatedOrganUuid(null);
      dispatchTour({ type: 'REPORT_CHANGE' });
      stopVoiceNarration();
      setReportResultFilter('all');
      if (nextId && !controlledExplorationMode) {
        setInternalExplorationMode('report-linked');
      }
      return;
    }

    if (!activeReport) {
      setSelectedLinkedParam(null);
      setMissingStructureNotice(null);
    } else if (selectedLinkedParam) {
      const match = activeReport.parameters.find(
        (p) => p.id === selectedLinkedParam.id || p.name === selectedLinkedParam.name
      );
      if (match) setSelectedLinkedParam(match);
    }
  }, [activeReport, controlledExplorationMode, selectedLinkedParam]);

  const filteredReportParameters = useMemo(() => {
    if (!activeReport) return [];
    if (reportResultFilter === 'outside-range') {
      return activeReport.parameters.filter((p) => p.status !== 'optimal');
    }
    if (reportResultFilter === 'within-range') {
      return activeReport.parameters.filter((p) => p.status === 'optimal');
    }
    return activeReport.parameters;
  }, [activeReport, reportResultFilter]);

  const tourSteps = useMemo(() => {
    if (!activeReport) return [];
    const seenSystems = new Set<string>();
    const steps: Array<{ param: LabParameter; mapping: ParameterAnatomicalMapping }> = [];
    for (const p of filteredReportParameters) {
      const mapping = findAnatomicalMappingForParameter(p);
      if (!mapping) continue;
      const key = `${mapping.primaryOrganName}:${p.system}`;
      if (seenSystems.has(key)) continue;
      seenSystems.add(key);
      steps.push({ param: p, mapping });
    }
    return steps;
  }, [activeReport, filteredReportParameters]);

  const goToTourStep = useCallback(
    (index: number) => {
      if (tourSteps.length === 0) return;
      stopVoiceNarration();
      if (!tourActive) {
        const vs = loadVoiceSettings();
        dispatchTour({
          type: 'START',
          totalSteps: tourSteps.length,
          autoAdvance: vs.autoAdvance,
          startIndex: ((index % tourSteps.length) + tourSteps.length) % tourSteps.length,
        });
        return;
      }
      if (index > tourIndex) {
        dispatchTour({ type: 'NEXT' });
      } else if (index < tourIndex) {
        dispatchTour({ type: 'PREV' });
      } else {
        dispatchTour({ type: 'REPLAY' });
      }
    },
    [tourSteps.length, tourActive, tourIndex]
  );

  // Persist quality setting & stop any speech when unmounting
  useEffect(() => {
    try {
      localStorage.setItem('medlens_3d_quality', qualityTier);
    } catch {
      // ignore
    }
  }, [qualityTier]);

  useEffect(() => {
    return () => {
      stopVoiceNarration();
    };
  }, []);

  // Language change during active tour: pause safely, cancel old narration, preserve organ & index
  useEffect(() => {
    if (tourActive) {
      stopVoiceNarration();
      dispatchTour({ type: 'LANGUAGE_CHANGE' });
    }
  }, [appLanguage]);

  // Presentation Mode keyboard navigation (ignored while typing in inputs)
  useEffect(() => {
    if (!presentationMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'Escape') {
        setPresentationMode(false);
      } else if (e.key === 'ArrowRight' && tourSteps.length > 0) {
        e.preventDefault();
        goToTourStep(tourIndex + 1);
      } else if (e.key === 'ArrowLeft' && tourSteps.length > 0) {
        e.preventDefault();
        goToTourStep(tourIndex - 1);
      } else if (e.key === ' ' && tourActive) {
        e.preventDefault();
        dispatchTour({ type: tourPaused ? 'RESUME' : 'PAUSE' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presentationMode, tourSteps.length, tourIndex, tourActive, tourPaused, goToTourStep]);

  const effectiveQuality = useMemo<'standard' | 'high' | 'ultra'>(() => {
    if (qualityTier === 'auto') {
      return isSoftwareGl ? 'standard' : 'high';
    }
    return qualityTier;
  }, [qualityTier, isSoftwareGl]);

  // Event-driven Tour State Machine driver (replaces old 5s setInterval)
  useEffect(() => {
    if (!tourActive || !tourSteps[tourIndex]) return;
    const { sessionId, playbackId, state } = tourSnap;
    if (!sessionId || !playbackId) return;

    if (state === 'preparing') {
      handleSelectParameter(tourSteps[tourIndex].param);
      const camTimer = window.setTimeout(() => {
        dispatchTour({ type: 'CAMERA_READY', sessionId, playbackId });
      }, 450);
      return () => window.clearTimeout(camTimer);
    }

    if (state === 'loadingNarration') {
      if (tourAudioEnabled) {
        setTourPlayNonce((n) => n + 1);
      }
      return;
    }

    if (state === 'transitioning') {
      const delayMs = loadVoiceSettings().transitionDelayMs;
      const transTimer = window.setTimeout(() => {
        dispatchTour({ type: 'TRANSITION_NEXT', sessionId, playbackId });
      }, delayMs);
      return () => window.clearTimeout(transTimer);
    }
  }, [tourActive, tourSnap.state, tourSnap.sessionId, tourSnap.playbackId, tourIndex, tourSteps, tourAudioEnabled, handleSelectParameter]);

  // Available Layers & Visualization Modes (based on manifest assets)
  const availableLayerIds = useMemo(() => {
    if (!manifest) return new Set<string>();
    return new Set(manifest.layers.map((l) => l.id));
  }, [manifest]);

  const availableModes = useMemo(() => {
    return ANATOMY_MODES_CONFIG.filter((m) => isModeAvailable(m.id, availableLayerIds)).map((m) => m.id);
  }, [availableLayerIds]);

  const [modeToast, setModeToast] = useState<string | null>(null);
  const modeToastTimerRef = useRef<number | null>(null);

  // Switch between the 9 Anatomical Visualization Modes
  const handleSelectMode = useCallback(
    (mode: AnatomicalVisualizationMode) => {
      if (!isModeAvailable(mode, availableLayerIds)) return;
      setActiveMode(mode);
      setModesDrawerOpen(false);
      setIsolatedOrganUuid(null);

      setLayerVisibility((prev) => {
        const next: Record<string, boolean> = { ...prev };
        for (const k of Object.keys(next)) {
          next[k] = false;
        }

        switch (mode) {
          case 'external-body':
            next.body = true;
            break;
          case 'transparent-skin':
            next.body = true;
            next.visceral = true;
            next.cardiovascular = true;
            next.lymphoid = true;
            next.joints = false;
            break;
          case 'internal-organs':
            next.body = false;
            next.visceral = true;
            next.cardiovascular = true;
            next.lymphoid = true;
            next.joints = false;
            break;
          case 'circulatory':
            next.body = false;
            next.visceral = false;
            next.cardiovascular = true;
            next.lymphoid = false;
            next.joints = false;
            break;
          case 'digestive':
            next.body = false;
            next.visceral = true;
            next.cardiovascular = false;
            next.lymphoid = false;
            next.joints = false;
            break;
          case 'respiratory':
            next.body = false;
            next.visceral = true;
            next.cardiovascular = false;
            next.lymphoid = false;
            next.joints = false;
            break;
          case 'skeletal':
            next.skeletal = true;
            next.joints = true;
            break;
          case 'muscular':
            next.muscular = true;
            break;
          case 'nervous':
            next.nervous = true;
            break;
          default:
            return next;
        }
        return next;
      });

      setLayerOpacities((prev) => {
        const next = { ...prev };
        if (mode === 'external-body') {
          next.body = 1.0;
          setSkinOpacity(1.0);
        } else if (mode === 'transparent-skin') {
          next.body = 0.2;
          setSkinOpacity(0.2);
        }
        return next;
      });

      if (mode === 'digestive') {
        onSelectSystem('metabolic');
      } else if (mode === 'respiratory') {
        onSelectSystem('pulmonary');
      } else if (mode === 'circulatory') {
        onSelectSystem('cardiovascular');
      } else if (mode === 'nervous') {
        onSelectSystem('neurological');
      } else if (mode === 'skeletal' || mode === 'muscular') {
        onSelectSystem('musculoskeletal');
      } else {
        onSelectSystem(null);
      }
    },
    [availableLayerIds, onSelectSystem]
  );

  const cycleMode = useCallback(
    (direction: 'next' | 'prev') => {
      if (availableModes.length === 0) return;
      const currentIndex = availableModes.indexOf(activeMode);
      let nextIndex = 0;
      if (direction === 'next') {
        nextIndex = currentIndex >= 0 ? (currentIndex + 1) % availableModes.length : 0;
      } else {
        nextIndex = currentIndex >= 0 ? (currentIndex - 1 + availableModes.length) % availableModes.length : 0;
      }
      const nextMode = availableModes[nextIndex];
      if (nextMode) {
        handleSelectMode(nextMode);
        const title = nextMode.replace('-', ' ');
        setModeToast(`Visualization Mode: ${title.toUpperCase()}`);
        if (modeToastTimerRef.current) window.clearTimeout(modeToastTimerRef.current);
        modeToastTimerRef.current = window.setTimeout(() => {
          setModeToast(null);
        }, 2200);
      }
    },
    [availableModes, activeMode, handleSelectMode]
  );

  // Gesture Interaction Layer: Shift/Alt + Mouse Wheel to cycle modes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.shiftKey || e.altKey) {
        e.preventDefault();
        if (e.deltaY > 0) {
          cycleMode('next');
        } else if (e.deltaY < 0) {
          cycleMode('prev');
        }
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [cycleMode]);

  // Gesture Interaction Layer: Multi-touch drag gestures to cycle modes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let touchStartX = 0;
    let touchStartY = 0;
    let touchCount = 0;
    let touchStartTime = 0;

    const handleTouchStart = (e: TouchEvent) => {
      touchCount = e.touches.length;
      if (touchCount >= 2) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = Date.now();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (touchCount >= 3 && e.changedTouches.length > 0) {
        const deltaX = e.changedTouches[0].clientX - touchStartX;
        const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartY);
        const elapsed = Date.now() - touchStartTime;
        if (elapsed < 600 && deltaY < 80 && Math.abs(deltaX) > 40) {
          if (deltaX > 0) {
            cycleMode('prev');
          } else {
            cycleMode('next');
          }
        }
      }
      touchCount = 0;
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [cycleMode]);

  const handleSkinOpacityChange = (val: number) => {
    setSkinOpacity(val);
    setLayerOpacities((prev) => ({ ...prev, body: val }));
  };

  const handleIsolateOrgan = () => {
    if (!activeOrgan) return;
    setIsolatedOrganUuid((curr) => (curr === activeOrgan.meshUuid ? null : activeOrgan.meshUuid));
  };

  const handleHideSelectedStructure = () => {
    if (!activeOrgan) return;
    setHiddenMeshUuids((prev) => {
      const next = new Set(prev);
      next.add(activeOrgan.meshUuid);
      return next;
    });
    handleOrganSelect(null);
  };

  const handleUnhideAll = () => {
    setHiddenMeshUuids(new Set());
  };

  const handleRestoreCompleteBody = () => {
    setIsolatedOrganUuid(null);
    setHiddenMeshUuids(new Set());
    setExplodedFactor(0);
    handleOrganSelect(null);
    onSelectSystem(null);
    handleSelectMode('transparent-skin');
    triggerPreset('anterior');
  };

  const triggerPreset = (nextPreset: CameraPreset) => {
    if (nextPreset === 'reset') {
      handleRestoreCompleteBody();
      setAutoRotate(false);
    }
    setPreset(nextPreset);
    setPresetNonce((n) => n + 1);
  };

  const triggerZoom = (factor: number) => {
    setZoomRequest((prev) => ({ delta: factor, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!isFullscreen && el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allDiscoveredOrgans
      .filter((org) => org.displayName.toLowerCase().includes(q) || org.rawName.toLowerCase().includes(q))
      .slice(0, 16);
  }, [searchQuery, allDiscoveredOrgans]);

  const hasActiveAtlas = Boolean(manifest);
  const visibleAtlasLayers = useMemo(
    () => (hasActiveAtlas ? manifest!.layers.filter((l) => layerVisibility[l.id]) : []),
    [hasActiveAtlas, manifest, layerVisibility]
  );

  const anyVisibleLoading = visibleAtlasLayers.some(
    (l) => !loadedLayers[l.id] && !layerErrors[l.id]
  );

  const loadingProgressStats = useMemo(() => {
    if (!hasActiveAtlas || visibleAtlasLayers.length === 0) {
      return { percent: 100, label: '' };
    }
    let loadedBytes = 0;
    let totalBytes = 0;
    let doneCount = 0;
    for (const l of visibleAtlasLayers) {
      const p = layerProgress[l.id];
      const layerTotal = p?.total || l.sizeBytes || 1;
      totalBytes += layerTotal;
      if (loadedLayers[l.id]) {
        loadedBytes += layerTotal;
        doneCount += 1;
      } else {
        loadedBytes += Math.min(p?.loaded || 0, layerTotal);
      }
    }
    const percent = totalBytes > 0 ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100)) : 0;
    return {
      percent: doneCount === visibleAtlasLayers.length ? 100 : percent,
      label: `Preparing anatomy (${doneCount}/${visibleAtlasLayers.length})`,
    };
  }, [hasActiveAtlas, visibleAtlasLayers, layerProgress, loadedLayers]);

  const stageBg = isDark ? '#060B16' : '#F1F5F9';

  return (
    <div
      ref={containerRef}
      className={`anatomy-viewer relative overflow-hidden border border-slate-200 dark:border-slate-800/80 bg-slate-100 dark:bg-[#060B16] select-none ${
        isFullscreen || presentationMode
          ? 'fixed inset-0 z-50 w-screen h-screen rounded-none'
          : `w-full rounded-xl ${compact ? 'h-[520px] sm:h-[620px] lg:h-[740px]' : 'h-[560px] sm:h-[680px] lg:h-[800px]'}`
      }`}
    >
      {/* Top HUD Bar */}
      <div className="anatomy-toolbar pointer-events-none z-20 flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="anatomy-toolbar__intro rounded-lg px-3 py-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Box className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              <span><UiText value={"Interactive Human Anatomy"} /></span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
              <UiText value={activeExplorationMode === 'report-linked' && activeReport
                ? `My Report: ${activeReport.title} (${activeReport.parameters.length} parameters)`
                : 'Explore the human body'} />
            </p>
          </div>

          {/* Exploration Mode Switcher */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/95 p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => {
                if (onExplorationModeChange) onExplorationModeChange('report-linked');
                else setInternalExplorationMode('report-linked');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeExplorationMode === 'report-linked'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
              title={ui("My Report Exploration: Connect 3D anatomy directly to verified report parameters")}
            >
              <Activity className="w-3.5 h-3.5 text-cyan-500" />
              <span className="hidden sm:inline"><UiText value={"My Report"} /></span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onExplorationModeChange) onExplorationModeChange('full');
                else setInternalExplorationMode('full');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeExplorationMode === 'full'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
              title={ui("Full Anatomy Exploration: Browse all 3D anatomical structures and layers")}
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline"><UiText value={"Full Body"} /></span>
            </button>
          </div>

          {/* Educational Disclaimer Pill */}
          <button
            type="button"
            onClick={() => setDisclaimerOpen((v) => !v)}
            className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 px-2.5 py-1.5 text-[11px] font-medium text-cyan-700 dark:text-cyan-300 transition-colors cursor-pointer hidden md:flex items-center gap-1.5"
            title={ui("General educational anatomical model disclaimer")}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-cyan-500" />
            <span><UiText value={"General Anatomy"} /></span>
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          {/* Report Biomarkers Drawer Trigger (in My Report mode) */}
          {activeExplorationMode === 'report-linked' && activeReport && (
            <button
              type="button"
              onClick={() => {
                setReportParamsDrawerOpen((v) => !v);
                setModesDrawerOpen(false);
                setLayersDrawerOpen(false);
                setStructuresOpen(false);
                setSearchOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                reportParamsDrawerOpen
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
              }`}
              title={ui("Browse verified report laboratory parameters")}
            >
              <Zap className="w-3.5 h-3.5 text-cyan-500" />
              <span className="hidden md:inline"><UiText value={"Report Biomarkers"} /></span>
              <span className="font-mono text-[10px] px-1 py-0.2 rounded bg-cyan-500/20 text-cyan-700 dark:text-cyan-300">
                <UiText value={filteredReportParameters.length} />
              </span>
            </button>
          )}

          {/* Guided 3D Report Tour Trigger */}
          {activeExplorationMode === 'report-linked' && activeReport && tourSteps.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (tourActive) {
                  stopVoiceNarration();
                  dispatchTour({ type: 'STOP' });
                } else {
                  const vs = loadVoiceSettings();
                  dispatchTour({
                    type: 'START',
                    totalSteps: tourSteps.length,
                    autoAdvance: vs.autoAdvance,
                    startIndex: 0,
                  });
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tourActive
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
              }`}
              title={ui("Start guided 3D tour of your report findings")}
            >
              <Play className="w-3.5 h-3.5 text-cyan-500" />
              <span className="hidden lg:inline"><UiText value={tourActive ? "Tour Active" : "Start Tour"} /></span>
            </button>
          )}

          {/* Labels Mode Selector */}
          <select
            aria-label={ui("Labels mode")}
            value={cleanView ? 'off' : labelMode}
            onChange={(e) => {
              const val = e.target.value as 'off' | 'selected' | 'report' | 'all';
              setCleanView(false);
              setLabelMode(val);
              setShowLabels(val !== 'off');
            }}
            className="hidden sm:block shrink-0 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 px-2 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none"
          >
            <option value="off">Labels: Off</option>
            <option value="selected">Labels: Selected</option>
            <option value="report">Labels: Report</option>
            <option value="all">Labels: All</option>
          </select>

          {/* Quality Selector (Auto / Standard / High / Ultra) */}
          <select
            aria-label={ui("3D Quality")}
            value={qualityTier}
            onChange={(e) => setQualityTier(e.target.value as 'auto' | 'standard' | 'high' | 'ultra')}
            className="hidden md:block shrink-0 whitespace-nowrap rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 px-2 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none"
          >
            <option value="auto">Quality: Auto</option>
            <option value="standard">Quality: Standard</option>
            <option value="high">Quality: High</option>
            <option value="ultra">Quality: Ultra</option>
          </select>

          {/* Clean View Toggle */}
          <button
            type="button"
            onClick={() => setCleanView((c) => !c)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              cleanView
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
            }`}
            title={ui("Hide floating labels, grid, and secondary overlays")}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span className="hidden lg:inline"><UiText value={"Clean View"} /></span>
          </button>

          {/* Presentation Mode Toggle */}
          <button
            type="button"
            onClick={() => {
              setPresentationMode((p) => {
                const next = !p;
                if (next) setCleanView(true);
                return next;
              });
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              presentationMode
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
            }`}
            title={ui("Fullscreen Presentation Mode (Space: Play/Pause, Arrows: Next/Prev, Esc: Exit)")}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline"><UiText value={presentationMode ? "Exit Presentation" : "Presentation"} /></span>
          </button>

          {/* Organ Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              searchOpen
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
            }`}
            title={ui("Search Anatomical Structures")}
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline"><UiText value={"Search"} /></span>
          </button>

          {/* Secondary view styles stay available without crowding the toolbar. */}
          <details className="anatomy-more pointer-events-auto">
            <summary className="cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"><UiText value={"More Controls"} /></summary>
            <div className="anatomy-more__options">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => cycleMode('prev')}
              title={ui("Previous mode (Shift + Wheel Up)")}
              aria-label={ui("Previous mode")}
              className="p-1 rounded-md text-slate-500 hover:text-cyan-500 dark:text-slate-400 dark:hover:text-cyan-400 cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={ui("Visualization Modes")}
              onClick={() => {
                setModesDrawerOpen((v) => !v);
                setLayersDrawerOpen(false);
                setStructuresOpen(false);
                setAttributionOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                modesDrawerOpen
                  ? 'text-cyan-600 dark:text-cyan-300 font-semibold'
                  : 'text-slate-700 dark:text-slate-200 hover:text-cyan-500'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
              <span className="capitalize"><UiText value={activeMode.replace('-', ' ')} /></span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => cycleMode('next')}
              title={ui("Next mode (Shift + Wheel Down)")}
              aria-label={ui("Next mode")}
              className="p-1 rounded-md text-slate-500 hover:text-cyan-500 dark:text-slate-400 dark:hover:text-cyan-400 cursor-pointer transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          </div></details>
          <button type="button" onClick={() => triggerPreset('reset')} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs cursor-pointer"><UiText value={"Reset View"} /></button>
          {/* Quick Structures Drawer */}
          <button
            type="button"
            onClick={() => {
              setStructuresOpen((v) => !v);
              setModesDrawerOpen(false);
              setLayersDrawerOpen(false);
              setAttributionOpen(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              structuresOpen
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden sm:inline"><UiText value={"Organs"} /></span>
          </button>

          {/* Layers Drawer */}
          <button
            type="button"
            onClick={() => {
              setLayersDrawerOpen((v) => !v);
              setModesDrawerOpen(false);
              setStructuresOpen(false);
              setAttributionOpen(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              layersDrawerOpen
                ? 'border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 text-slate-700 dark:text-slate-200 hover:border-cyan-500/50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline"><UiText value={"Layers"} /></span>
          </button>

          {/* License & Attribution */}
          <button
            type="button"
            onClick={() => {
              setAttributionOpen((v) => !v);
              setModesDrawerOpen(false);
              setLayersDrawerOpen(false);
              setStructuresOpen(false);
            }}
            title={ui("Z-Anatomy & BodyParts3D License Attribution")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden md:inline"><UiText value={"CC BY-SA"} /></span>
          </button>

          {/* Fullscreen Button */}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 p-1.5 text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Dedicated Stage Region Below Toolbar (prevents organ panel from ever overlapping toolbar) */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Educational Disclaimer Banner Modal */}
      {disclaimerOpen && (
        <div className="absolute top-3 left-3 z-30 max-w-md rounded-xl border border-cyan-500/40 bg-white/98 dark:bg-[#0B1222]/98 p-3.5 shadow-lg text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-slate-100">
            <span className="flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400">
              <ShieldAlert className="w-4 h-4" />
              <UiText value={"About General Anatomy"} /></span>
            <button
              type="button"
              aria-label={ui("Close educational notice")}
              onClick={() => setDisclaimerOpen(false)}
              className="text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="mt-2 text-[11px]"><UiText value={ANATOMICAL_DISCLAIMER} /></p>
        </div>
      )}


      {/* Mode Switch Gesture Toast */}
      {modeToast && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-lg border border-cyan-500/60 bg-white/95 dark:bg-[#0B1222]/95 px-3.5 py-1.5 text-xs text-cyan-700 dark:text-cyan-300 font-semibold shadow-lg backdrop-blur-xs">
          <Sparkles className="w-3.5 h-3.5 text-cyan-500 animate-pulse" />
          <span><UiText value={modeToast} /></span>
        </div>
      )}


      {/* Organ Search Overlay */}
      {searchOpen && (
        <div className="absolute top-14 left-3 right-3 sm:right-auto sm:w-80 z-30 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-[#0B1222]/98 p-3 shadow-xl">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui("Search organ, muscle, bone, or vessel...")}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070C18] pl-8 pr-7 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2 max-h-56 overflow-y-auto space-y-1 pr-1">
            {searchResults.length === 0 && searchQuery ? (
              <p className="py-4 text-center text-xs text-slate-400"><UiText value={"No matching anatomical structure found."} /></p>
            ) : searchResults.length === 0 ? (
              <div className="py-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300"><UiText value={"Quick suggestions:"} /></span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {['Heart', 'Liver', 'Kidneys', 'Lungs', 'Brain', 'Stomach', 'Pancreas', 'Skeleton'].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setSearchQuery(q)}
                      className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10 cursor-pointer"
                    >
                      <UiText value={q} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              searchResults.map((org) => (
                <button
                  key={org.meshUuid}
                  type="button"
                  onClick={() => {
                    handleOrganSelect(org);
                    setSearchOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-lg border border-transparent hover:border-cyan-500/40 hover:bg-cyan-500/10 px-2.5 py-1.5 text-left text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate"><UiText value={org.displayName} /></div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 capitalize">
                      <UiText value={org.layerId} /> · <UiText value={SYSTEM_META_MAP[org.system]?.label || org.system} />
                    </div>
                  </div>
                  <Crosshair className="w-3.5 h-3.5 text-cyan-500 shrink-0 opacity-75" />
                </button>
              ))
            )}
          </div>
        </div>
      )}


      {/* 9 Visualization Modes Drawer */}
      {modesDrawerOpen && (
        <div className="absolute top-14 right-3 z-30 w-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-[#0B1222]/98 p-3 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 font-semibold text-xs text-slate-900 dark:text-slate-100">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Anatomical Visualization Modes"} /></span>
            <button
              type="button"
              onClick={() => setModesDrawerOpen(false)}
              className="text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-2.5 space-y-1.5 max-h-80 overflow-y-auto pr-1">
            {ANATOMY_MODES_CONFIG.map((mode) => {
              const isSelected = activeMode === mode.id;
              const isAvailable = isModeAvailable(mode.id, availableLayerIds);
              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => {
                    if (isAvailable) handleSelectMode(mode.id);
                  }}
                  className={`w-full text-left rounded-lg border p-2.5 transition-colors ${
                    !isAvailable
                      ? 'opacity-40 cursor-not-allowed border-slate-200/50 dark:border-slate-800/40 bg-slate-100/40 dark:bg-[#070C18]/30 text-slate-400'
                      : isSelected
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-900 dark:text-cyan-200 cursor-pointer'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070C18]/60 text-slate-700 dark:text-slate-300 hover:border-cyan-500/40 cursor-pointer'
                  }`}
                  title={
                    !isAvailable
                      ? 'This view is not included in the available anatomy model.'
                      : mode.description
                  }
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                    <span><UiText value={mode.label} /></span>
                    {isSelected ? (
                      <span className="text-[10px] font-mono text-cyan-500"><UiText value={"ACTIVE"} /></span>
                    ) : !isAvailable ? (
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[9px] font-mono text-slate-500 dark:text-slate-400">
                        <UiText value={"Asset unavailable"} /></span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    <UiText value={mode.description} />
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}


      {/* Report Biomarkers Drawer (My Report Mode) */}
      {reportParamsDrawerOpen && activeReport && (
        <div className="absolute top-14 right-3 z-30 w-84 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-[#0B1222]/98 p-3.5 shadow-xl">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <Activity className="w-3.5 h-3.5 text-cyan-500" />
                <span><UiText value={"Report Biomarkers ("} /><UiText value={activeReport.parameters.length} />)</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                <UiText value={"Click any biomarker to focus its real 3D anatomical structure"} /></p>
            </div>
            <button
              type="button"
              onClick={() => setReportParamsDrawerOpen(false)}
              className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#070C18] border border-slate-200 dark:border-slate-800 text-[10px]">
            {(
              [
                { id: 'all', label: 'All Results' },
                { id: 'outside-range', label: 'Outside Range' },
                { id: 'within-range', label: 'Within Range' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReportResultFilter(f.id)}
                className={`flex-1 py-1 px-2 rounded font-medium transition-colors cursor-pointer ${
                  reportResultFilter === f.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <UiText value={f.label} />
              </button>
            ))}
          </div>

          <div className="mt-2.5 max-h-80 overflow-y-auto space-y-1.5 pr-1">
            {filteredReportParameters.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                <UiText value={"No parameters match this filter."} />
              </div>
            ) : filteredReportParameters.map((param) => {
              const indicator = getParameterVisualIndicator(param);
              const mapping = findAnatomicalMappingForParameter(param);
              const isSelected = selectedLinkedParam?.id === param.id;

              return (
                <button
                  key={param.id}
                  type="button"
                  onClick={() => {
                    handleSelectParameter(param);
                    setReportParamsDrawerOpen(false);
                  }}
                  className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-cyan-500/60 bg-cyan-500/12 text-cyan-900 dark:text-cyan-200'
                      : 'border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#070C18]/70 hover:border-cyan-500/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 truncate">
                        <UiText value={param.name} />
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        <UiText value={"Target:"} /><UiText value={mapping?.primaryOrganName || param.organTarget} />
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 font-medium text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${indicator.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${indicator.dotClass}`} />
                      <UiText value={indicator.label} />
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-xs font-mono pt-1.5 border-t border-slate-200/50 dark:border-slate-800/50">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      <UiText value={param.displayValue} /> <UiText value={param.unit} />
                    </span>
                    <span className="text-[10px] text-slate-400">
                      <UiText value={"Ref:"} /><UiText value={param.referenceRange} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Guided 3D Report Tour Floating Control Bar */}
      {tourActive && tourSteps[tourIndex] && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-md rounded-xl border border-cyan-500/40 bg-white/95 dark:bg-[#0B1222]/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Sparkles className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                <span className="truncate"><UiText value={tourSteps[tourIndex].mapping.primaryOrganName} /></span>
                <span className="font-mono text-[10px] text-cyan-600 dark:text-cyan-400 shrink-0">
                  ({tourIndex + 1}/{tourSteps.length})
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                <UiText value={tourSteps[tourIndex].param.name} />: <strong className="font-mono text-slate-800 dark:text-slate-200">{tourSteps[tourIndex].param.displayValue} {tourSteps[tourIndex].param.unit}</strong> ({tourSteps[tourIndex].param.referenceRange})
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title={ui("Previous")}
                onClick={() => {
                  stopVoiceNarration();
                  dispatchTour({ type: 'PREV' });
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={tourPaused ? ui("Resume Tour") : ui("Pause Tour")}
                onClick={() => dispatchTour({ type: tourPaused ? 'RESUME' : 'PAUSE' })}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
              >
                {tourPaused ? <Play className="w-3.5 h-3.5 text-cyan-500" /> : <Pause className="w-3.5 h-3.5 text-cyan-500" />}
              </button>
              <button
                type="button"
                title={ui("Next")}
                onClick={() => {
                  stopVoiceNarration();
                  dispatchTour({ type: 'NEXT' });
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={ui("Replay")}
                onClick={() => {
                  stopVoiceNarration();
                  dispatchTour({ type: 'REPLAY' });
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-cyan-500/50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title={tourAudioEnabled ? ui("Mute Tour Voice") : ui("Enable Tour Voice")}
                onClick={() => {
                  const next = !tourAudioEnabled;
                  setTourAudioEnabled(next);
                  if (next) {
                    dispatchTour({ type: 'REPLAY' });
                  } else {
                    stopVoiceNarration();
                  }
                }}
                className={`px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                  tourAudioEnabled
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <UiText value={tourAudioEnabled ? "Voice On" : "Voice Off"} />
              </button>
              <button
                type="button"
                title={ui("Exit Tour")}
                onClick={() => {
                  stopVoiceNarration();
                  dispatchTour({ type: 'STOP' });
                }}
                className="px-2 py-1 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-[10px] font-semibold cursor-pointer"
              >
                <UiText value={"Exit"} />
              </button>
            </div>
          </div>
          {tourSnap.state === 'error' && (
            <div className="mt-2 pt-2 border-t border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-700 dark:text-amber-300">
              <span className="truncate"><UiText value={tourSnap.errorMessage || 'Voice playback failed.'} /></span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => dispatchTour({ type: 'REPLAY' })}
                  className="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 font-semibold cursor-pointer"
                >
                  <UiText value={"Retry Voice"} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTourAudioEnabled(false);
                    dispatchTour({ type: 'NEXT' });
                  }}
                  className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                >
                  <UiText value={"Continue Without Voice"} />
                </button>
                <button
                  type="button"
                  onClick={() => dispatchTour({ type: 'NEXT' })}
                  className="px-2 py-0.5 rounded border border-cyan-500/40 text-cyan-600 dark:text-cyan-300 font-semibold cursor-pointer"
                >
                  <UiText value={"Next Organ"} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Missing Structure Notice Card (Honest representation when 3D mesh is absent in model) */}
      {missingStructureNotice && !activeOrgan && (
        <div className="absolute top-14 left-3 z-20 w-84 sm:w-96 max-w-[calc(100%-24px)] rounded-xl border border-amber-500/50 bg-white/98 dark:bg-[#0B1222]/98 p-4 shadow-xl">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                <AlertCircle className="w-3.5 h-3.5" />
                <span><UiText value={"3D Structure Unavailable in Model Asset"} /></span>
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                <UiText value={missingStructureNotice.title} />
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  <UiText value={"System:"} /><UiText value={' '} />
                  <strong className="font-medium text-cyan-600 dark:text-cyan-400">
                    <UiText value={SYSTEM_META_MAP[missingStructureNotice.parameter.system]?.label || missingStructureNotice.parameter.system} />
                  </strong>
                </span>
                <span>·</span>
                <span>
                  <UiText value={"Biomarker:"} /><UiText value={' '} />
                  <strong className="font-medium text-slate-700 dark:text-slate-300">
                    <UiText value={missingStructureNotice.parameter.name} />
                  </strong>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMissingStructureNotice(null)}
              className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              title={ui("Close notification")}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className={`mt-3 space-y-2.5 overflow-y-auto pr-1 text-xs text-slate-700 dark:text-slate-300 ${organSheetExpanded ? 'max-h-[58dvh] md:max-h-72' : 'max-h-36 md:max-h-72'}`}>
            {/* Verified Lab Result with Status Badge */}
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#070C18] border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs">
                  <UiText value={missingStructureNotice.parameter.name} />
                </span>
                {(() => {
                  const ind = getParameterVisualIndicator(missingStructureNotice.parameter);
                  return (
                    <span className={`inline-flex items-center gap-1 font-medium text-[10px] px-2 py-0.5 rounded-full border ${ind.badgeClass}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${ind.dotClass}`} />
                      <UiText value={ind.label} />
                    </span>
                  );
                })()}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  <UiText value={missingStructureNotice.parameter.displayValue} /> <UiText value={missingStructureNotice.parameter.unit} />
                </span>
                <span className="text-slate-400 text-[11px]">
                  <UiText value={"Ref:"} /><UiText value={missingStructureNotice.parameter.referenceRange} />
                </span>
              </div>
            </div>

            {/* Missing Structure Asset Notice */}
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300 text-[11px] leading-relaxed">
              <p className="font-medium flex items-center gap-1">
                <Info className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                <UiText value={"Asset Notice:"} /></p>
              <p className="mt-1"><UiText value={missingStructureNotice.message} /></p>
            </div>

            {/* Physiological Connection Explanation */}
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={"Physiological Connection:"} /></span>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                <MedicalText value={missingStructureNotice.mapping?.educationalAssociation ||
                  missingStructureNotice.parameter.clinicalNote ||
                  'This biomarker provides educational information regarding systemic physiology in this organ system.'} />
              </p>
            </div>
          </div>

          {/* Educational Disclaimer */}
          <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
            <span><UiText value={NON_DISEASE_DISCLAIMER} /></span>
          </div>
        </div>
      )}


      {/* Hover Tooltip HUD */}
      {hoveredOrgan && !activeOrgan && (
        <div className="pointer-events-none absolute top-16 left-3 z-10 max-w-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/95 px-3 py-1.5 text-xs shadow-xs">
          <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
            <UiText value={hoveredOrgan.displayName} />
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">
            <UiText value={hoveredOrgan.layerLabel} /> <UiText value={"· Click to inspect biological function & biomarkers"} /></div>
        </div>
      )}


      {/* Organ Inspection Card (Desktop floating HUD / Mobile Bottom Sheet) */}
      {activeOrgan && (
        <div className="fixed md:absolute inset-x-0 md:inset-x-auto bottom-[74px] md:bottom-auto md:top-14 md:left-3 z-40 md:z-20 w-full md:w-72 lg:w-80 xl:w-96 max-w-full md:max-w-[calc(50%-18px)] max-h-[42dvh] md:max-h-[250px] lg:max-h-[280px] overflow-y-auto rounded-t-2xl md:rounded-xl border-t md:border border-cyan-500/50 bg-white/98 dark:bg-[#0B1222]/98 p-3.5 sm:p-4 shadow-2xl md:shadow-xl">
          <button
            type="button"
            onClick={() => setOrganSheetExpanded((v) => !v)}
            aria-label={organSheetExpanded ? ui('Collapse organ details') : ui('Expand organ details')}
            className="mx-auto mb-2 flex w-full items-center justify-center py-1 md:hidden cursor-pointer"
          >
            <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
          </button>
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wide">
                <Crosshair className="w-3.5 h-3.5" />
                <span><UiText value={"Selected Anatomical Structure"} /></span>
              </div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                <UiText value={activeOrganRegistryEntry?.normalizedName || activeOrgan.displayName} />
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  <UiText value={"Layer:"} /><strong className="font-medium capitalize text-slate-700 dark:text-slate-300"><UiText value={manifest?.layers.find(layer => layer.id === activeOrgan.layerId)?.label || 'Anatomical Layer'} /></strong>
                </span>
                <span>·</span>
                <span>
                  <UiText value={"System:"} /><UiText value={' '} />
                  <strong className="font-medium text-cyan-600 dark:text-cyan-400">
                    <UiText value={SYSTEM_META_MAP[activeOrgan.system]?.label || activeOrgan.system} />
                  </strong>
                </span>

              </div>
            </div>

            <button
              type="button"
              onClick={() => handleOrganSelect(null)}
              className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              title={ui("Close inspection")}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className={`mt-3 space-y-2.5 overflow-y-auto pr-1 text-xs text-slate-700 dark:text-slate-300 ${organSheetExpanded ? 'max-h-[58dvh] md:max-h-72' : 'max-h-36 md:max-h-72'}`}>
            {/* Voice Explanation & Multilingual Narration Panel */}
            <VoiceExplanationPanel
              organName={activeOrganRegistryEntry?.normalizedName || activeOrgan.displayName}
              systemId={activeOrgan.system}
              activeReport={activeReport}
              linkedParameter={selectedLinkedParam}
              relatedParameters={organLinkedReportParameters.map((item) => item.parameter)}
              hasPrev={tourSteps.length > 1}
              hasNext={tourSteps.length > 1}
              onPrevExplanation={() => {
                stopVoiceNarration();
                dispatchTour({ type: 'PREV' });
              }}
              onNextExplanation={() => {
                stopVoiceNarration();
                dispatchTour({ type: 'NEXT' });
              }}
              externalPlayNonce={tourPlayNonce}
              tourSessionId={tourSnap.sessionId}
              tourPlaybackId={tourSnap.playbackId}
              tourPaused={tourPaused}
              onNarrationReady={(sId, pId) => {
                if (sId && pId) dispatchTour({ type: 'NARRATION_READY', sessionId: sId, playbackId: pId });
              }}
              onNarrationComplete={(sId, pId) => {
                if (sId && pId) {
                  dispatchTour({ type: 'NARRATION_COMPLETED', sessionId: sId, playbackId: pId });
                }
              }}
              onNarrationError={(sId, pId, msg) => {
                if (sId && pId) {
                  dispatchTour({ type: 'ERROR', sessionId: sId, playbackId: pId, message: msg });
                }
              }}
              onContinueWithoutVoice={() => {
                setTourAudioEnabled(false);
                stopVoiceNarration();
                if (tourActive) dispatchTour({ type: 'NEXT' });
              }}
            />

            {/* Biological Function */}
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={"Biological Function:"} /></span>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                <MedicalText value={activeOrganRegistryEntry?.biologicalFunction ||
                  'Specialized anatomical tissue executing vital physiological processes and structural integrity within its corresponding body system.'} />
              </p>
            </div>

            {/* Educational Role */}
            <div>
              <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1 text-[11px]">
                <Info className="w-3.5 h-3.5 text-cyan-500" />
                <UiText value={"Role in Human Body:"} /></span>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                <UiText value={activeOrganRegistryEntry?.educationalRole ||
                  'Maintains coordinated physiological homeostasis through spatial orientation and anatomical continuity with adjacent structures.'} />
              </p>
            </div>

            {/* Clinical & Laboratory Biomarkers */}
            <div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1 text-[11px]">
                  <Activity className="w-3.5 h-3.5 text-cyan-500" />
                  <UiText value={activeReport ? 'My Report Biomarkers' : 'Associated Laboratory Biomarkers'} />
                </span>
                {activeReport && (
                  <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono">
                    <UiText value={organLinkedReportParameters.length} /> <UiText value={"mapped"} /></span>
                )}
              </div>

              {organLinkedReportParameters.length > 0 ? (
                <div className="mt-1.5 space-y-2">
                  {organLinkedReportParameters.map(({ parameter: p, indicator, educationalCorrelation }) => (
                    <div
                      key={p.id}
                      className="p-2 rounded-lg bg-slate-50 dark:bg-[#070C18] border border-slate-200 dark:border-slate-800 text-[11px]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900 dark:text-slate-100 truncate block">
                            <UiText value={p.name} />
                          </span>
                          {p.category && (
                            <span className="text-[9px] text-slate-400 truncate block">
                              <UiText value={p.category} />
                            </span>
                          )}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-medium text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${indicator.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${indicator.dotClass}`} />
                          <UiText value={indicator.label} />
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between text-xs font-mono">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          <UiText value={p.displayValue} /> <UiText value={p.unit} />
                        </span>
                        <span className="text-slate-400 text-[10px]">
                          <UiText value={"Ref:"} /><UiText value={p.referenceRange} />
                        </span>
                      </div>

                      <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                        <UiText value={educationalCorrelation} />
                      </p>
                    </div>
                  ))}
                </div>
              ) : activeOrganRegistryEntry?.associatedLabParameters ? (
                <div className="mt-1.5">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                    <UiText value={"No active parameters in current report map to this structure. Recognized reference biomarkers:"} /></p>
                  <div className="flex flex-wrap gap-1">
                    {activeOrganRegistryEntry.associatedLabParameters.map((param) => (
                      <span
                        key={param}
                        className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-[10px] font-mono border border-cyan-500/20"
                      >
                        <UiText value={param} />
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400"><UiText value={"No active parameters linked to this specific structure."} /></p>
              )}
            </div>
          </div>

          {/* Action Buttons for Selected Organ */}
          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleIsolateOrgan}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                  isolatedOrganUuid === activeOrgan.meshUuid
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 hover:border-cyan-500/50'
                }`}
              >
                <UiText value={isolatedOrganUuid === activeOrgan.meshUuid ? 'Unisolate' : 'Isolate Organ'} />
              </button>

              <button
                type="button"
                onClick={handleHideSelectedStructure}
                className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:border-rose-500/50 hover:text-rose-500 cursor-pointer transition-colors"
              >
                <UiText value={"Hide Structure"} /></button>
            </div>

            <button
              type="button"
              onClick={() => handleOrganSelect(activeOrgan)}
              className="text-[11px] text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              <UiText value={"Re-center Focus"} /></button>
          </div>

          {/* General General Anatomy Notice */}
          <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
            <ShieldAlert className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
            <span><UiText value={NON_DISEASE_DISCLAIMER} /></span>
          </div>
        </div>
      )}


      {/* Real Model Loading Progress Indicator */}
      {anyVisibleLoading && (
        <div className="pointer-events-none absolute top-14 right-3 z-20">
          <div className="w-60 rounded-lg border border-cyan-500/35 bg-white/95 dark:bg-[#0B1222]/95 px-3 py-2 text-xs text-cyan-700 dark:text-cyan-300 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 truncate text-[11px] font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span className="truncate"><UiText value={loadingProgressStats.label} /></span>
              </span>
              <span className="font-mono tabular-nums text-[11px] font-semibold">
                <UiText value={loadingProgressStats.percent} />%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-cyan-500 transition-all duration-200"
                style={{ width: `${loadingProgressStats.percent}%` }}
              />
            </div>
          </div>
        </div>
      )}


      {/* 15 Anatomical Structures Quick-Focus Drawer */}
      {structuresOpen && manifest && (
        <div className="absolute top-14 right-3 z-30 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-[#0B1222]/98 p-3.5 shadow-lg">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Compass className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Focus Anatomical Structure"} /></div>
            <button
              type="button"
              onClick={() => setStructuresOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
            {QUICK_ANATOMY_TARGETS.map((target) => {
              const isLayerOn = Boolean(layerVisibility[target.layerId]);
              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => handleQuickStructureSelect(target)}
                  className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-left text-[11px] font-medium transition-colors cursor-pointer ${
                    isLayerOn
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#070C18] text-slate-900 dark:text-slate-100 hover:border-cyan-500/50'
                      : 'border-slate-200/70 dark:border-slate-800/60 bg-slate-50/40 dark:bg-[#070C18]/50 text-slate-500 dark:text-slate-400 hover:border-cyan-500/40'
                  }`}
                >
                  <span className="truncate"><UiText value={target.label} /></span>
                  <Crosshair className="w-3 h-3 shrink-0 text-cyan-500 opacity-75" />
                </button>
              );
            })}
          </div>
        </div>
      )}


      {/* Layers Drawer */}
      {layersDrawerOpen && manifest && (
        <div className="absolute top-14 right-3 z-30 w-64 sm:w-72 max-w-[calc(100%-24px)] md:max-w-[calc(50%-18px)] max-h-[38dvh] md:max-h-[250px] lg:max-h-[280px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-[#0B1222]/98 p-3.5 shadow-lg">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Sliders className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Anatomical Layers ("} /><UiText value={manifest.layers.length} />)
            </div>
            <button
              type="button"
              onClick={() => setLayersDrawerOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-2.5 space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {manifest.layers.map((layer) => {
              const vis = Boolean(layerVisibility[layer.id]);
              const opac = layerOpacities[layer.id] ?? 1;
              const isLoaded = Boolean(loadedLayers[layer.id]);
              const err = layerErrors[layer.id];

              return (
                <div
                  key={layer.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#070C18] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setLayerVisibility((prev) => ({ ...prev, [layer.id]: !prev[layer.id] }))
                      }
                      className="flex items-center gap-2 text-left text-xs font-medium text-slate-900 dark:text-slate-100 cursor-pointer min-w-0"
                    >
                      {vis ? (
                        <Eye className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate"><UiText value={layer.label} /></span>
                    </button>

                    <span className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                      <UiText value={vis && !isLoaded && !err ? 'Loading...' : (isLoaded ? 'Ready' : 'Hidden')} />
                    </span>
                  </div>

                  {err && <div className="mt-1 text-[10px] text-rose-500"><UiText value={'Unable to load this anatomical layer. Please try again.'} /></div>}

                  {vis && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        <UiText value={"Opacity"} /></span>
                      <input
                        type="range"
                        min={0.05}
                        max={1}
                        step={0.05}
                        value={opac}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setLayerOpacities((prev) => ({ ...prev, [layer.id]: val }));
                          if (layer.id === 'body') setSkinOpacity(val);
                        }}
                        aria-label={`${layer.label} opacity`}
                        className="flex-1 accent-cyan-500 cursor-pointer"
                      />
                      <span className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400 w-7 text-right">
                        <UiText value={Math.round(opac * 100)} />%
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}


      {/* License & Attribution Drawer */}
      {attributionOpen && (
        <div className="absolute top-14 right-3 z-30 w-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-[#0B1222]/98 p-3.5 shadow-lg text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              <UiText value={"Anatomical Mesh Licensing"} /></span>
            <button
              type="button"
              onClick={() => setAttributionOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-2.5 space-y-2 text-[11px] text-slate-600 dark:text-slate-300">
            {Z_ANATOMY_ATTRIBUTIONS.map((attr) => (
              <div
                key={attr.title}
                className="rounded-lg bg-slate-50 dark:bg-[#070C18] p-2 border border-slate-200/80 dark:border-slate-800/70"
              >
                <div className="font-semibold text-slate-900 dark:text-slate-100"><UiText value={attr.title} /></div>
                <div className="text-slate-500 dark:text-slate-400"><UiText value={attr.authors} /></div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="font-mono text-[10px] text-cyan-600 dark:text-cyan-400">
                    <UiText value={attr.license} />
                  </span>
                  <a
                    href={attr.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-cyan-600 dark:text-cyan-400 hover:underline"
                  >
                    <UiText value={"Official Source"} /></a>
                </div>
              </div>
            ))}
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              <UiText value={"References:"} /><UiText value={Z_ANATOMY_REFERENCE_CREDITS.join(' · ')} />
            </p>
          </div>
        </div>
      )}


      {/* Hidden Structures Restorer Indicator */}
      {hiddenMeshUuids.size > 0 && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
          <span><UiText value={hiddenMeshUuids.size} /> <UiText value={"anatomical structure(s) hidden"} /></span>
          <button
            type="button"
            onClick={handleUnhideAll}
            className="font-semibold underline hover:text-amber-900 dark:hover:text-amber-100 cursor-pointer ml-1"
          >
            <UiText value={"Show All"} /></button>
        </div>
      )}


      {/* Isolated Mode Indicator */}
      {isolatedOrganUuid && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs text-cyan-700 dark:text-cyan-300 font-medium">
          <span><UiText value={"Organ Isolation Active"} /></span>
          <button
            type="button"
            onClick={handleRestoreCompleteBody}
            className="font-semibold underline hover:text-cyan-900 dark:hover:text-cyan-100 cursor-pointer ml-1"
          >
            <UiText value={"Restore Body"} /></button>
        </div>
      )}


      {/* 3D WebGL Canvas */}
      {contextLost ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
          <AlertCircle className="w-8 h-8 text-amber-400 mb-3" />
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            <UiText value={"The anatomy view was paused"} /></h4>
          <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-slate-400">
            <UiText value={"Reload the anatomy view to continue exploring."} /></p>
          <button
            type="button"
            onClick={() => setContextLost(false)}
            className="mt-4 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 cursor-pointer"
          >
            <UiText value={"Reload Anatomy"} /></button>
        </div>
      ) : (
        <Canvas
          style={{ flex: 1, minHeight: 0, height: 'auto', touchAction: 'none' }}
          frameloop={isSoftwareGl && !autoRotate ? 'demand' : 'always'}
          shadows={effectiveQuality !== 'standard' && shadowQuality !== 'off' && !isSoftwareGl}
          dpr={
            isSoftwareGl || effectiveQuality === 'standard'
              ? 1
              : effectiveQuality === 'high'
                ? [1, 1.5]
                : [1, 2]
          }
          camera={{ position: [0, 0.96, 3.15], fov: 38, near: 0.02, far: 60 }}
          gl={{
            antialias: effectiveQuality !== 'standard' && !isSoftwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: effectiveQuality === 'ultra' ? 1.06 : 1.04,
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            const canvas = gl.domElement;
            canvas.addEventListener('webglcontextlost', (e) => {
              if (!canvas.isConnected) return;
              e.preventDefault();
              setContextLost(true);
            });
            canvas.addEventListener('webglcontextrestored', () => {
              setContextLost(false);
            });
          }}
        >
          <color attach="background" args={[stageBg]} />
          <fog attach="fog" args={[stageBg, 5.5, 14]} />

          <hemisphereLight args={['#e0f2fe', isDark ? '#0b1120' : '#cbd5e1', 0.72]} />
          <directionalLight
            position={[2.8, 4.2, 3.2]}
            intensity={1.38}
            color="#fff7ed"
            castShadow={effectiveQuality !== 'standard' && shadowQuality !== 'off' && !isSoftwareGl}
            shadow-mapSize={
              effectiveQuality === 'ultra'
                ? [2048, 2048]
                : effectiveQuality === 'high'
                  ? [1024, 1024]
                  : [512, 512]
            }
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-3.2, 2.2, -2.5]} intensity={0.68} color="#38bdf8" />
          <directionalLight position={[0, -2.4, -2.8]} intensity={0.34} color="#e2e8f0" />

          {/* Procedural Studio Environment */}
          <Environment resolution={effectiveQuality === 'ultra' ? 256 : 128} frames={1} environmentIntensity={effectiveQuality === 'ultra' ? 0.56 : 0.45}>
            <Lightformer form="rect" intensity={1.8} position={[0, 4, 2]} scale={[6, 4, 1]} color="#f8fafc" />
            <Lightformer form="rect" intensity={1.1} position={[-4, 2, -2]} scale={[4, 4, 1]} color="#bae6fd" />
            <Lightformer form="rect" intensity={0.9} position={[4, 1, -2]} scale={[4, 4, 1]} color="#e0f2fe" />
          </Environment>

          <DiagnosticStage
            activeReport={activeReport}
            selectedSystem={selectedSystem}
            onSelectSystem={(sys) => onSelectSystem(sys)}
            showGrid={showGrid && !cleanView}
            showSystemMarkers={showSystemMarkers && !cleanView}
            isDark={isDark}
          />

          {hasActiveAtlas &&
            manifest!.layers.map((layer) => (
              <ZAnatomyLayerMesh
                key={layer.id}
                layerMeta={layer}
                visible={Boolean(layerVisibility[layer.id])}
                layerOpacity={layerOpacities[layer.id] ?? 1}
                globalOpacity={globalOpacity}
                renderStyle={renderStyle}
                selectedOrganUuid={activeOrgan?.meshUuid || null}
                selectedSystem={selectedSystem}
                isolatedOrganUuid={isolatedOrganUuid}
                hiddenMeshUuids={hiddenMeshUuids}
                explodedFactor={explodedFactor}
                normalizeTransform={zAnatomyTransform}
                onLayerProgress={handleLayerProgress}
                onLayerLoaded={handleLayerLoaded}
                onLayerError={handleLayerError}
                onOrganHover={setHoveredOrgan}
                onOrganClick={handleOrganSelect}
              />
            ))}

          {!cleanView && (
            <AnatomicalLabels
              onSelectTarget={handleQuickStructureSelect}
              isDark={isDark}
              labelMode={labelMode}
              selectedOrganName={activeOrganRegistryEntry?.normalizedName || activeOrgan?.displayName || null}
              reportSystems={new Set(activeReport?.parameters.map((p) => p.system) || [])}
            />
          )}

          {!isSoftwareGl && (
            <ContactShadows
              position={[0, 0.004, 0]}
              opacity={isDark ? 0.45 : 0.25}
              scale={3.6}
              blur={2.2}
              far={2.2}
            />
          )}

          <CameraRig
            selectedSystem={selectedSystem}
            selectedOrgan={activeOrgan}
            preset={preset}
            presetNonce={presetNonce}
            zoomRequest={zoomRequest}
            autoRotate={autoRotate}
            isSoftwareGl={isSoftwareGl}
          />
        </Canvas>
      )}

      {/* Unified Ergonomic Bottom Control Dock */}
      <div className="anatomy-dock relative z-20 flex flex-col items-center mx-auto my-2 max-w-[96%] shrink-0">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1222]/94 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-cyan-500 transition-colors cursor-pointer shadow-xs"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-cyan-500" />
              <UiText value={"Show Anatomical Controls"} /></>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              <UiText value={"Hide Controls"} /></>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex items-center md:flex-wrap md:justify-center gap-2 overflow-x-auto no-scrollbar max-w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white/96 dark:bg-[#0B1222]/96 px-3 sm:px-3.5 py-2 shadow-lg backdrop-blur-none">
            {/* Camera View Presets */}
            <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'anterior', label: 'Front' },
                  { id: 'posterior', label: 'Back' },
                  { id: 'lateral', label: 'Side' },
                  { id: 'superior', label: 'Top' },
                ] as const
              ).map((view) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => triggerPreset(view.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    preset === view.id
                      ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <UiText value={view.label} />
                </button>
              ))}

              <button
                type="button"
                onClick={() => triggerZoom(0.76)}
                title={ui("Zoom In")}
                aria-label={ui("Zoom In")}
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => triggerZoom(1.3)}
                title={ui("Zoom Out")}
                aria-label={ui("Zoom Out")}
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => triggerPreset('reset')}
                title={ui("Reset Camera & Selection")}
                aria-label={ui("Reset Camera")}
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                title={ui("Toggle Auto-Rotate")}
                aria-label={ui("Toggle Auto-Rotate")}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  autoRotate
                    ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${autoRotate ? 'animate-spin' : ''}`} />
                <UiText value={"Spin"} /></button>
            </div>

            {/* Skin Transparency Slider */}
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <UiText value={"Skin Opacity"} /></span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={skinOpacity}
                onChange={(e) => handleSkinOpacityChange(parseFloat(e.target.value))}
                aria-label={ui("Adjust skin transparency")}
                className="w-16 accent-cyan-500 cursor-pointer"
              />
              <span className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400 w-6">
                <UiText value={Math.round(skinOpacity * 100)} />%
              </span>
            </div>

            {/* Exploded View Slider & Reset */}
            <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <UiText value={"Explode"} /></span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={explodedFactor}
                onChange={(e) => setExplodedFactor(parseFloat(e.target.value))}
                aria-label={ui("Anatomical exploded view")}
                className="w-16 accent-cyan-500 cursor-pointer"
              />
              {explodedFactor > 0 && (
                <button
                  type="button"
                  onClick={() => setExplodedFactor(0)}
                  title={ui("Reset Exploded View")}
                  className="p-1 rounded text-cyan-500 hover:text-cyan-600 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Rendering Styles (Natural, Ghost, X-Ray, Wireframe) */}
            <div className="flex items-center gap-1 pr-2 border-r border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'standard', label: 'Natural' },
                  { id: 'ghost-skeleton', label: 'Ghost' },
                  { id: 'xray', label: 'X-Ray' },
                  { id: 'wireframe', label: 'Wire' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setRenderStyle(mode.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    renderStyle === mode.id
                      ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <UiText value={mode.label} />
                </button>
              ))}
            </div>

            {/* 3D Anatomical Landmark Labels Toggle */}
            <button
              type="button"
              onClick={() => setShowLabels((l) => !l)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showLabels
                  ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <UiText value={"Labels"} /></button>

            {/* Grid Toggle */}
            <button
              type="button"
              onClick={() => setShowGrid((g) => !g)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showGrid
                  ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <UiText value={"Grid"} /></button>

            {/* Restore Complete Body Action */}
            <button
              type="button"
              onClick={handleRestoreCompleteBody}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <UiText value={"Restore Body"} /></button>

            {/* Gesture Interaction Hints */}
            <div className="hidden lg:flex items-center gap-1.5 pl-2 text-[10px] text-slate-500 dark:text-slate-400 border-l border-slate-200 dark:border-slate-800">
              <span className="flex items-center gap-1 text-cyan-600 dark:text-cyan-400 font-medium">
                <MousePointer className="w-3 h-3" />
                <span><UiText value={"Drag: Rotate"} /></span>
              </span>
              <span>·</span>
              <span><UiText value={"Wheel: Scale"} /></span>
              <span>·</span>
              <span><UiText value={"Shift+Wheel: Cycle Mode"} /></span>
              <span>·</span>
              <span><UiText value={"Click: Focus"} /></span>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
