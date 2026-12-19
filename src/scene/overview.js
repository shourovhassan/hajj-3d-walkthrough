import * as THREE from 'three';
import { mat, environment, makePerson, makeLabel, walk, disposeGroup, COLORS } from './common.js';
import { PLACES } from '../data/tamattu-steps.js';

/*
 * Simple look-around scene for steps whose interactive scene is not built yet.
 * Shows a few recognizable props per place so the trainee can relate it to real life.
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
    const pebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 0), mat(0x57534e), 300);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 300; i++) pebbles.setMatrixAt(i, m4.makeTranslation((Math.random() - 0.5) * 30, 0.1, (Math.random() - 0.5) * 30));
    g.add(pebbles);
    return [[{ bn: 'কংকর সংগ্রহ করুন', en: 'Collect pebbles', ar: 'التقط الحصى' }, new THREE.Vector3(0, 3, -4)]];
  },
  masa,
  makkah: makkahCity,
  haram: makkahCity,
  miqat: () => [],
};

export function create({ engine, hud, t, step }) {
  const group = new THREE.Group();
  const night = step.place === 'muzdalifah';
  const env = environment(group, { sky: night ? 0x0b1026 : COLORS.sky, night });
  const labels = (BUILDERS[step.place] || (() => []))(group);
  labels.push([PLACES[step.place], new THREE.Vector3(0, 6, 8)]);
  labels.forEach(([txt, pos]) => {
    const l = makeLabel(t(txt), { size: 1.6 });
    l.position.copy(pos);
    group.add(l);
  });
  if (night) {
    const stars = new THREE.Points(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute(Array.from({ length: 1500 }, (_, i) => (i % 3 === 1 ? 60 + Math.random() * 150 : (Math.random() - 0.5) * 600)), 3)
      ),
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.8 })
    );
    group.add(stars);
  }

  const IN_IHRAM = new Set(['sai-umrah', 'halq-umrah', 'ihram-hajj', 'arafah', 'muzdalifah', 'rami-aqabah', 'qurbani']);
  const player = makePerson({ ihram: IN_IHRAM.has(step.id) });
  group.add(player);

  engine.scene.background = env.sky;
  engine.scene.fog = new THREE.Fog(env.sky, 100, 400);
  engine.controls.target.set(0, 0, 0);
  engine.camera.position.set(18, 12, 22);
  hud.setCounter('');
  hud.hint(t('sceneSoon'));

  return {
    group,
    update(dt) {
      walk(engine, player, dt, 6);
      player.position.clampLength(0, 120);
      engine.follow(player.position);
    },
    dispose: () => disposeGroup(group),
  };
}
