import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { ZAnatomyManifest } from '../../data/zAnatomyAttribution';

// Same GLTFLoader + MeshoptDecoder configuration as AnatomyViewer.tsx.
export function createPreviewGltfLoader() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

function assembleAtlas(scenes: THREE.Group[]) {
  const batches = new Map<string, { material: THREE.MeshStandardMaterial; geometries: THREE.BufferGeometry[] }>();
  scenes.forEach((scene, layer) => {
    scene.updateMatrixWorld(true);
    scene.traverse(object => {
      const mesh = object as THREE.Mesh<THREE.BufferGeometry>;
      if (!mesh.isMesh) return;
      const originals = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      originals.forEach((original, materialIndex) => {
        if (!(original instanceof THREE.MeshStandardMaterial) || original.opacity === 0 || /__DEFAULT/i.test(original.name)) return;
        const source = mesh.geometry;
        const position = source.getAttribute('position');
        if (!position) return;
        const geometry = new THREE.BufferGeometry();
        // Decode quantized attributes before baking transforms; preserve normals.
        for (const name of ['position', 'normal']) {
          const attribute = source.getAttribute(name);
          if (!attribute) continue;
          const values = new Float32Array(attribute.count * 3);
          for (let i = 0; i < attribute.count; i++) values.set([attribute.getX(i), attribute.getY(i), attribute.getZ(i)], i * 3);
          geometry.setAttribute(name, new THREE.BufferAttribute(values, 3));
        }
        const indices = source.index ? Array.from(source.index.array) : Array.from({ length: position.count }, (_, i) => i);
        const group = originals.length > 1 ? source.groups.find(item => item.materialIndex === materialIndex) : null;
        geometry.setIndex(group ? indices.slice(group.start, group.start + group.count) : indices);
        if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
        geometry.applyMatrix4(mesh.matrixWorld);
        const key = `${layer}:${original.uuid}`;
        let batch = batches.get(key);
        if (!batch) {
          const material = original.clone();
          material.metalness = 0;
          material.roughness = Math.max(0.45, material.roughness);
          if (layer === 0) {
            material.opacity = 0.16 * original.opacity;
            material.transparent = true;
            material.depthWrite = false;
            material.side = THREE.FrontSide;
          } else material.depthWrite = material.opacity >= 0.9;
          batch = { material, geometries: [] };
          batches.set(key, batch);
        }
        batch.geometries.push(geometry);
      });
    });
  });
  const root = new THREE.Group();
  batches.forEach(({ material, geometries }) => {
    const merged = mergeGeometries(geometries);
    geometries.forEach(geometry => geometry.dispose());
    if (merged) {
      const mesh = new THREE.Mesh(merged, material);
      mesh.raycast = () => {};
      root.add(mesh);
    } else material.dispose();
  });
  // One shared origin keeps organs aligned with the body and vascular network.
  const bounds = new THREE.Box3().setFromObject(root);
  const scale = 2.5 / bounds.getSize(new THREE.Vector3()).y;
  root.scale.setScalar(scale);
  root.position.copy(bounds.getCenter(new THREE.Vector3()).multiplyScalar(-scale));
  return root;
}


export interface PreviewAtlas { model: THREE.Group; layers: string[]; sourceMeshes: number; drawCalls: number; }
let pendingAtlas: Promise<PreviewAtlas> | undefined;

export function loadPreviewAtlas(): Promise<PreviewAtlas> {
  if (!pendingAtlas) pendingAtlas = loadAtlas().catch(error => { pendingAtlas = undefined; throw error; });
  return pendingAtlas;
}

async function loadAtlas(): Promise<PreviewAtlas> {
  const response = await fetch('/models/z-anatomy/manifest.json');
  if (!response.ok) throw new Error('Atlas manifest request failed: ' + response.status);
  const manifest = await response.json() as ZAnatomyManifest;
  const ids = ['body', 'visceral', 'cardiovascular', 'joints', 'lymphoid', 'skeletal'];
  const layers = ids.flatMap(id => manifest.layers.filter(layer => layer.id === id));
  for (const id of ['body', 'visceral', 'cardiovascular']) {
    if (!layers.some(layer => layer.id === id)) throw new Error('Required atlas layer missing: ' + id);
  }
  const assets = await Promise.all(layers.map(async layer => {
    if (!/^\/models\/z-anatomy\/[a-zA-Z0-9_-]+\.glb$/.test(layer.url)) throw new Error('Invalid atlas path: ' + layer.id);
    const result = await fetch(layer.url);
    if (!result.ok) throw new Error(layer.id + ' model request failed: ' + result.status);
    const bytes = await result.arrayBuffer();
    if (bytes.byteLength < 20 || new DataView(bytes).getUint32(0, true) !== 0x46546c67) throw new Error(layer.id + ' did not return a binary GLB');
    if (new DataView(bytes).getUint32(8, true) !== bytes.byteLength) throw new Error(layer.id + ' GLB is truncated');
    return createPreviewGltfLoader().parseAsync(bytes, '/models/z-anatomy/');
  }));
  const model = assembleAtlas(assets.map(asset => asset.scene));
  // These are preview-owned sources, not the dashboard or useGLTF caches.
  assets.forEach(asset => asset.scene.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(material => material.dispose());
    }
  }));
  return { model, layers: layers.map(layer => layer.id), sourceMeshes: layers.reduce((sum, layer) => sum + layer.meshCount, 0), drawCalls: model.children.length };
}
