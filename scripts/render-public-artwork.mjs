// Offline-artwork studio. Run with the existing Vite dev server at /artwork-studio.html.
// Only genuine, locally supplied CC BY-SA Z-Anatomy meshes are rendered.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(1600, 2000);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.setClearColor(0x060a12, 0);
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.querySelector('#stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, .04).texture;
scene.environmentIntensity = .14;
room.dispose();
const key = new THREE.DirectionalLight('#fff4e5', 2.4); key.position.set(25, 170, 90); scene.add(key);
const fill = new THREE.DirectionalLight('#bbd9ff', .55); fill.position.set(-50, 120, 40); scene.add(fill);
const cyan = new THREE.DirectionalLight('#40dce9', 3.4); cyan.position.set(-45, 145, -25); scene.add(cyan);
const warm = new THREE.DirectionalLight('#efbd85', 2); warm.position.set(50, 150, -20); scene.add(warm);
scene.add(new THREE.HemisphereLight('#bfd3e8', '#080b15', .45));
for (const light of [key,fill,cyan,warm]) scene.add(light.target);
key.castShadow = true;
key.shadow.mapSize.set(2048,2048);
key.shadow.camera.left=-60;key.shadow.camera.right=60;key.shadow.camera.top=70;key.shadow.camera.bottom=-70;key.shadow.camera.far=300;
key.shadow.bias=-.00015;key.shadow.normalBias=.06;
const camera = new THREE.OrthographicCamera(-48, 48, 60, -60, .1, 1000);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const roots = await Promise.all(['body','visceral','cardiovascular'].map(id => loader.loadAsync('/models/z-anatomy/' + id + '.glb')));
let current;

function materials(root, skin = false) {
  root.traverse(object => {
    if (!object.isMesh) return;
    const originals = Array.isArray(object.material) ? object.material : [object.material];
    if (originals.every(m => m.opacity === 0 || /__DEFAULT/i.test(m.name))) { object.visible = false; return; }
    const cloned = originals.map(original => {
      const material = original.clone();
      material.metalness = .04;
      material.roughness = .42;
      if (skin) { material.opacity = .10 * original.opacity; material.transparent = true; material.depthWrite = false; material.side = THREE.FrontSide; }
      else material.depthWrite = material.opacity > .9;
      return material;
    });
    object.material = Array.isArray(object.material) ? cloned : cloned[0];
    object.castShadow = !skin && originals.some(material=>material.opacity>.9);
    object.receiveShadow = !skin;
  });
}

async function finish(kind) {
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  let count=0;
  current.traverse(object=>{if(object.isMesh&&object.visible){count++;object.frustumCulled=false;}});
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  const link = document.querySelector('#download');
  link.href = renderer.domElement.toDataURL('image/png');
  link.download = kind + '-anatomy-source.png';
  const bounds=new THREE.Box3().setFromObject(current);
  document.querySelector('#status').textContent = 'Rendered ' + kind + ' · ' + renderer.info.render.triangles + ' triangles · '+count+' visible meshes · projected center '+JSON.stringify(bounds.getCenter(new THREE.Vector3()).project(camera))+' · 1600 × 2000 · CC BY-SA 4.0';
  document.body.dataset.rendered = kind;
}

function human() {
  if (current) scene.remove(current);
  current = new THREE.Group();
  roots.forEach((asset, index) => { const root=asset.scene.clone(true); materials(root,index===0); current.add(root); });
  scene.add(current);
  camera.left=-43;camera.right=43;camera.top=53.75;camera.bottom=-53.75;
  camera.position.set(14,130,210);camera.lookAt(0,130,0);camera.updateProjectionMatrix();
  key.position.set(25,170,90);fill.position.set(-50,120,40);cyan.position.set(-45,145,-25);warm.position.set(50,150,-20);
  key.intensity=1.4;fill.intensity=.24;cyan.intensity=3.2;warm.intensity=1.8;
  for (const light of [key,fill,cyan,warm]) light.target.position.set(0,130,0);
  finish('human');
}

function heart() {
  if (current) scene.remove(current);
  current = roots[2].scene.clone(true);
  const core = new THREE.Box3();
  current.updateMatrixWorld(true);
  current.traverse(object => { if(object.isMesh && /^(Left_ventricle|Right_ventricle|Left_atrium|Right_atrium)$/.test(object.name)) core.union(new THREE.Box3().setFromObject(object)); });
  const region = core.clone().expandByVector(new THREE.Vector3(3,9,3));
  // Keep a short, anatomically genuine caval root rather than a long vessel tail.
  region.min.y = core.min.y - 1.4;
  const clip = [new THREE.Plane(new THREE.Vector3(0,1,0),-region.min.y),new THREE.Plane(new THREE.Vector3(0,-1,0),region.max.y)];
  current.traverse(object => {
    if (!object.isMesh) return;
    const name=object.name;
    const selected=/^(Left_ventricle|Right_ventricle|Left_atrium|Right_atrium)$/.test(name) || /coronar|cardiac|interventricular|Ascending_aorta|Aortic_arch|Arch_of_aorta|Pulmonary_trunk|pulmonary_artery|pulmonary_vein|Superior_vena_cava|Inferior_vena_cava_\(thoracic/i.test(name);
    object.visible = selected && region.intersectsBox(new THREE.Box3().setFromObject(object));
    if (object.visible) {
      materials(object);
      (Array.isArray(object.material)?object.material:[object.material]).forEach(material => {
        material.clippingPlanes=clip;
        material.roughness=.43;
        if (/^(Left_ventricle|Right_ventricle|Left_atrium|Right_atrium)$/.test(name)) material.color.set('#92283c');
        else if (/vein/i.test(material.name)) material.color.set('#3c6891');
        else if (/arter/i.test(material.name)) material.color.set('#ac4553');
      });
    }
  });
  scene.add(current);
  const center=core.getCenter(new THREE.Vector3());
  const h=core.getSize(new THREE.Vector3()).y+12;
  camera.top=h*.65;camera.bottom=-h*.65;camera.left=-h*.52;camera.right=h*.52;
  camera.position.copy(center).add(new THREE.Vector3(12,5,75));camera.lookAt(center.clone().add(new THREE.Vector3(0,3,0)));camera.updateProjectionMatrix();
  key.intensity=1.65;warm.intensity=1.25;
  key.position.copy(center).add(new THREE.Vector3(15,20,40));fill.position.copy(center).add(new THREE.Vector3(-25,0,35));cyan.position.copy(center).add(new THREE.Vector3(-20,10,-20));warm.position.copy(center).add(new THREE.Vector3(20,10,-15));
  for (const light of [key,fill,cyan,warm]) light.target.position.copy(center);
  key.shadow.camera.left=-22;key.shadow.camera.right=22;key.shadow.camera.top=28;key.shadow.camera.bottom=-28;key.shadow.camera.updateProjectionMatrix();
  finish('heart');
}

document.querySelector('#body').addEventListener('click',human);
document.querySelector('#heart').addEventListener('click',heart);
human();
