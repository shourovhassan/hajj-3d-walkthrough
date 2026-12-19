import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------- Blender-built models (public/models/*.glb, meshopt + WebP) ---------- */
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const modelCache = new Map();

/** Load a GLB once and hand out clones (geometry/materials stay shared). */
export function loadModel(name) {
  if (!modelCache.has(name)) {
    const url = `${import.meta.env.BASE_URL}models/${name}.glb`;
    modelCache.set(
      name,
      gltfLoader.loadAsync(url).then((gltf) => {
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          o.receiveShadow = true;
          o.castShadow = !/floor/i.test(o.name);
          o.userData.shared = true; // never dispose cached geometry/materials with a scene
        });
        return gltf.scene;
      })
    );
  }
  return modelCache.get(name).then((root) => root.clone());
}

let envMap = null;
/** Soft image-based lighting so gold/silver/marble read as metal and polish (shared, created once). */
export function sharedEnvironment(renderer) {
  if (!envMap) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  return envMap;
}

export const COLORS = {
  sky: 0xbfe3f5,
  sand: 0xe8d3a6,
  marble: 0xf4f1ea,
  stone: 0xd9c7a3,
  kaaba: 0x1b1b1f,
  gold: 0xd4a83a,
  green: 0x22c55e,
  ihram: 0xffffff,
  skin: 0xc68e5e,
};

export const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

/** Basic sky, lights and ground shared by every scene. */
export function environment(group, { sky = COLORS.sky, ground = COLORS.sand, size = 400, night = false } = {}) {
  const scene = group;
  scene.add(new THREE.HemisphereLight(night ? 0x334466 : 0xffffff, night ? 0x111122 : 0xc9b48a, night ? 0.6 : 1.3));
  const sun = new THREE.DirectionalLight(night ? 0x8899ff : 0xfff1d6, night ? 0.5 : 2.2);
  sun.position.set(40, 80, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, far: 250 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(size, 64), mat(ground));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  return { sky: new THREE.Color(sky), sun, floor };
}

/** A simple stylized person: capsule body + head. `ihram` = white wrap with bare right shoulder. */
export function makePerson({ ihram = true, clothes = 0x3b82f6 } = {}) {
  const g = new THREE.Group();
  const bodyMat = mat(ihram ? COLORS.ihram : clothes);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.9, 6, 12), bodyMat);
  body.position.y = 0.8;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), mat(COLORS.skin));
  head.position.y = 1.62;
  head.castShadow = true;
  // shoulder piece shows the uncovered right shoulder (idtiba) in Ihram
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(COLORS.skin));
  shoulder.position.set(0.26, 1.28, 0);
  shoulder.visible = ihram;
  // nose marks the facing direction (+z local)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(COLORS.skin));
  nose.position.set(0, 1.62, 0.21);
  // teal ring on the ground so the trainee can always find themself in a crowd
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 32), new THREE.MeshBasicMaterial({ color: 0x14b8a6 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(body, head, shoulder, nose, ring);
  g.userData = { bodyMat, shoulder };
  g.setIhram = (on) => {
    bodyMat.color.set(on ? COLORS.ihram : clothes);
    shoulder.visible = on;
  };
  return g;
}

/** Floating text label rendered to a canvas sprite (works for Bangla/Arabic via browser fonts). */
export function makeLabel(text, { size = 1, color = '#1f2937', bg = 'rgba(255,255,255,0.85)' } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '600 48px "Noto Sans Bengali", "Noto Naskh Arabic", system-ui, sans-serif';
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 48;
  canvas.width = w;
  canvas.height = 80;
  ctx.font = font;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 80, 24);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, 42);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.scale.set((w / 80) * size, size, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** Move a person with keyboard/on-screen input relative to the camera. */
export function walk(engine, person, dt, speed = 4.5) {
  const input = engine.moveInput();
  if (!input.x && !input.z) return false;
  const { fwd, right } = engine.groundBasis();
  const dir = fwd.multiplyScalar(input.z).add(right.multiplyScalar(input.x)).normalize();
  person.position.addScaledVector(dir, speed * dt);
  person.rotation.y = Math.atan2(dir.x, dir.z);
  return true;
}

export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.userData.shared) return;
    o.geometry?.dispose();
    const m = o.material;
    (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => {
      x.map?.dispose();
      x.dispose();
    });
  });
}

/** ?speed=5 speeds up auto-walk (handy for demos/testing). */
export const SPEED_MULT = Number(new URLSearchParams(location.search).get('speed')) || 1;

/** Step a person toward a point. Returns true once within `reach`. */
export function walkTo(person, target, dt, speed = 4 * SPEED_MULT, reach = 0.4) {
  const dir = new THREE.Vector3(target.x - person.position.x, 0, target.z - person.position.z);
  const dist = dir.length();
  if (dist <= reach) return true;
  dir.normalize();
  person.position.addScaledVector(dir, Math.min(speed * dt, dist));
  person.rotation.y = Math.atan2(dir.x, dir.z);
  return false;
}

/** Throwable pebble with a simple ballistic arc. Returns update(dt) -> true while flying. */
export function throwPebble(group, from, to, onLand) {
  const pebble = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), mat(0x57534e));
  pebble.position.copy(from);
  group.add(pebble);
  const T = 0.7;
  let t = 0;
  return (dt) => {
    t += dt;
    const k = Math.min(t / T, 1);
    pebble.position.lerpVectors(from, to, k);
    pebble.position.y += Math.sin(k * Math.PI) * 3;
    if (k >= 1) {
      group.remove(pebble);
      pebble.geometry.dispose();
      onLand?.();
      return false;
    }
    return true;
  };
}
