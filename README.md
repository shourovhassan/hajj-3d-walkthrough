# Hajj 3D Walkthrough (হজ প্রশিক্ষণ ৩D)

An interactive, stylized 3D pre-training for **Hajj al-Tamattu**: trainees walk through every step
(order, place, day, ruling, duas) virtually before going to Hajj.

- Browser first (Three.js + Vite). WebXR for Meta Quest 3 is prepared: open with `?xr=1`.
- Languages: বাংলা, English, العربية (RTL). Duas show Arabic, transliteration and meaning.
- MVP content, **not yet reviewed by a scholar**.

## Run

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # static site in dist/
npm run build:single   # one self-contained HTML in dist-single/
```

Controls: W A S D / arrow keys or the on-screen pad; drag to rotate the camera. "Auto-walk" walks the
Tawaf for you. URL options: `?speed=5` (faster auto-walk), `?xr=1` (VR button).

## What is playable now

| # | Step | 3D |
|---|------|----|
| 1 | Ihram for Umrah at the Miqat: ghusl → Ihram clothes → niyyah → Talbiyah | ✅ interactive |
| 2 | Tawaf of Umrah: start at the Black Stone line, 7 counter-clockwise rounds, wrong-way warning, Yemeni-corner dua hint | ✅ interactive |
| 3 | 2 rakah behind Maqam Ibrahim | ✅ interactive |
| 4–14 | Sa'i, haircut, Hajj Ihram, Mina, Arafah, Muzdalifah, Jamarat, Qurbani, Tawaf al-Ifadah, Tashreeq, Farewell Tawaf | look-around scene + full guide text |

Tawaf al-Ifadah and the Farewell Tawaf reuse the Tawaf scene.

## Structure

```
src/
  data/tamattu-steps.js   the whole Tamattu flow as data (steps, places, rulings, duas; bn/en/ar)
  i18n/index.js           UI strings, language switch, RTL, localized numbers
  scene/engine.js         renderer, third-person camera, input, WebXR hook
  scene/common.js         shared props: sky/ground, stylized person, text labels, walking
  scene/miqat.js          Ihram scene
  scene/tawaf.js          Masjid al-Haram / Mataf, Tawaf round counting, Maqam Ibrahim
  scene/overview.js       simple scenes for steps not yet interactive
  main.js                 UI: step list, step panel, HUD, progress (saved in localStorage)
```

### Adding a step scene

1. Create `src/scene/<name>.js` exporting `create({ engine, hud, t, step, onComplete })` that returns
   `{ group, update(dt), dispose() }`. Call `onComplete()` when the trainee has done the step.
2. Register it in `SCENES` in `src/main.js` and set `scene: '<name>'` on the step in `tamattu-steps.js`.

### Adding a language

Add the code to `LANGS` in `src/i18n/index.js` (and to `RTL_LANGS` if needed), then add that key to every
`{ bn, en, ar }` object in `src/i18n` and `src/data`.

## Roadmap

- Interactive Sa'i (Safa ↔ Marwah with green-light zone), Jamarat stoning, Arafah, Muzdalifah pebbles
- Ihram restrictions quiz, recorded Arabic audio for duas
- Qiran and Ifrad flows (reuse the same step data format)
- WebXR / Meta Quest 3: controllers + teleport locomotion
