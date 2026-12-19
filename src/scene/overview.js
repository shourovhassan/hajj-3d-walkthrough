import * as THREE from 'three';
import { mat, environment, makePerson, makeLabel, walk, walkTo, disposeGroup, COLORS } from './common.js';
import { PLACES } from '../data/tamattu-steps.js';

/*
 * "Station" scene: a place (Mina, Arafah, Muzdalifah, Makkah ...) with recognizable props, where the
 * trainee completes the step's task sequence (step.interaction.tasks) using the HUD task buttons.
 * Some tasks have their own effect: change into/out of Ihram, sunset at Arafah, picking pebbles at
 * Muzdalifah, dawn after Fajr.
 */

function tents(group, rows, cols, color = 0xffffff, spacing = 7, origin = [-30, -30]) {
  const geo = new THREE.ConeGeometry(2.6, 3.2, 4);
  const inst = new THREE.InstancedMesh(geo, mat(color), rows * cols);
  const m4 = new THREE.Matrix4();
  let i = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      m4.makeRotationY(Math.PI / 4).setPosition(origin[0] + c * spacing, 1.6, origin[1] + r * spacing);
      inst.setMatrixAt(i++, m4);
    }
  inst.castShadow = true;
  group.add(inst);
}

function hill(group, x, z, r, h, color = 0xb08d57) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), mat(color, { flatShading: true }));
  m.position.set(x, h / 2, z);
  m.castShadow = m.receiveShadow = true;
  group.add(m);
}

function jamarat(group) {
  // three walls in a line on a multi-level bridge
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(18, 0.6, 140), mat(COLORS.stone));
  bridge.position.set(0, 6, 0);
  bridge.receiveShadow = true;
  group.add(bridge);
  [['small', -40, 1], ['middle', 0, 1.15], ['big', 40, 1.3]].forEach(([, z, s]) => {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(7 * s, 7 * s, 1.2, 24, 1, true), mat(0x9ca3af, { side: THREE.DoubleSide }));
    basin.position.set(0, 0.6, z);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 14, 10 * s), mat(0x6b7280));
    wall.position.set(0, 7, z);
    wall.castShadow = true;
    group.add(basin, wall);
  });
  const labels = [
    [{ bn: 'ছোট জামারা', en: 'Small Jamrah', ar: 'الجمرة الصغرى' }, -40],
    [{ bn: 'মধ্যম জামারা', en: 'Middle Jamrah', ar: 'الجمرة الوسطى' }, 0],
    [{ bn: 'বড় জামারা (আকাবা)', en: "Big Jamrah ('Aqabah)", ar: 'جمرة العقبة' }, 40],
  ];
  return labels.map(([txt, z]) => [txt, new THREE.Vector3(0, 16, z)]);
}

function masa(group) {
  const hall = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 120), mat(COLORS.marble, { roughness: 0.4 }));
  hall.position.y = 0.2;
  hall.receiveShadow = true;
  group.add(hall);
  hill(group, 0, -62, 8, 5, 0x8b7d6b);
  hill(group, 0, 62, 7, 4, 0x8b7d6b);
  [-15, 15].forEach((z) => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(20, 0.6, 0.6), new THREE.MeshBasicMaterial({ color: COLORS.green }));
    g.position.set(0, 8, z);
    group.add(g);
  });
  return [
    [{ bn: 'সাফা', en: 'Safa', ar: 'الصفا' }, new THREE.Vector3(0, 9, -62)],
    [{ bn: 'মারওয়া', en: 'Marwah', ar: 'المروة' }, new THREE.Vector3(0, 8, 62)],
    [{ bn: 'সবুজ বাতি', en: 'Green lights', ar: 'العلمان الأخضران' }, new THREE.Vector3(0, 11, 0)],
  ];
}

function makkahCity(group) {
  for (let i = 0; i < 40; i++) {
    const h = 10 + Math.random() * 40;
    const b = new THREE.Mesh(new THREE.BoxGeometry(8, h, 8), mat([0xf5f5f4, 0xe7e5e4, 0xd6d3d1][i % 3]));
    const a = (i / 40) * Math.PI * 2;
    b.position.set(Math.cos(a) * (35 + (i % 4) * 12), h / 2, Math.sin(a) * (35 + (i % 4) * 12));
    b.castShadow = true;
    group.add(b);
  }
  const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 110, 14), mat(0xe7e5e4));
  tower.position.set(0, 55, -90);
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 0.6, 24), mat(COLORS.green));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(0, 90, -82.8);
  group.add(tower, clock);
  return [];
}

const BUILDERS = {
  mina: (g) => {
    tents(g, 10, 12);
    return jamarat(g).map(([txt, p]) => [txt, p.add(new THREE.Vector3(70, 0, 0))]);
  },
  arafah: (g) => {
    hill(g, 0, -60, 22, 22, 0xa98b5f);
    tents(g, 6, 10, 0xfef3c7, 9, [-40, -10]);
    return [[{ bn: 'জাবালে রহমত', en: 'Jabal al-Rahmah', ar: 'جبل الرحمة' }, new THREE.Vector3(0, 28, -60)]];
  },
  muzdalifah: (g) => {
    hill(g, -50, -40, 18, 12);
    hill(g, 40, -60, 22, 16);
    return [[{ bn: 'কংকর সংগ্রহ করুন', en: 'Collect pebbles', ar: 'التقط الحصى' }, new THREE.Vector3(0, 3, -4)]];
  },
  masa,
  makkah: makkahCity,
  haram: makkahCity,
  miqat: () => [],
};


// Steps where the trainee arrives already wearing Ihram.
const IN_IHRAM = new Set(['halq-umrah', 'arafah', 'muzdalifah', 'qurbani', 'halq-hajj']);
const PEBBLES_NEEDED = 7;

export function create({ engine, hud, t, step, onComplete }) {
  const group = new THREE.Group();
  const night = step.place === 'muzdalifah';
  const env = environment(group, { sky: night ? 0x0b1026 : COLORS.sky, night });
  const hemi = group.children.find((o) => o.isHemisphereLight);
  const labels = (BUILDERS[step.place] || (() => []))(group);
  labels.push([PLACES[step.place], new THREE.Vector3(0, 6, 8)]);
  labels.forEach(([txt, pos]) => {
    const l = makeLabel(t(txt), { size: 1.6 });
    l.position.copy(pos);
    group.add(l);
  });
  let stars = null;
  if (night) {
    stars = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute(Array.from({ length: 1500 }, (_, i) => (i % 3 === 1 ? 60 + Math.random() * 150 : (Math.random() - 0.5) * 600)), 3)
      ),
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, transparent: true })
    );
    group.add(stars);
  }

  const player = makePerson({ ihram: IN_IHRAM.has(step.id), clothes: 0x2563eb });
  group.add(player);
  const bubble = makeLabel('لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ', { size: 0.9, color: '#065f46' });
  bubble.position.y = 2.6;
  bubble.visible = false;
  player.add(bubble);

  engine.scene.background = env.sky;
  engine.scene.fog = new THREE.Fog(env.sky, 100, 400);
  engine.controls.target.set(0, 0, 0);
  engine.camera.position.set(14, 9, 18);

  // ── sky animation (sunset at Arafah, dawn at Muzdalifah) ──
  let skyAnim = null;
  function animateSky(colors, seconds, sunY, light, then) {
    const from = env.sky.clone();
    const startY = env.sun.position.y;
    const startI = env.sun.intensity;
    let k = 0;
    skyAnim = (dt) => {
      k = Math.min(1, k + dt / seconds);
      const seg = k * (colors.length - 1);
      const i = Math.min(Math.floor(seg), colors.length - 2);
      const a = i === 0 ? from : new THREE.Color(colors[i]);
      env.sky.copy(a).lerp(new THREE.Color(colors[i + 1]), seg - i);
      engine.scene.fog.color.copy(env.sky);
      env.sun.position.y = THREE.MathUtils.lerp(startY, sunY, k);
      env.sun.intensity = THREE.MathUtils.lerp(startI, light, k);
      if (hemi) hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, light * 0.6 + 0.3, k);
      if (stars) stars.material.opacity = 1 - k;
      if (k >= 1) {
        skyAnim = null;
        then();
      }
    };
  }

  // ── pebbles at Muzdalifah ──
  const pebbles = [];
  let collecting = null;
  if (step.interaction.tasks?.includes('collect-pebbles')) {
    const geo = new THREE.IcosahedronGeometry(0.2, 0);
    for (let i = 0; i < 24; i++) {
      const p = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x78716c, emissive: 0x000000 }));
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 12;
      p.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r);
      group.add(p);
      pebbles.push(p);
    }
  }

  // ── task sequence ──
  const tasks = step.interaction.tasks || [];
  const duaIndex = (id) => step.duas.findIndex((d) => d.id === id);
  const effects = {
    'ihram-clothes': (done) => (player.setIhram(true), done()),
    niyyah: (done) => (hud.highlightDua(Math.max(0, duaIndex('niyyah-hajj'))), done()),
    talbiyah: (done) => ((bubble.visible = true), hud.highlightDua(Math.max(0, duaIndex('talbiyah'))), done()),
    'dua-qiblah': (done) => (hud.highlightDua(0), done()),
    'change-clothes': (done) => ((bubble.visible = false), player.setIhram(false), done()),
    haircut: (done) => (hud.toast('✂️'), done()),
    'wait-sunset': (done) => animateSky([0xf59e0b, 0xea580c, 0x1e1b4b], 5, 3, 0.4, done),
    'fajr-dua': (done) => animateSky([0x1e1b4b, 0xfca5a5, 0xbfe3f5], 4, 60, 1.8, done),
    'collect-pebbles': (done) => {
      collecting = { n: 0, done };
      pebbles.forEach((p) => p.material.emissive.set(0x854d0e));
      hud.setCounter(`🪨 ${hud.num(0)} / ${hud.num(PEBBLES_NEEDED)}`);
      hud.hint(t({ bn: 'জ্বলজ্বলে কংকরগুলোর উপর দিয়ে হাঁটুন, ৭টি কুড়িয়ে নিন।', en: 'Walk over the glowing pebbles to pick up 7.', ar: 'امشِ فوق الحصى المضيئة لالتقاط ٧ حصيات.' }));
      hud.setAutoWalk((on) => (state.auto = on));
    },
  };
  const state = { idx: 0, busy: false, auto: false, done: !tasks.length };

  const label = (id) => t(`task_${id}`);
  const refresh = () =>
    hud.setTasks(
      tasks.map((id, i) => ({ id, label: label(id), done: i < state.idx, active: i === state.idx && !state.busy })),
      (id) => {
        if (tasks[state.idx] !== id || state.busy) return;
        state.busy = true;
        refresh();
        (effects[id] || ((done) => done()))(() => {
          state.busy = false;
          state.idx++;
          refresh();
          if (state.idx >= tasks.length) {
            state.done = true;
            hud.setCounter('');
            hud.hint(t({ bn: 'এই ধাপ সম্পন্ন! "সম্পন্ন · পরের ধাপ" চাপুন।', en: 'Step complete! Press "Done · Next step".', ar: 'اكتملت الخطوة! اضغط "تم · الخطوة التالية".' }));
            onComplete();
          } else hud.hint(label(tasks[state.idx]));
        });
      }
    );
  refresh();
  hud.setCounter('');
  hud.hint(tasks.length ? label(tasks[0]) : t('sceneSoon'));
  if (!tasks.length) onComplete();

  return {
    group,
    update(dt) {
      skyAnim?.(dt);
      let moved = walk(engine, player, dt, 6);
      if (collecting) {
        const left = pebbles.filter((p) => p.visible);
        if (!moved && state.auto && left.length) {
          const nearest = left.reduce((a, b) => (a.position.distanceTo(player.position) < b.position.distanceTo(player.position) ? a : b));
          walkTo(player, nearest.position, dt, undefined, 0.1);
        }
        for (const p of left) {
          if (p.position.distanceTo(new THREE.Vector3(player.position.x, 0.2, player.position.z)) < 1.1) {
            p.visible = false;
            collecting.n++;
            hud.setCounter(`🪨 ${hud.num(collecting.n)} / ${hud.num(PEBBLES_NEEDED)}`);
            if (collecting.n >= PEBBLES_NEEDED) {
              const finish = collecting.done;
              collecting = null;
              hud.setAutoWalk(null);
              hud.toast(t({ bn: '৭টি কংকর সংগ্রহ হয়েছে ✓', en: '7 pebbles collected ✓', ar: 'تم جمع ٧ حصيات ✓' }));
              finish();
              break;
            }
          }
        }
      }
      player.position.clampLength(0, 120);
      engine.follow(player.position);
      bubble.position.y = 2.6 + Math.sin(performance.now() / 400) * 0.08;
    },
    dispose() {
      hud.setTasks([]);
      hud.setAutoWalk(null);
      disposeGroup(group);
    },
  };
}
