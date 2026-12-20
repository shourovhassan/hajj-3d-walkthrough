import './style.css';
import { Engine } from './scene/engine.js';
import * as tawafScene from './scene/tawaf.js';
import * as miqatScene from './scene/miqat.js';
import * as overviewScene from './scene/overview.js';
import * as saiScene from './scene/sai.js';
import * as jamaratScene from './scene/jamarat.js';
import { TAMATTU_STEPS, PLACES, RULINGS } from './data/tamattu-steps.js';
import { LANGS, t, num, setLang, getLang, onLangChange, store } from './i18n/index.js';

const SCENES = { tawaf: tawafScene, miqat: miqatScene, sai: saiScene, jamarat: jamaratScene, station: overviewScene };
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, children = []) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const STORE_KEY = 'hajj-tamattu-progress';
const done = new Set(JSON.parse(store.get(STORE_KEY) || '[]'));
const saveProgress = () => store.set(STORE_KEY, JSON.stringify([...done]));

let current = Math.max(0, TAMATTU_STEPS.findIndex((s) => !done.has(s.id)));
let sceneComplete = false;

/* ───────── HUD: the API scenes use to talk to the UI ───────── */
let toastTimer;
let autoWalkCb = null;
const autoBtn = $('auto-walk');
autoBtn.addEventListener('click', () => {
  const on = autoBtn.getAttribute('aria-pressed') !== 'true';
  autoBtn.setAttribute('aria-pressed', on);
  autoBtn.textContent = on ? t('stop') : t('autoWalk');
  autoWalkCb?.(on);
});

const hud = {
  num,
  hint(text, kind = '') {
    const h = $('hud-hint');
    if (h.textContent !== text) h.textContent = text;
    h.className = `hud-hint ${kind}`;
  },
  setCounter(text) {
    $('hud-counter').textContent = text;
  },
  toast(text) {
    const n = $('hud-toast');
    n.textContent = text;
    n.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => n.classList.remove('show'), 2200);
  },
  /** cb(on:boolean) or null to hide the button */
  setAutoWalk(cb) {
    autoWalkCb = cb;
    autoBtn.hidden = !cb;
    autoBtn.setAttribute('aria-pressed', 'false');
    autoBtn.textContent = t('autoWalk');
  },
  setTasks(tasks, onClick) {
    $('hud-tasks').replaceChildren(
      ...tasks.map((task) =>
        el('button', {
          className: task.done ? 'done' : task.active ? 'active' : '',
          textContent: (task.done ? '✓ ' : '') + task.label,
          disabled: !task.active,
          onclick: () => onClick(task.id),
        })
      )
    );
  },
  highlightDua(i) {
    document.querySelectorAll('.dua').forEach((d, j) => d.classList.toggle('highlight', i === j));
    document.querySelectorAll('.dua')[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
};

/* ───────── on-screen movement pad (touch & mouse) ───────── */
const engine = new Engine($('stage'));
if (new URLSearchParams(location.search).has('debug')) window.__engine = engine; // perf checks from the console
document.querySelectorAll('#pad button').forEach((b) => {
  const key = b.dataset.key;
  const on = (e) => {
    e.preventDefault();
    engine.virtualKeys.add(key);
  };
  const off = () => engine.virtualKeys.delete(key);
  b.addEventListener('pointerdown', on);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, off));
});

/* ───────── rendering ───────── */
function renderHeader() {
  document.title = t('appTitle');
  $('app-title').textContent = t('appTitle');
  $('app-sub').textContent = t('tamattu');
  $('controls-help').textContent = t('controls');
  $('lang-switch').replaceChildren(
    ...LANGS.map((l) => {
      const b = el('button', { textContent: l.label, onclick: () => setLang(l.code) });
      b.setAttribute('aria-pressed', String(l.code === getLang()));
      return b;
    })
  );
  $('progress-fill').style.width = `${(done.size / TAMATTU_STEPS.length) * 100}%`;
  $('progress-text').textContent = `${t('progress')}: ${num(done.size)}/${num(TAMATTU_STEPS.length)}`;
}

function dayLabel(step) {
  return step.day ? `${num(step.day)} ${t('day')}` : step.phase === 'umrah' ? t('anyDay') : '';
}

function renderSteps() {
  const list = [];
  ['umrah', 'hajj'].forEach((phase) => {
    list.push(el('h3', { textContent: t(phase) }));
    TAMATTU_STEPS.forEach((s, i) => {
      if (s.phase !== phase) return;
      const btn = el('button', { className: `step-item ${done.has(s.id) ? 'done' : ''}`, onclick: () => goTo(i) }, [
        el('span', { className: 'dot', textContent: done.has(s.id) ? '✓' : num(i + 1) }),
        el('span', {}, [t(s.title), el('span', { className: 'meta', textContent: [t(PLACES[s.place]), dayLabel(s)].filter(Boolean).join(' · ') })]),
      ]);
      if (s.scene) btn.append(el('span', { className: 'tag3d', textContent: '3D' }));
      if (i === current) btn.setAttribute('aria-current', 'step');
      list.push(btn);
    });
  });
  $('steps').replaceChildren(...list);
}

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ar-SA';
  u.rate = 0.8;
  speechSynthesis.speak(u);
}

function renderPanel() {
  const s = TAMATTU_STEPS[current];
  const interactive = Boolean(s.scene);
  const canFinish = !interactive || sceneComplete || done.has(s.id);
  const children = [
    el('div', { className: 'badges' }, [
      el('span', { className: `badge ${s.ruling}`, textContent: t(RULINGS[s.ruling]) }),
      el('span', { className: 'badge', textContent: t(PLACES[s.place]) }),
      ...(dayLabel(s) ? [el('span', { className: 'badge', textContent: dayLabel(s) })] : []),
    ]),
    el('h2', { textContent: `${num(current + 1)}. ${t(s.title)}` }),
    el('p', { className: 'summary', textContent: t(s.summary) }),
    el('h4', { textContent: t('howTo') }),
    el('ol', {}, t(s.instructions).map((line) => el('li', { textContent: line }))),
  ];
  if (s.duas.length) {
    children.push(el('h4', { textContent: t('duas') }));
    s.duas.forEach((d) =>
      children.push(
        el('div', { className: 'dua' }, [
          el('div', { className: 'ar', textContent: d.arabic }),
          ...(getLang() === 'ar' ? [] : [el('div', { className: 'tr', textContent: d.translit })]),
          el('div', { className: 'mn', textContent: t(d.meaning) }),
          el('button', { textContent: t('play'), onclick: () => speak(d.arabic) }),
        ])
      )
    );
  }
  const finish = el('button', {
    className: 'btn-primary',
    textContent: current === TAMATTU_STEPS.length - 1 ? t('done') : `${t('done')}  ·  ${t('next')}`,
    disabled: !canFinish,
    onclick: () => {
      done.add(s.id);
      saveProgress();
      if (current < TAMATTU_STEPS.length - 1) goTo(current + 1);
      else renderAll();
    },
  });
  children.push(
    el('div', { className: 'actions' }, [
      el('button', { className: 'btn-ghost', textContent: t('prev'), disabled: current === 0, onclick: () => goTo(current - 1) }),
      finish,
    ]),
    el('p', { className: 'disclaimer', textContent: t('disclaimer') })
  );
  $('panel').replaceChildren(...children);
}

function renderAll() {
  renderHeader();
  renderSteps();
  renderPanel();
}

function loadScene() {
  const step = TAMATTU_STEPS[current];
  sceneComplete = false;
  hud.setTasks([]);
  hud.setAutoWalk(null);
  engine.load(SCENES[step.scene] || overviewScene, {
    hud,
    t,
    step,
    onComplete: () => {
      sceneComplete = true;
      hud.toast(t('completed') + ' ✓');
      renderPanel();
    },
  });
}

function goTo(i) {
  current = Math.max(0, Math.min(TAMATTU_STEPS.length - 1, i));
  sceneComplete = false;
  renderAll();
  loadScene();
  $('panel').scrollTop = 0;
}

onLangChange(() => goTo(current));
setLang(getLang()); // applies lang/dir and triggers first render
