import * as THREE from 'three';
import { COLORS, mat, environment, makePerson, makeLabel, walk, disposeGroup } from './common.js';

/*
 * Miqat: stylized desert mosque where pilgrims change into Ihram.
 * The trainee completes the tasks from step.interaction.tasks in order using the
 * task buttons in the HUD (ghusl -> ihram clothes -> niyyah -> talbiyah).
 */

function palm(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 6, 8), mat(0x8b6b3f));
  trunk.position.y = 3;
  g.add(trunk);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.2, 4), mat(0x3f8f3f));
    leaf.position.y = 6;
    leaf.rotation.set(Math.PI / 2.6, (i / 6) * Math.PI * 2, 0, 'YXZ');
    leaf.translateY(1.4);
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

function mosque() {
  const g = new THREE.Group();
  const hall = new THREE.Mesh(new THREE.BoxGeometry(24, 7, 16), mat(COLORS.marble));
  hall.position.y = 3.5;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x9fd3c7));
  dome.position.y = 7;
  const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 22, 10), mat(COLORS.marble));
  minaret.position.set(14, 11, -6);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3, 10), mat(0x9fd3c7));
  cap.position.set(14, 23.5, -6);
  const door = new THREE.Mesh(new THREE.BoxGeometry(4, 4.5, 0.3), mat(0x7c5a35));
  door.position.set(0, 2.25, 8.1);
  g.add(hall, dome, minaret, cap, door);
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return g;
}

function bus(x, z, color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(10, 3.2, 2.8), mat(color));
  body.position.y = 2;
  const win = new THREE.Mesh(new THREE.BoxGeometry(9, 1, 2.85), mat(0x334155));
  win.position.y = 2.6;
  g.add(body, win);
  for (const [wx, wz] of [[-3.3, 1.4], [3.3, 1.4], [-3.3, -1.4], [3.3, -1.4]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 14), mat(0x111111));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.55, wz);
    g.add(wheel);
  }
  g.position.set(x, 0, z);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

export function create({ engine, hud, t, step, onComplete }) {
  const group = new THREE.Group();
  const env = environment(group);
  const m = mosque();
  m.position.set(0, 0, -14);
  group.add(m);
  group.add(bus(-20, 8, 0x16a34a), bus(-20, 14, 0xf59e0b));
  [[-16, -6], [16, -4], [20, 10], [-28, -14], [26, -18]].forEach(([x, z]) => group.add(palm(x, z)));
  const label = makeLabel(t({ bn: 'মিকাত মসজিদ', en: 'Miqat Mosque', ar: 'مسجد الميقات' }), { size: 1.6 });
  label.position.set(0, 14, -14);
  group.add(label);

  const player = makePerson({ ihram: false, clothes: 0x2563eb });
  player.position.set(0, 0, 4);
  player.rotation.y = Math.PI;
  group.add(player);

  // water / sparkle effect for ghusl
  const sparkle = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 240 }, () => (Math.random() - 0.5) * 1.6), 3)),
    new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.12, transparent: true, opacity: 0 })
  );
  sparkle.position.y = 1.2;
  player.add(sparkle);

  const bubble = makeLabel('لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ', { size: 0.9, color: '#065f46' });
  bubble.position.y = 2.6;
  bubble.visible = false;
  player.add(bubble);

  engine.scene.background = env.sky;
  engine.scene.fog = new THREE.Fog(env.sky, 80, 300);
  engine.controls.target.copy(player.position);
  engine.camera.position.set(9, 6, 14);

  const tasks = step.interaction.tasks;
  let idx = 0;
  let sparkleT = 0;

  const actions = {
    ghusl: () => (sparkleT = 2),
    'ihram-clothes': () => player.setIhram(true),
    niyyah: () => hud.highlightDua(0),
    talbiyah: () => {
      bubble.visible = true;
      hud.highlightDua(1);
    },
  };

  const refresh = () =>
    hud.setTasks(
      tasks.map((id, i) => ({ id, label: t(`task_${id}`), done: i < idx, active: i === idx })),
      (id) => {
        if (tasks[idx] !== id) return;
        actions[id]?.();
        idx++;
        refresh();
        if (idx >= tasks.length) {
          hud.hint(t('ihramDone'));
          onComplete();
        } else hud.hint(t(`task_${tasks[idx]}`));
      }
    );
  refresh();
  hud.setCounter('');
  hud.hint(t(`task_${tasks[0]}`));

  return {
    group,
    update(dt) {
      walk(engine, player, dt, 4);
      player.position.clampLength(0, 40);
      if (player.position.z < -4.5 && Math.abs(player.position.x) < 13) player.position.z = -4.5; // mosque wall
      engine.follow(player.position);
      if (sparkleT > 0) {
        sparkleT -= dt;
        sparkle.material.opacity = Math.min(1, sparkleT);
        sparkle.rotation.y += dt * 3;
      }
      bubble.position.y = 2.6 + Math.sin(performance.now() / 400) * 0.08;
    },
    dispose() {
      hud.setTasks([]);
      disposeGroup(group);
    },
  };
}
