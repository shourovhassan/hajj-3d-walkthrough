import * as THREE from 'three';
import { COLORS, mat, environment, makePerson, makeLabel, walk, walkTo, disposeGroup, SPEED_MULT } from './common.js';

/*
 * Mas'a: the covered walkway between Safa (z = -L) and Marwah (z = +L).
 * Safa -> Marwah is lap 1, Marwah -> Safa is lap 2, ... lap 7 ends at Marwah.
 * Between the two green lights men jog lightly (raml); everyone else walks.
 */
const L = 60; // half length of the walkway
const W = 20; // width
const GREEN = [-15, 15];
const REACH = 6; // how close to a hill counts as arriving

export function create({ engine, hud, t, step, onComplete }) {
  const group = new THREE.Group();
  const env = environment(group, { ground: COLORS.stone });

  // marble floor, side walls, arches overhead
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.3, 2 * L + 20), mat(COLORS.marble, { roughness: 0.35 }));
  floor.position.y = 0.15;
  floor.receiveShadow = true;
  group.add(floor);
  for (const x of [-W / 2 - 0.5, W / 2 + 0.5]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 12, 2 * L + 20), mat(COLORS.stone));
    wall.position.set(x, 6, 0);
    wall.receiveShadow = true;
    group.add(wall);
  }
  const archGeo = new THREE.TorusGeometry(W / 2, 0.4, 6, 24, Math.PI);
  for (let z = -L; z <= L; z += 10) {
    const arch = new THREE.Mesh(archGeo, mat(COLORS.marble));
    arch.position.set(0, 11, z);
    group.add(arch);
  }
  // middle divider: lane toward Marwah (x > 0) and toward Safa (x < 0)
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 2 * L - 10), mat(COLORS.stone));
  divider.position.y = 0.8;
  group.add(divider);

  // hills
  const hill = (z, label) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6, 0), mat(0x8b7d6b, { flatShading: true }));
    rock.scale.set(1.4, 0.6, 1);
    rock.position.set(0, 1.5, z + Math.sign(z) * 6);
    rock.castShadow = true;
    const l = makeLabel(label, { size: 1.6 });
    l.position.set(0, 8, z + Math.sign(z) * 4);
    group.add(rock, l);
  };
  hill(-L, t({ bn: 'সাফা', en: 'Safa', ar: 'الصفا' }));
  hill(L, t({ bn: 'মারওয়া', en: 'Marwah', ar: 'المروة' }));

  // green light zone
  for (const z of GREEN) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(W, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: COLORS.green }));
    bar.position.set(0, 10, z);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.4), new THREE.MeshBasicMaterial({ color: COLORS.green }));
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.32, z);
    group.add(bar, strip);
  }
  const zone = new THREE.Mesh(
    new THREE.PlaneGeometry(W, GREEN[1] - GREEN[0]),
    new THREE.MeshBasicMaterial({ color: COLORS.green, transparent: true, opacity: 0.12 })
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.y = 0.31;
  group.add(zone);
  const zl = makeLabel(t({ bn: 'সবুজ বাতি', en: 'Green lights', ar: 'العلمان الأخضران' }), { size: 1.1 });
  zl.position.set(0, 12.5, 0);
  group.add(zl);

  // crowd in both lanes
  const N = 90;
  const crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.3, 0.9, 4, 8).translate(0, 0.9, 0), mat(0xffffff), N);
  const palette = [0xffffff, 0xffffff, 0xf3f4f6, 0x1f2937, 0x6b7280, 0x0f766e];
  const agents = Array.from({ length: N }, (_, i) => {
    crowd.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    const dir = i % 2 ? 1 : -1;
    return { dir, x: dir * (1.5 + Math.random() * (W / 2 - 2.5)), z: (Math.random() * 2 - 1) * L, v: 1 + Math.random() * 0.6 };
  });
  group.add(crowd);
  const m4 = new THREE.Matrix4();

  const player = makePerson({ ihram: step.phase === 'umrah' });
  player.position.set(4, 0.3, -L + 2);
  group.add(player);

  engine.scene.background = env.sky;
  engine.scene.fog = new THREE.Fog(env.sky, 90, 300);
  engine.controls.target.copy(player.position);
  engine.camera.position.copy(player.position).add(new THREE.Vector3(2, 14, -12));

  const total = step.interaction.laps || 7;
  const state = { laps: 0, auto: false, done: false };
  const goal = () => (state.laps % 2 === 0 ? L : -L); // even laps done -> head to Marwah
  const counter = () => `${t({ bn: 'সাঈ', en: "Sa'i", ar: 'الشوط' })} ${hud.num(Math.min(state.laps + 1, total))} / ${hud.num(total)}`;
  const towardText = () =>
    goal() > 0
      ? t({ bn: 'মারওয়ার দিকে হাঁটুন', en: 'Walk toward Marwah', ar: 'امشِ نحو المروة' })
      : t({ bn: 'সাফার দিকে ফিরে যান', en: 'Walk back toward Safa', ar: 'ارجع نحو الصفا' });

  hud.setCounter(counter());
  hud.hint(t({ bn: 'সাফায় কাবার দিকে মুখ করে দোয়া করুন, তারপর মারওয়ার দিকে হাঁটুন।', en: 'On Safa, face the Kaaba and make dua, then walk toward Marwah.', ar: 'على الصفا استقبل الكعبة وادعُ، ثم امشِ نحو المروة.' }));
  hud.highlightDua(0);
  hud.setAutoWalk((on) => (state.auto = on));

  return {
    group,
    update(dt) {
      agents.forEach((a, i) => {
        a.z += a.dir * a.v * (Math.abs(a.z) < 15 ? 1.6 : 1) * dt;
        if (Math.abs(a.z) > L) a.z = -a.dir * L;
        crowd.setMatrixAt(i, m4.makeTranslation(a.x, 0.3, a.z));
      });
      crowd.instanceMatrix.needsUpdate = true;

      const inGreen = player.position.z > GREEN[0] && player.position.z < GREEN[1];
      let moved = walk(engine, player, dt, inGreen ? 6.5 : 4.5);
      if (!moved && state.auto && !state.done) {
        const lane = goal() > 0 ? 4 : -4;
        walkTo(player, new THREE.Vector3(lane, 0, goal() - Math.sign(goal()) * 2), dt, (inGreen ? 6 : 4) * SPEED_MULT);
        moved = true;
      }
      player.position.x = THREE.MathUtils.clamp(player.position.x, -W / 2 + 0.8, W / 2 - 0.8);
      player.position.z = THREE.MathUtils.clamp(player.position.z, -L - 2, L + 2);
      engine.follow(player.position);
      if (!moved || state.done) return;

      if (Math.abs(player.position.z - goal()) < REACH) {
        state.laps++;
        if (state.laps >= total) {
          state.done = true;
          hud.setCounter(`✓ ${hud.num(total)} / ${hud.num(total)}`);
          hud.hint(t({ bn: '৭ বার সম্পন্ন, মারওয়াতে সাঈ শেষ!', en: "7 laps complete. Sa'i ends at Marwah!", ar: 'اكتمل السعي عند المروة!' }));
          hud.setAutoWalk(null);
          onComplete();
          return;
        }
        hud.toast(`${goal() < 0 ? t({ bn: 'মারওয়া', en: 'Marwah', ar: 'المروة' }) : t({ bn: 'সাফা', en: 'Safa', ar: 'الصفا' })} ✓ (${hud.num(state.laps)})`);
        hud.setCounter(counter());
      }
      if (inGreen) hud.hint(t({ bn: 'সবুজ বাতির মাঝে: পুরুষরা হালকা দৌড়ান, নারীরা স্বাভাবিক হাঁটুন।', en: 'Between the green lights: men jog lightly, women walk normally.', ar: 'بين العلمين: يسعى الرجل سعيًا شديدًا، وتمشي المرأة.' }));
      else hud.hint(towardText());
    },
    dispose() {
      hud.setAutoWalk(null);
      disposeGroup(group);
    },
  };
}
