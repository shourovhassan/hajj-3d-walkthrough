import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';

/**
 * Shared renderer, camera, third-person controls and input.
 * Scenes are plain modules: create(ctx) -> { group, update(dt), dispose() }.
 * WebXR (Meta Quest 3) is prepared but off by default: open with ?xr=1 to try.
 */
export class Engine {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 800);
    this.camera.position.set(30, 18, 30);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 120;
    this.controls.enablePan = false;

    this.clock = new THREE.Clock();
    this.keys = new Set();
    this.virtualKeys = new Set();
    this.current = null;

    if (new URLSearchParams(location.search).get('xr') === '1' && 'xr' in navigator) {
      this.renderer.xr.enabled = true;
      document.body.appendChild(VRButton.createButton(this.renderer));
    }

    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();

    this.renderer.setAnimationLoop(() => this.tick());
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Movement intent from keyboard + on-screen buttons: { x: strafe, z: forward } */
  moveInput() {
    const k = (c) => this.keys.has(c) || this.virtualKeys.has(c);
    return {
      z: (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0),
      x: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
    };
  }

  /** Camera-relative ground directions. */
  groundBasis() {
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    return { fwd, right };
  }

  /** Keep the orbit camera following a moving target. */
  follow(position) {
    const delta = position.clone().sub(this.controls.target);
    delta.y = 0;
    this.controls.target.add(delta);
    this.camera.position.add(delta);
  }

  async load(sceneModule, ctx) {
    if (this.current) {
      this.current.dispose?.();
      this.scene.remove(this.current.group);
    }
    this.scene.clear();
    this.current = sceneModule.create({ ...ctx, engine: this, THREE });
    this.scene.add(this.current.group);
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.current?.update?.(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
