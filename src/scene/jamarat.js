import * as THREE from 'three';
import { COLORS, mat, environment, makePerson, makeLabel, walk, walkTo, throwPebble, disposeGroup } from './common.js';

/*
 * Jamarat bridge in Mina. Three pillars (walls) in a line, from Makkah side outward:
 * big (al-'Aqabah) is last when coming from Mina's camps; trainees walk small -> middle -> big.
 * step.interaction.targets: e.g. ['big'] on the 10th, ['small','middle','big'] on the Days of Tashreeq.
 */
const JAMARAT = {
  small: { z: -45, s: 1, label: { bn: 'ছোট জামারা', en: 'Small Jamrah', ar: 'الجمرة الصغرى' } },
  middle: { z: 0, s: 1.15, label: { bn: 'মধ্যম জামারা', en: 'Middle Jamrah', ar: 'الجمرة الوسطى' } },
  big: { z: 45, s: 1.3, label: { bn: 'বড় জামারা (আকাবা)', en: "Big Jamrah ('Aqabah)", ar: 'جمرة العقبة' } },
};
const THROW_RANGE = 11;
const PER_JAMRAH = 7;

export function create({ engine, hud, t, step, onComplete }) {
  const group = new THREE.Group();
  const env = environment(group, { ground: COLORS.stone });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 140), mat(COLORS.marble, { roughness: 0.5 }));
  deck.position.y = 0.2;
  deck.receiveShadow = true;
  group.add(deck);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(34, 0.6, 140), mat(COLORS.stone));
  roof.position.y = 16;
  group.add(roof);
  for (let z = -65; z <= 65; z += 13) {
    for (const x of [-16, 16]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 16, 10), mat(COLORS.stone));
      col.position.set(x, 8, z);
      col.castShadow = true;
      group.add(col);
    }
  }

  const pillars = {};
  for (const [id, j] of Object.entries(JAMARAT)) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(6 * j.s, 6.4 * j.s, 1.2, 32, 1, true), mat(0x9ca3af, { side: THREE.DoubleSide }));
    basin.position.set(0, 0.8, j.z);
    const basinFloor = new THREE.Mesh(new THREE.CircleGeometry(6 * j.s, 32), mat(0x6b7280));
    basinFloor.rotation.x = -Math.PI / 2;
    basinFloor.position.set(0, 0.45, j.z);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(9 * j.s, 12, 1.4), mat(0x78716c));
    wall.position.set(0, 6.4, j.z);
    wall.castShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(THROW_RANGE - 0.4, THROW_RANGE, 64), new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0.7 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.45, j.z);
    ring.visible = false;
    const label = makeLabel(t(j.label), { size: 1.4 });
    label.position.set(0, 14, j.z);
    group.add(basin, basinFloor, wall, ring, label);
    pillars[id] = { ...j, ring, center: new THREE.Vector3(0, 1, j.z) };
  }

  const player = makePerson({ ihram: step.id === 'rami-aqabah' });
  const targets = step.interaction.targets || ['big'];
  player.position.set(8, 0.4, pillars[targets[0]].z - 22);
  group.add(player);

  engine.scene.background = env.sky;
  engine.scene.fog = new THREE.Fog(env.sky, 90, 300);
  engine.controls.target.copy(player.position);
  engine.camera.position.copy(player.position).add(new THREE.Vector3(14, 10, -12));

  const state = { ti: 0, thrown: 0, flying: [], auto: false, done: false, lastHint: '' };
  const current = () => pillars[targets[state.ti]];
  const showRing = () => Object.values(pillars).forEach((p) => (p.ring.visible = p === current()));
  showRing();

  const counter = () =>
    `${t(current().label)}: ${hud.num(state.thrown)} / ${hud.num(PER_JAMRAH)}` +
    (targets.length > 1 ? `  (${hud.num(state.ti + 1)}/${hud.num(targets.length)})` : '');

  function throwOne() {
    if (state.done) return;
    const target = current();
    const near = Object.values(pillars).find((p) => player.position.distanceTo(p.center) < THROW_RANGE + 1);
    if (!near) {
      hud.toast(t({ bn: 'সোনালি বৃত্তের ভেতরে যান', en: 'Get inside the gold circle first', ar: 'ادخل الدائرة الذهبية أولًا' }));
      return;
    }
    if (near !== target) {
      hud.hint(t({ bn: '⚠ ভুল জামারা! ক্রম: ছোট → মধ্যম → বড়।', en: '⚠ Wrong Jamrah! Order: small → middle → big.', ar: '⚠ جمرة خاطئة! الترتيب: الصغرى ثم الوسطى ثم العقبة.' }), 'warn');
      return;
    }
    state.thrown++;
    hud.toast(`${t({ bn: 'আল্লাহু আকবার', en: 'Allahu Akbar', ar: 'الله أكبر' })} (${hud.num(state.thrown)})`);
    const from = player.position.clone().setY(1.7);
    const to = target.center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 2));
    state.flying.push(throwPebble(group, from, to));
    if (state.thrown >= PER_JAMRAH) {
      state.thrown = 0;
      const finished = targets[state.ti];
      state.ti++;
      if (state.ti >= targets.length) {
        state.done = true;
        hud.setCounter(`✓ ${hud.num(targets.length * PER_JAMRAH)} / ${hud.num(targets.length * PER_JAMRAH)}`);
        hud.hint(t({ bn: 'কংকর নিক্ষেপ সম্পন্ন!', en: 'Stoning complete!', ar: 'تم الرمي!' }));
        hud.setTasks([]);
        hud.setAutoWalk(null);
        onComplete();
        return;
      }
      showRing();
      if (finished !== 'big')
        hud.hint(t({ bn: 'একটু সরে কিবলামুখী হয়ে দোয়া করুন, তারপর পরের জামারায় যান।', en: 'Step aside, face the Qiblah and make dua, then go to the next Jamrah.', ar: 'تقدّم قليلًا واستقبل القبلة وادعُ، ثم إلى الجمرة التالية.' }));
    }
    hud.setCounter(counter());
  }

  hud.setCounter(counter());
  hud.hint(t({ bn: 'সোনালি বৃত্তে যান, তারপর "কংকর মারুন" চাপুন (বা Space)।', en: 'Walk into the gold circle, then press "Throw pebble" (or Space).', ar: 'ادخل الدائرة الذهبية ثم اضغط "ارمِ حصاة" (أو المسافة).' }));
  hud.setTasks([{ id: 'throw', label: t({ bn: '🪨 কংকর মারুন', en: '🪨 Throw pebble', ar: '🪨 ارمِ حصاة' }), active: true }], throwOne);
  hud.setAutoWalk((on) => (state.auto = on));
  const onKey = (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      throwOne();
    }
  };
  addEventListener('keydown', onKey);

  let autoCooldown = 0;
  return {
    group,
    update(dt) {
      state.flying = state.flying.filter((f) => f(dt));
      let moved = walk(engine, player, dt);
      if (!moved && state.auto && !state.done) {
        const p = current();
        const spot = new THREE.Vector3(6, 0, p.z - 8);
        if (walkTo(player, spot, dt)) {
          autoCooldown -= dt;
          if (autoCooldown <= 0) {
            throwOne();
            autoCooldown = 0.6;
          }
        }
        moved = true;
      }
      player.position.x = THREE.MathUtils.clamp(player.position.x, -15, 15);
      player.position.z = THREE.MathUtils.clamp(player.position.z, -68, 68);
      // keep out of the basins
      for (const p of Object.values(pillars)) {
        const d = new THREE.Vector2(player.position.x, player.position.z - p.z);
        const min = 6.6 * p.s;
        if (d.length() < min) {
          d.setLength(min);
          player.position.x = d.x;
          player.position.z = p.z + d.y;
        }
      }
      engine.follow(player.position);
    },
    dispose() {
      removeEventListener('keydown', onKey);
      hud.setAutoWalk(null);
      hud.setTasks([]);
      disposeGroup(group);
    },
  };
}
