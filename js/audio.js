// Moteur sonore : piano échantillonné, batterie synthétisée, horloge « entendue ».
import { state } from './store.js';

const SAMPLE_NOTES = [47, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84];

let ctx = null;
let master = null;
let last = null; // dernier maillon avant les haut-parleurs
let noiseBuffer = null;
let pianoLoading = null;
const piano = new Map(); // note MIDI -> { buffer, start }

export function audio() {
  if (!ctx) {
    // iPhone : joue le son même si l'interrupteur silencieux est activé.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* non pris en charge */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;
    master = ctx.createGain();
    master.gain.value = 0.85;
    // Le compresseur laisse passer les attaques très brèves : au-dessus de 0,7, on arrondit au lieu de saturer.
    const half = ctx.createGain(), round = ctx.createWaveShaper();
    half.gain.value = 0.5; // la courbe couvre ainsi de -2 à 2
    round.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 2, a = Math.abs(x); return a <= 0.7 ? x : Math.sign(x) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); });
    master.connect(limiter).connect(half).connect(round).connect(ctx.destination);
    last = round;

    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

// Le son complet de l'application, pour l'enregistrer.
export const output = () => { audio(); return last; };

export async function audioReady() {
  const c = audio();
  if (c.state !== 'running') await Promise.race([c.resume(), wait(800)]).catch(() => {});
  return c;
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = () => audio().currentTime;

// Écart entre l'horloge du son et celle de l'écran. Les téléphones la donnent par à-coups :
// on garde la médiane des deux dernières secondes, pour que les mesures ne tremblent pas.
let lags = [], source = '';
function skew() {
  const c = audio(), p = performance.now() / 1000, plain = c.currentTime - (c.outputLatency || c.baseLatency || 0) - p;
  const ts = c.getOutputTimestamp?.(), exact = ts?.performanceTime && ts.contextTime ? ts.contextTime - ts.performanceTime / 1000 : null;
  const good = exact !== null && Math.abs(exact - plain) < 0.6, v = good ? exact : plain, from = good ? 'exact' : 'plain';
  // Autre source, pause du son ou changement de sortie : l'ancienne mesure ne vaut plus rien.
  if (from !== source || (lags.length && Math.abs(v - lags.at(-1).v) > 0.2)) lags = [];
  source = from;
  lags = lags.filter((x) => p - x.p < 2);
  if (!lags.length || p - lags.at(-1).p > 0.03) lags.push({ p, v });
  const sorted = lags.map((x) => x.v).sort((x, y) => x - y);
  return sorted[sorted.length >> 1];
}
// Instant de la partition que l'appareil dit faire entendre au moment perfMs. Sert au calibrage seulement.
export const heardAt = (perfMs) => perfMs / 1000 + skew();
// Instant que l'on entend vraiment, retard mesuré compris. Frappes, lumières et partition passent toutes par ici.
export const heard = (perfMs) => heardAt(perfMs) - state.offset;

export function latencyMs() {
  const c = audio();
  return Math.round(((c.baseLatency || 0) + (c.outputLatency || 0)) * 1000);
}

/* ---------- Piano ---------- */

export function loadPiano() {
  if (!pianoLoading) {
    const c = audio();
    pianoLoading = Promise.all(SAMPLE_NOTES.map(async (note) => {
      try {
        const res = await fetch(`samples/p${note}.mp3`);
        if (!res.ok) throw new Error(res.status);
        const bytes = await res.arrayBuffer();
        const buffer = await new Promise((ok, ko) => c.decodeAudioData(bytes, ok, ko));
        piano.set(note, { buffer, start: attackStart(buffer) });
      } catch (e) {
        console.warn('Son de piano indisponible', note, e);
      }
    })).then(() => {
      if (piano.size < SAMPLE_NOTES.length) pianoLoading = null; // nouvel essai plus tard
    });
  }
  return pianoLoading;
}

// Le MP3 ajoute un court silence au début : on le saute pour une réponse immédiate.
function attackStart(buffer) {
  const d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    if (Math.abs(d[i]) > 0.012) return Math.max(0, i / buffer.sampleRate - 0.002);
  }
  return 0;
}

// Corde pincée : le frottement du doigt précède la note, on part de la note elle-même.
function pluckStart(buffer) {
  const d = buffer.getChannelData(0).subarray(0, buffer.sampleRate);
  let top = 0;
  for (const v of d) top = Math.max(top, Math.abs(v));
  return Math.max(0, d.findIndex((v) => Math.abs(v) > top * 0.2) / buffer.sampleRate - 0.004);
}

export function playNote(midi, { when = 0, velocity = 0.8, duration = null } = {}) {
  const c = audio();
  const t = Math.max(when, c.currentTime);
  const out = c.createGain();
  out.gain.setValueAtTime(velocity * 0.7, t);
  out.connect(master);

  let sources;
  let near = null;
  for (const n of piano.keys()) if (near === null || Math.abs(n - midi) < Math.abs(near - midi)) near = n;

  if (near !== null) {
    const { buffer, start } = piano.get(near);
    const s = c.createBufferSource();
    s.buffer = buffer;
    s.playbackRate.value = 2 ** ((midi - near) / 12);
    s.connect(out);
    s.start(t, start);
    sources = [s];
  } else {
    // Secours tant que les sons ne sont pas chargés.
    const freq = 440 * 2 ** ((midi - 69) / 12);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(velocity * 0.35, t + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0005, t + 2.2);
    sources = [1, 2].map((h) => {
      const o = c.createOscillator();
      o.type = h === 1 ? 'triangle' : 'sine';
      o.frequency.value = freq * h;
      const g = c.createGain();
      g.gain.value = h === 1 ? 1 : 0.25;
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 2.3);
      return o;
    });
  }

  const stop = (at = c.currentTime) => {
    const e = Math.max(at, t + 0.03);
    out.gain.setTargetAtTime(0, e, 0.07);
    for (const s of sources) { try { s.stop(e + 0.5); } catch { /* déjà arrêté */ } }
  };
  if (duration !== null) stop(t + duration);
  return stop;
}

/* ---------- Orchestre ---------- */

// Notes enregistrées : [note MIDI, écart de justesse en cents], corrigé à la lecture.
const ORCHESTRA = {
  clar: [[52, -12], [59, -2], [65, 0], [72, 6]],
  cor: [[48, 6], [55, 4], [62, 8], [69, 6]],
  flute: [[60, 0], [67, 10], [74, 14], [81, 30]],
  trompette: [[55, -14], [62, 6], [69, 4], [76, 18]],
  xylo: [[67, 8], [74, 12], [81, 8]],
  violon: [[55, 0], [62, 6], [69, 6], [76, 8], [81, 4]],
  cello: [[36, 8], [43, 6], [50, 6], [57, 4], [62, 14]],
};
const orchestra = {}; // instrument -> [{ note, cents, buffer, start }]
let orchestraLoading = null;
let hall = null;

// Sortie commune : volume et brillance du chef, puis un peu de salle.
function hallBus() {
  if (hall) return hall;
  const c = audio();
  const gain = c.createGain(), tone = c.createBiquadFilter(), room = c.createConvolver(), wet = c.createGain(), trim = c.createGain();
  tone.type = 'lowpass';
  tone.frequency.value = 16000;
  const n = Math.round(c.sampleRate * 1.4), ir = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
  room.buffer = ir;
  wet.gain.value = 0.22;
  trim.gain.value = 0.75; // marge : un tutti joué fort ne doit pas saturer
  gain.connect(tone).connect(trim).connect(master);
  tone.connect(room).connect(wet).connect(trim);
  return (hall = { gain, tone });
}
// v : 1 = normal, 0 = très doux. Jouer doux assombrit aussi le son.
export function orchestraLevel(v) {
  if (!hall) { if (v === 1) return; hallBus(); }
  const t = ctx.currentTime;
  hall.gain.gain.setTargetAtTime(v < 1 ? 0.12 + 0.88 * v * v : 1 + (v - 1) * 0.35, t, 0.08);
  hall.tone.frequency.setTargetAtTime(Math.min(16000, 1500 + 14500 * v), t, 0.08);
}
export const orchestraPending = () => orchestraLoading;
export function loadOrchestra() {
  if (!orchestraLoading) {
    const c = audio();
    let missing = 0;
    orchestraLoading = Promise.all(Object.entries(ORCHESTRA).flatMap(([k, list]) => list.map(async ([note, cents]) => {
      if (orchestra[k]?.some((s) => s.note === note)) return;
      try {
        const res = await fetch(`samples/orc/${k}${note}.mp3`);
        if (!res.ok) throw new Error(res.status);
        const bytes = await res.arrayBuffer();
        const buffer = await new Promise((ok, ko) => c.decodeAudioData(bytes, ok, ko));
        (orchestra[k] ||= []).push({ note, cents, buffer, start: attackStart(buffer) });
      } catch (e) { missing++; console.warn('Son d’instrument indisponible', k, note, e); }
    }))).then(() => { if (missing) orchestraLoading = null; }); // nouvel essai plus tard
  }
  return orchestraLoading;
}
/* ---------- Guitare et basse ---------- */

// Notes pincées : elles s'éteignent seules. [note MIDI, écart en cents].
const PLUCKED = { guitare: [[40, -2], [45, 2], [50, 6], [55, 4], [59, 14], [64, 0], [69, 4], [74, 10]], basse: [[28, 0], [33, 2], [38, -2]] };
const plucked = {};
let pluckedLoading = null;
export const stringsPending = () => pluckedLoading;
export function loadStrings() {
  if (!pluckedLoading) {
    const c = audio();
    let missing = 0;
    pluckedLoading = Promise.all(Object.entries(PLUCKED).flatMap(([k, list]) => list.map(async ([note, cents]) => {
      if (plucked[k]?.some((s) => s.note === note)) return;
      try {
        const res = await fetch(`samples/gtr/${k}${note}.mp3`);
        if (!res.ok) throw new Error(res.status);
        const bytes = await res.arrayBuffer();
        const buffer = await new Promise((ok, ko) => c.decodeAudioData(bytes, ok, ko));
        (plucked[k] ||= []).push({ note, cents, buffer, start: pluckStart(buffer) });
      } catch (e) { missing++; console.warn('Son de corde indisponible', k, note, e); }
    }))).then(() => { if (missing) pluckedLoading = null; });
  }
  return pluckedLoading;
}
export function playString(k, midi, { when = 0, velocity = 0.8, duration = null } = {}) {
  const near = plucked[k]?.reduce((a, b) => (Math.abs(b.note - midi) < Math.abs(a.note - midi) ? b : a));
  if (!near) return playNote(midi, { when, velocity, duration }); // secours tant que les sons chargent
  const c = audio(), t = Math.max(when, c.currentTime), g = c.createGain(), s = c.createBufferSource();
  s.buffer = near.buffer;
  s.playbackRate.value = 2 ** ((midi - near.note) / 12 - near.cents / 1200);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(velocity * (k === 'basse' ? 0.95 : 0.8), t + 0.003);
  s.connect(g).connect(master);
  s.start(t, near.start);
  const stop = (at = c.currentTime) => { g.gain.setTargetAtTime(0, Math.max(at, t + 0.02), 0.05); try { s.stop(Math.max(at, t) + 0.4); } catch { /* déjà arrêté */ } };
  if (duration !== null) stop(t + duration);
  return stop;
}

// Sons de l'atelier : « son0 » à « son4 » se jouent comme des instruments.
let custom = null;
export const onCustom = (f) => { custom = f; };

// Joue une note d'instrument et renvoie de quoi l'arrêter. Les timbales sont calculées.
export function playInstrument(k, midi, { when = 0, duration = 1, velocity = 0.8 } = {}) {
  if (/^son\d$/.test(k)) { const S = custom?.(k); if (S) return playPatch(S, midi, { when, duration, level: velocity / 0.8 }); }
  const c = audio();
  const t = Math.max(when, c.currentTime);
  const g = c.createGain();
  const hz = 440 * 2 ** ((midi - 69) / 12);
  let s, end;
  g.connect(hallBus().gain);
  if (k === 'timb') {
    s = c.createOscillator();
    s.frequency.setValueAtTime(hz * 1.06, t);
    s.frequency.exponentialRampToValueAtTime(hz, t + 0.06);
    g.gain.setValueAtTime(velocity, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    end = t + 0.85;
    s.connect(g); s.start(t); s.stop(end);
  } else {
    const list = orchestra[k];
    const near = list?.reduce((a, b) => (Math.abs(b.note - midi) < Math.abs(a.note - midi) ? b : a));
    const struck = k === 'xylo';
    end = t + (struck ? 0.9 : Math.max(0.06, duration * 0.97));
    if (near) { s = c.createBufferSource(); s.buffer = near.buffer; s.playbackRate.value = 2 ** ((midi - near.note) / 12 - near.cents / 1200); }
    else { s = c.createOscillator(); s.type = 'triangle'; s.frequency.value = hz; velocity *= 0.35; } // secours si le son manque
    g.gain.setValueAtTime(struck ? velocity : 0.0001, t);
    if (!struck) { g.gain.linearRampToValueAtTime(velocity, t + 0.025); g.gain.setValueAtTime(velocity, end - 0.02); }
    g.gain.setTargetAtTime(0, end, 0.05);
    s.connect(g);
    if (near) s.start(t, near.start); else s.start(t);
    s.stop(end + 0.4);
  }
  return () => {
    const at = c.currentTime;
    if (at > end) return;
    g.gain.cancelScheduledValues(at);
    g.gain.setTargetAtTime(0, at, 0.03);
    try { s.stop(at + 0.25); } catch { /* déjà arrêté */ }
  };
}

// Son tenu, pour le chant. Il peut glisser vers une autre note.
export function playTone(midi, { when = 0, duration = 1, to = midi, volume = 0.3 } = {}) {
  const c = audio();
  const t = Math.max(when, c.currentTime);
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const g = c.createGain();
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(hz(midi), t);
  if (to !== midi) o.frequency.exponentialRampToValueAtTime(hz(to), t + duration);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.04);
  g.gain.setTargetAtTime(0, t + Math.max(0.05, duration - 0.06), 0.03);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + duration + 0.2);
  return () => { try { o.stop(); } catch { /* déjà arrêté */ } };
}

// Son de synthèse filtré, pour les parties de l'orchestre.
export function playSynth(midi, { when = 0, duration = 0.5, type = 'sine', volume = 0.2, cut = 5000, attack = 0.005 } = {}) {
  const c = audio();
  const t = Math.max(when, c.currentTime);
  const o = c.createOscillator();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  f.type = 'lowpass';
  f.frequency.value = cut;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + attack);
  g.gain.setTargetAtTime(0, t + Math.max(attack, duration * 0.6), duration * 0.2);
  o.connect(f).connect(g).connect(master);
  o.start(t);
  o.stop(t + duration * 2 + 0.2);
}

/* ---------- Synthétiseur de l'atelier du son ---------- */

export const WAVES = ['sine', 'triangle', 'sawtooth', 'square'];
// Réglages de 0 à 1, convertis en grandeurs réelles.
export const cutHz = (v) => 110 * 2 ** (v * 6.4);
export const attackS = (v) => 0.004 + v * v * 1.4;
export const releaseS = (v) => 0.04 + v * v * 2.4;

// S : voix de créature { h, p, t } ou son complet { onde, filtre, reso, att, main, rel, vib, echo }.
// Sans durée, le son tient jusqu'à l'appel de la fonction renvoyée.
export function playPatch(S, midi, { when = 0, duration = null, level = 1 } = {}) {
  const c = audio();
  const t = Math.max(when, c.currentTime + 0.005);
  const voice = 'h' in S;
  const hz = 440 * 2 ** ((midi - 69) / 12);
  const vol = 0.24 * level, a = voice ? 0.04 : attackS(S.att), r = voice ? 0.12 : releaseS(S.rel), keep = voice ? 1 : S.main;
  const f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
  f.type = 'lowpass';
  lfo.frequency.value = voice ? 5 + S.t * 6 : 5.5;
  depth.gain.value = voice ? S.t * S.t * 420 : S.vib * 90; // en cents
  lfo.connect(depth);
  const waves = voice ? [['sine', 1.3 * (1 - S.p * 0.7)], ['sawtooth', S.p * 0.8]] : [[WAVES[S.onde], [1.3, 1.25, 0.75, 0.6][S.onde]]];
  const sources = [lfo, ...waves.map(([type, part]) => {
    const o = c.createOscillator(), n = c.createGain();
    o.type = type; o.frequency.value = hz; n.gain.value = part;
    depth.connect(o.detune);
    o.connect(n).connect(f);
    return o;
  })];
  f.frequency.value = voice ? Math.min(9000, hz * (3 + 11 * S.p)) : cutHz(S.filtre);
  if (!voice) f.Q.value = S.reso * 18;
  const top = duration === null ? a : Math.min(a, duration); // une note plus courte que l'attaque n'atteint pas le volume
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol * (top / a), t + top);
  if (top === a) g.gain.setTargetAtTime(vol * keep, t + a, 0.18);
  f.connect(g).connect(master);
  let echo = null;
  if (!voice && S.echo > 0.02) {
    const d = c.createDelay(1), back = c.createGain();
    echo = c.createGain();
    d.delayTime.value = 0.29; back.gain.value = 0.2 + S.echo * 0.4; echo.gain.value = S.echo * 0.8;
    g.connect(d); d.connect(back).connect(d); d.connect(echo).connect(master);
  }
  sources.forEach((s) => s.start(t));
  const end = (at) => {
    g.gain.setTargetAtTime(0, at, r / 3);
    sources.forEach((s) => s.stop(at + r * 2.5 + 0.2));
    if (echo) setTimeout(() => echo.disconnect(), (at - c.currentTime + r * 2.5 + 4) * 1000);
  };
  if (duration !== null) end(t + duration);
  let done = false;
  return (cut = false) => {
    if (done) return;
    done = true;
    const at = c.currentTime;
    const v = g.gain.value;
    g.gain.cancelScheduledValues(at);
    g.gain.setValueAtTime(v, at);
    if (cut || duration !== null) { g.gain.setTargetAtTime(0, at, 0.03); sources.forEach((s) => s.stop(at + 0.3)); if (echo) echo.gain.setTargetAtTime(0, at, 0.03); } else end(at);
  };
}

/* ---------- Micro ---------- */

const session = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* non pris en charge */ } };

// Ouvre le micro sans les traitements prévus pour la parole : ils déforment la voix chantée.
export async function openMic() {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Micro non pris en charge', 'NotSupportedError');
  audio();
  session('play-and-record');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    const c = await audioReady();
    const source = c.createMediaStreamSource(stream);
    const analyser = c.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser); // jamais relié à la sortie : la voix n'est pas rejouée
    return { source, analyser, rate: c.sampleRate, close() { source.disconnect(); stream.getTracks().forEach((t) => t.stop()); session('playback'); } };
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    session('playback');
    throw e;
  }
}

/* ---------- Batterie ---------- */

function env(t, peak, decay) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
  g.connect(master);
  return g;
}

function noise(t, { peak, decay, type = 'highpass', freq, q = 0.7 }) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = env(t, peak, decay);
  s.connect(f).connect(g);
  s.start(t, Math.random() * 0.5);
  s.stop(t + decay + 0.05);
  return g;
}

function tone(t, { peak, decay, from, to = from, sweep = 0.08, type = 'sine' }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + sweep);
  o.connect(env(t, peak, decay));
  o.start(t);
  o.stop(t + decay + 0.05);
}

function metal(t, peak, decay) {
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 6500;
  const g = env(t, peak, decay);
  f.connect(g);
  for (const freq of [317, 466, 571, 845, 1171, 1493]) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq * 1.4;
    o.connect(f);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
  return g;
}

let openHat = null;
const DRUMS = {
  kick(t, v) { tone(t, { peak: 1.1 * v, decay: 0.42, from: 165, to: 48, sweep: 0.09 }); noise(t, { peak: 0.25 * v, decay: 0.02, type: 'lowpass', freq: 3000 }); },
  snare(t, v) { tone(t, { peak: 0.55 * v, decay: 0.14, from: 230, to: 175 }); noise(t, { peak: 0.6 * v, decay: 0.2, freq: 1600 }); },
  hat(t, v) { choke(t); metal(t, 0.13 * v, 0.06); noise(t, { peak: 0.22 * v, decay: 0.05, freq: 8000 }); },
  open(t, v) { choke(t); openHat = [metal(t, 0.13 * v, 0.55), noise(t, { peak: 0.2 * v, decay: 0.5, freq: 7500 })]; },
  tom(t, v) { tone(t, { peak: 0.85 * v, decay: 0.34, from: 235, to: 150 }); },
  floor(t, v) { tone(t, { peak: 0.95 * v, decay: 0.5, from: 140, to: 82 }); },
  crash(t, v) { metal(t, 0.12 * v, 1.5); noise(t, { peak: 0.36 * v, decay: 1.4, freq: 4500 }); },
  clap(t, v) { for (const d of [0, 0.012, 0.025]) noise(t + d, { peak: 0.5 * v, decay: d === 0.025 ? 0.16 : 0.02, type: 'bandpass', freq: 1500, q: 1.1 }); },
  wood(t, v) { tone(t, { peak: 0.7 * v, decay: 0.07, from: 900, to: 760, type: 'triangle' }); },
  tick(t, v) { tone(t, { peak: 0.3 * v, decay: 0.04, from: 1500 }); },
  tock(t, v) { tone(t, { peak: 0.42 * v, decay: 0.05, from: 2200 }); },
};

function choke(t) {
  if (!openHat) return;
  for (const g of openHat) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.012); }
  openHat = null;
}

export function playDrum(name, when = 0, velocity = 0.9) {
  const c = audio();
  DRUMS[name](Math.max(when, c.currentTime), velocity);
}

/* ---------- Séquenceur ---------- */

// Joue des événements { t, play(t) } triés, programmés un peu à l'avance.
export function schedule(events) {
  const queue = [...events].sort((a, b) => a.t - b.t);
  const pump = () => {
    const limit = audio().currentTime + 0.2;
    while (queue.length && queue[0].t < limit) { const e = queue.shift(); e.play(e.t); }
    if (!queue.length) clearInterval(id);
  };
  const id = setInterval(pump, 40);
  pump();
  return () => { clearInterval(id); queue.length = 0; };
}
