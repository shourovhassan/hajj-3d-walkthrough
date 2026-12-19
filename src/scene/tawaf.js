import * as THREE from 'three';
import { COLORS, mat, environment, makePerson, makeLabel, walk, disposeGroup, SPEED_MULT, loadModel, sharedEnvironment } from './common.js';
// Written by blender/build_kaaba_mataf.py so gameplay matches the Blender model.
import LAYOUT from '../data/kaaba-layout.json';

/*
 * Masjid al-Haram / Mataf, stylized.
 * Map frame: +x = east, -z = north. Map angle θ = atan2(-z, x) grows counter-clockwise.
 * Kaaba corners point roughly to the compass directions:
 *   Black Stone (Hajar al-Aswad) = east (θ=0), Iraqi = north, Shami = west, Yemeni = south.
 * Tawaf goes counter-clockwise (θ increasing) with the Kaaba on the left.
 */
const K = 12; // Kaaba footprint (m)
const KH = 13; // Kaaba height
const HALF_DIAG = (K / 2) * Math.SQRT2;
const HIJR_R = 6.5;
const MATAF_R = 42;
const MAQAM_ANGLE = Math.PI / 4; // in front of the Kaaba door (north-east face)
const MAQAM_R = 17;
const PRAYER_R = 21; // stand behind the Maqam
const START_TOL = 0.09; // radians either side of the Black Stone line
const AUTO_SPEED = 4 * SPEED_MULT;

const toWorld = (theta, r, y = 0) => new THREE.Vector3(r * Math.cos(theta), y, -r * Math.sin(theta));
const mapAngle = (p) => Math.atan2(-p.z, p.x);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Real footprint (measured sides) + Hijr Ismail ellipse from the Blender build.
const KAABA_POLY = ['blackStone', 'iraqi', 'shami', 'yemeni'].map((k) => new THREE.Vector2(...LAYOUT.kaabaCorners[k]));
const KAABA_EDGES = KAABA_POLY.map((a, i) => {
  const b = KAABA_POLY[(i + 1) % 4];
  const n = new THREE.Vector2(b.y - a.y, a.x - b.x).normalize();
  if (n.dot(a.clone().add(b)) < 0) n.negate(); // point away from the centre
  return { a, n };
});
const HJ = LAYOUT.hijr;
const HIJR_C = new THREE.Vector2(...HJ.center);
const HIJR_T = new THREE.Vector2(...HJ.along);
const HIJR_N = new THREE.Vector2(...HJ.out);
const HIJR_THETA = Math.atan2(-HIJR_C.y, HIJR_C.x);
const HIJR_CLEAR = HIJR_C.length() + HJ.outerB + 1.5; // walk/crowd radius that keeps clear of the Hijr wall

function buildKaaba(group) {
  const kaaba = new THREE.Group();
  kaaba.rotation.y = Math.PI / 4;
  const box = new THREE.Mesh(new THREE.BoxGeometry(K, KH, K), mat(COLORS.kaaba, { roughness: 0.6 }));
  box.position.y = KH / 2;
  box.castShadow = box.receiveShadow = true;
  // gold calligraphy band (Hizam)
  const band = new THREE.Mesh(new THREE.BoxGeometry(K + 0.06, 0.9, K + 0.06), mat(COLORS.gold, { metalness: 0.6, roughness: 0.35 }));
  band.position.y = KH * 0.72;
  // marble base (Shadharwan)
  const base = new THREE.Mesh(new THREE.BoxGeometry(K + 0.8, 0.5, K + 0.8), mat(COLORS.marble));
  base.position.y = 0.25;
  base.receiveShadow = true;
  kaaba.add(box, band, base);
  group.add(kaaba);

  // Door: on the north-east face, near the Black Stone corner, raised ~2 m.
  const neNormal = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
  const along = new THREE.Vector3(-Math.SQRT1_2, 0, -Math.SQRT1_2); // from Black Stone toward Iraqi corner
  const door = new THREE.Mesh(new THREE.BoxGeometry(2, 3.6, 0.2), mat(COLORS.gold, { metalness: 0.7, roughness: 0.3 }));
  door.position.copy(toWorld(0, HALF_DIAG, 0).addScaledVector(along, 3.2).addScaledVector(neNormal, 0.1));
  door.position.y = 2.2 + 1.8;
  door.lookAt(door.position.clone().add(neNormal));
  group.add(door);

  // Black Stone: silver frame on the east corner.
  const stone = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.12, 10, 20), mat(0xc0c0c0, { metalness: 0.9, roughness: 0.2 }));
  stone.position.copy(toWorld(0, HALF_DIAG + 0.05, 1.5));
  stone.lookAt(toWorld(0, HALF_DIAG + 5, 1.5));
  group.add(stone);

  // Hijr Ismail (Hatim): low semicircular wall on the north-west face.
  const nwCenter = toWorld(Math.PI * 0.75, K / 2);
  const hijr = new THREE.Mesh(
    new THREE.CylinderGeometry(HIJR_R, HIJR_R, 1.3, 40, 1, true, 0, Math.PI),
    mat(COLORS.marble, { side: THREE.DoubleSide })
  );
  hijr.position.set(nwCenter.x, 0.65, nwCenter.z);
  // orient the half-cylinder so it bulges outward (north-west)
  hijr.rotation.y = (3 * Math.PI) / 4;
  hijr.castShadow = true;
  group.add(hijr);

  return { nwCenter };
}

function buildMosque(group, markers) {
  // marble Mataf floor
  const mataf = new THREE.Mesh(new THREE.CircleGeometry(MATAF_R, 80), mat(COLORS.marble, { roughness: 0.4 }));
  mataf.rotation.x = -Math.PI / 2;
  mataf.position.y = 0.01;
  mataf.receiveShadow = true;
  group.add(mataf);

  // Green start line toward the Black Stone + lamp at the edge of the Mataf.
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(MATAF_R - HALF_DIAG, 0.35),
    new THREE.MeshBasicMaterial({ color: COLORS.green, transparent: true, opacity: 0.8 })
  );
  line.rotation.x = -Math.PI / 2;
  line.position.set((MATAF_R + HALF_DIAG) / 2, 0.04, 0);
  markers.add(line);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), new THREE.MeshBasicMaterial({ color: COLORS.green }));
  lamp.position.set(MATAF_R + 3, 6, 0);
  const lampLight = new THREE.PointLight(COLORS.green, 30, 25);
  lampLight.position.copy(lamp.position);
  markers.add(lamp, lampLight);

  // Arcades (riwaq) ring with columns + minarets.
  const colGeo = new THREE.CylinderGeometry(0.6, 0.6, 9, 10);
  const colMat = mat(COLORS.stone);
  const cols = new THREE.InstancedMesh(colGeo, colMat, 72);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 72; i++) {
    const p = toWorld((i / 72) * Math.PI * 2, MATAF_R + 6, 4.5);
    cols.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z));
  }
  cols.castShadow = true;
  group.add(cols);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(MATAF_R + 14, MATAF_R + 14, 1.2, 72, 1, true), mat(COLORS.stone, { side: THREE.DoubleSide }));
  roof.position.y = 9.6;
  const ring = new THREE.Mesh(new THREE.RingGeometry(MATAF_R + 5, MATAF_R + 14, 72), mat(COLORS.stone, { side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 9.6;
  group.add(roof, ring);
  for (let i = 0; i < 6; i++) {
    const p = toWorld((i / 6) * Math.PI * 2 + 0.3, MATAF_R + 18);
    const minaret = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 40, 10), mat(COLORS.marble));
    shaft.position.y = 20;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5, 10), mat(COLORS.gold, { metalness: 0.5 }));
    cap.position.y = 42.5;
    minaret.add(shaft, cap);
    minaret.position.set(p.x, 0, p.z);
    group.add(minaret);
  }

  // Maqam Ibrahim: small golden shrine with a glass dome.
  const maqam = new THREE.Group();
  const mBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.5, 8), mat(COLORS.marble));
  mBase.position.y = 0.25;
  const mCage = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 1.8, 8), mat(COLORS.gold, { metalness: 0.7, roughness: 0.3 }));
  mCage.position.y = 1.4;
  const mDome = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xaee6ff, { transparent: true, opacity: 0.6 }));
  mDome.position.y = 2.3;
  maqam.add(mBase, mCage, mDome);
  maqam.position.copy(toWorld(MAQAM_ANGLE, MAQAM_R));
  maqam.traverse((o) => (o.castShadow = true));
  group.add(maqam);
}

function buildCrowd(group, count = 160) {
  const geo = new THREE.CapsuleGeometry(0.3, 0.9, 4, 8);
  geo.translate(0, 0.75, 0);
  const crowd = new THREE.InstancedMesh(geo, mat(0xffffff), count);
  crowd.castShadow = true;
  const palette = [0xffffff, 0xffffff, 0xffffff, 0xf3f4f6, 0x1f2937, 0x6b7280, 0x0f766e, 0x7c3aed];
  const agents = [];
  for (let i = 0; i < count; i++) {
    agents.push({ theta: Math.random() * Math.PI * 2, r: HALF_DIAG + 2.5 + Math.random() * 22, speed: 0.9 + Math.random() * 0.6 });
    crowd.setColorAt(i, new THREE.Color(palette[i % palette.length]));
  }
  group.add(crowd);
  const m4 = new THREE.Matrix4();
  return (dt) => {
    agents.forEach((a, i) => {
      a.theta += (a.speed / a.r) * dt; // counter-clockwise
      // keep agents outside the Hijr Ismail bulge
      const r = Math.abs(wrap(a.theta - HIJR_THETA)) < 0.8 ? Math.max(a.r, HIJR_CLEAR) : a.r;
      const p = toWorld(a.theta, r);
      crowd.setMatrixAt(i, m4.makeTranslation(p.x, 0, p.z));
    });
    crowd.instanceMatrix.needsUpdate = true;
  };
}

/** Push the player out of the Kaaba and the Hijr Ismail. */
function collide(p) {
  // Kaaba: real (slightly irregular) quadrilateral, grown by a 1 m margin (Shadharwan + body).
  const q = new THREE.Vector2(p.x, p.z);
  let best = -Infinity;
  let bestN = null;
  for (const { a, n } of KAABA_EDGES) {
    const dist = q.clone().sub(a).dot(n);
    if (dist > best) {
      best = dist;
      bestN = n;
    }
  }
  const margin = 1.0;
  if (best < margin) {
    p.x += bestN.x * (margin - best);
    p.z += bestN.y * (margin - best);
  }
  // Hijr Ismail: D-shaped wall = half-ellipse in front of the north-west face.
  const rel = new THREE.Vector2(p.x, p.z).sub(HIJR_C);
  const u = rel.dot(HIJR_T);
  const v = rel.dot(HIJR_N);
  const A = HJ.outerA + 0.5;
  const B = HJ.outerB + 0.5;
  const e = (u / A) ** 2 + (v / B) ** 2;
  if (v > 0 && e < 1) {
    const k = 1 / Math.sqrt(Math.max(e, 1e-4));
    const nu = u * k;
    const nv = v * k;
    p.x = HIJR_C.x + HIJR_T.x * nu + HIJR_N.x * nv;
    p.z = HIJR_C.y + HIJR_T.y * nu + HIJR_N.y * nv;
  }
  const r = Math.hypot(p.x, p.z);
  if (r > MATAF_R + 3) {
    p.x *= (MATAF_R + 3) / r;
    p.z *= (MATAF_R + 3) / r;
  }
}

export function create({ engine, hud, t, step, onComplete }) {
  const group = new THREE.Group();
  const env = environment(group);
  // Simple procedural stand-in, shown until the Blender model (public/models/kaaba_mataf.glb) has loaded.
  const placeholder = new THREE.Group();
  buildKaaba(placeholder);
  buildMosque(placeholder, group);
  group.add(placeholder);
  let disposed = false;
  loadModel('kaaba_mataf')
    .then((model) => {
      if (disposed) return;
      model.position.y = 0.02; // sit just above the shared sand floor
      group.add(model);
      group.remove(placeholder);
      disposeGroup(placeholder);
    })
    .catch((err) => console.warn('Kaaba model failed to load, keeping the simple version', err));
  engine.scene.environment = sharedEnvironment(engine.renderer);
  engine.scene.environmentIntensity = 0.45;
  const updateCrowd = buildCrowd(group);

  const labels = [
    [t({ bn: 'হাজরে আসওয়াদ', en: 'Black Stone', ar: 'الحجر الأسود' }), toWorld(0, HALF_DIAG + 1.5, 4)],
    [t({ bn: 'রুকনে ইয়ামানি', en: 'Yemeni Corner', ar: 'الركن اليماني' }), toWorld(-Math.PI / 2, HALF_DIAG + 1.5, 4)],
    [t({ bn: 'হিজরে ইসমাইল', en: 'Hijr Ismail', ar: 'حِجر إسماعيل' }), toWorld(HIJR_THETA, HIJR_C.length() + HJ.outerB * 0.55, 3)],
    [t({ bn: 'মাকামে ইবরাহিম', en: 'Maqam Ibrahim', ar: 'مقام إبراهيم' }), toWorld(MAQAM_ANGLE, MAQAM_R, 4)],
  ];
  labels.forEach(([text, pos]) => {
    const l = makeLabel(text, { size: 1.2 });
    l.position.copy(pos);
    group.add(l);
  });

  const isMaqamStep = step.interaction.type === 'go-to';
  const rounds = step.interaction.rounds || 7;

  // Player: start just before the start line (south-east), so the first move is forward into the line.
  const player = makePerson({ ihram: step.phase === 'umrah' });
  const startPos = isMaqamStep ? toWorld(0.3, HALF_DIAG + 4) : toWorld(-0.35, HALF_DIAG + 5);
  player.position.copy(startPos);
  group.add(player);

  // target ring behind Maqam Ibrahim
  const target = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 32), new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0.9 }));
  target.rotation.x = -Math.PI / 2;
  target.position.copy(toWorld(MAQAM_ANGLE, PRAYER_R, 0.05));
  target.visible = isMaqamStep;
  group.add(target);

  engine.controls.target.copy(player.position);
  engine.camera.position.copy(player.position).add(new THREE.Vector3(14, 10, 12));
  engine.scene.background = env.sky;
  engine.scene.fog = new THREE.Fog(env.sky, 120, 320);

  const state = {
    started: false,
    progress: 0, // radians travelled counter-clockwise since start
    lastTheta: mapAngle(player.position),
    completedRounds: 0,
    backward: 0,
    done: false,
    auto: false,
  };

  const counterText = () => `${t('round')} ${hud.num(Math.min(state.completedRounds + (state.started ? 1 : 0), rounds))} ${t('of')} ${hud.num(rounds)}`;
  hud.setCounter(isMaqamStep ? '' : counterText());
  hud.hint(isMaqamStep ? t({ bn: 'সোনালি বৃত্তে যান (মাকামে ইবরাহিমের পেছনে)', en: 'Walk to the gold circle behind Maqam Ibrahim', ar: 'اذهب إلى الدائرة الذهبية خلف المقام' }) : t('goToStart'));
  hud.setAutoWalk((on) => (state.auto = on));

  function update(dt) {
    updateCrowd(dt);
    target.rotation.z += dt;
    let moved = walk(engine, player, dt);
    if (!moved && state.auto && !state.done) {
      // auto-walk: follow a circle counter-clockwise; when heading to the Maqam, walk straight to the target.
      if (isMaqamStep) {
        const dir = target.position.clone().sub(player.position).setY(0);
        if (dir.length() > 0.3) {
          dir.normalize();
          player.position.addScaledVector(dir, AUTO_SPEED * dt);
          player.rotation.y = Math.atan2(dir.x, dir.z);
        }
      } else {
        const th = mapAngle(player.position);
        const r = Math.max(Math.hypot(player.position.x, player.position.z), HALF_DIAG + 4.5);
        const next = toWorld(th + (AUTO_SPEED / r) * dt, Math.abs(wrap(th - HIJR_THETA)) < 0.85 ? Math.max(r, HIJR_CLEAR + 1) : r);
        const dir = next.clone().sub(player.position);
        player.position.copy(next);
        player.rotation.y = Math.atan2(dir.x, dir.z);
      }
      moved = true;
    }
    collide(player.position);
    engine.follow(player.position);
    if (!moved || state.done) return;

    if (isMaqamStep) {
      if (player.position.distanceTo(target.position) < 1.9) {
        state.done = true;
        hud.hint(t('reachedMaqam'));
        hud.setAutoWalk(null);
        onComplete();
      }
      return;
    }

    const theta = mapAngle(player.position);
    if (!state.started) {
      if (Math.abs(theta) < START_TOL) {
        state.started = true;
        state.lastTheta = theta;
        hud.toast(t({ bn: 'তাওয়াফ শুরু! "বিসমিল্লাহি আল্লাহু আকবার"', en: 'Tawaf started! "Bismillah, Allahu Akbar"', ar: 'بدأ الطواف! بسم الله والله أكبر' }));
        hud.setCounter(counterText());
      }
      state.lastTheta = theta;
      return;
    }

    const d = wrap(theta - state.lastTheta);
    state.lastTheta = theta;
    state.progress += d;
    state.backward = d < -1e-4 ? state.backward + dt : Math.max(0, state.backward - dt * 2);
    if (state.progress < 0) state.progress = 0;

    const completed = Math.floor(state.progress / (Math.PI * 2));
    if (completed > state.completedRounds) {
      state.completedRounds = completed;
      if (completed >= rounds) {
        state.done = true;
        hud.setCounter(`✓ ${hud.num(rounds)} ${t('of')} ${hud.num(rounds)}`);
        hud.hint(t('tawafComplete'));
        hud.setAutoWalk(null);
        onComplete();
        return;
      }
      hud.toast(`${t('roundDone')} (${hud.num(completed)})`);
      hud.setCounter(counterText());
    }

    if (state.backward > 0.6) hud.hint(t('wrongWay'), 'warn');
    else if (theta > -Math.PI / 2 && theta < -0.05) hud.hint(t('yemeniZone'));
    else hud.hint(t({ bn: 'কাবা বাম পাশে রেখে হাঁটতে থাকুন। দোয়া-জিকির করুন।', en: 'Keep walking with the Kaaba on your left. Make dua and dhikr.', ar: 'واصل والكعبة عن يسارك، وأكثر من الدعاء والذكر.' }));
  }

  return {
    group,
    update,
    dispose() {
      hud.setAutoWalk(null);
      disposed = true;
      engine.scene.environment = null;
      disposeGroup(group);
    },
  };
}
