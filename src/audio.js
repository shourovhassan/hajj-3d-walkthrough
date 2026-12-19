// Audio for duas and the spoken step guide.
//
// 1. Recorded files win: put `public/audio/duas/<dua id>.mp3` (Arabic recitation) and
//    `public/audio/duas/<dua id>.<lang>.mp3` (meaning in bn/en) and they are used automatically.
// 2. Otherwise the browser's own text-to-speech is used (Edge/Chrome have Arabic, Bangla and
//    English voices; quality depends on the device).

const LOCALES = { ar: ['ar-SA', 'ar'], bn: ['bn-BD', 'bn-IN', 'bn'], en: ['en-US', 'en-GB', 'en'] };
const hasTTS = 'speechSynthesis' in window;
let voices = [];
let current = null; // { audio?: HTMLAudioElement, onEnd }
const listeners = new Set();

function loadVoices() {
  if (!hasTTS) return;
  voices = speechSynthesis.getVoices();
  listeners.forEach((fn) => fn());
}
if (hasTTS) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

/** Called when the list of voices changes (it loads late in Chrome). */
export const onVoicesChanged = (fn) => listeners.add(fn);

/** Best available voice for a language, preferring natural/online voices. */
function voiceFor(lang) {
  const prefixes = LOCALES[lang] || [lang];
  for (const p of prefixes) {
    const matches = voices.filter((v) => v.lang.toLowerCase().startsWith(p.toLowerCase()));
    if (matches.length) {
      return matches.find((v) => /natural|online|google/i.test(v.name)) || matches[0];
    }
  }
  return null;
}

export const canSpeak = (lang) => hasTTS && Boolean(voiceFor(lang));

export function stop() {
  if (hasTTS) speechSynthesis.cancel();
  if (current?.audio) current.audio.pause();
  const prev = current;
  current = null;
  prev?.onEnd?.();
}

/** Speak a list of text chunks in a language. Resolves when finished or stopped. */
function speakTTS(chunks, lang, rate) {
  return new Promise((resolve) => {
    if (!hasTTS) return resolve(false);
    const voice = voiceFor(lang);
    const list = chunks.filter(Boolean);
    let i = 0;
    const next = () => {
      if (current?.token !== token) return resolve(false);
      if (i >= list.length) return resolve(true);
      const u = new SpeechSynthesisUtterance(list[i++]);
      u.lang = voice?.lang || LOCALES[lang]?.[0] || lang;
      if (voice) u.voice = voice;
      u.rate = rate;
      u.onend = next;
      u.onerror = () => resolve(false);
      speechSynthesis.speak(u);
    };
    const token = {};
    current.token = token;
    next();
  });
}

function playFile(url) {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    current.audio = audio;
    audio.onended = () => resolve('ok');
    audio.onerror = () => resolve('missing');
    audio.play().catch(() => resolve('missing'));
  });
}

const base = import.meta.env.BASE_URL || './';

/**
 * Play one thing at a time. `parts` is a list of { file?, text, lang, rate? }: each part plays its
 * recorded file if it exists, otherwise it is spoken with text-to-speech.
 * `onEnd` runs when everything finished or was stopped.
 */
export async function play(parts, onEnd) {
  stop();
  current = { onEnd };
  const me = current;
  for (const part of parts) {
    if (current !== me) return;
    let result = 'missing';
    if (part.file && location.protocol !== 'file:') result = await playFile(base + part.file);
    if (current !== me) return;
    if (result === 'missing') await speakTTS(Array.isArray(part.text) ? part.text : [part.text], part.lang, part.rate ?? 0.9);
  }
  if (current === me) {
    current = null;
    onEnd?.();
  }
}

/** Arabic recitation of a dua (slow), then optionally its meaning in `lang`. */
export function duaParts(dua, lang, { meaning = true } = {}) {
  const parts = [{ file: `audio/duas/${dua.id}.mp3`, text: dua.arabic, lang: 'ar', rate: 0.75 }];
  if (meaning && lang !== 'ar') parts.push({ file: `audio/duas/${dua.id}.${lang}.mp3`, text: dua.meaning[lang], lang });
  return parts;
}
