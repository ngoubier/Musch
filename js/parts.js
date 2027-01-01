// Éléments partagés par les leçons et les exercices : clavier, portée, suites de sons.
import { h } from './ui.js';
import { isBlack, noteName, noteClass } from './notes.js';
import { audioReady, loadOrchestra, loadPiano, orchestraPending, stringsPending, playNote, now, heard, schedule } from './audio.js';

/* ---------- Suites de sons, interrompues quand on quitte l'écran ---------- */
let cancel = null;
let ringing = [];
export function silence() {
  cancel?.();
  cancel = null;
  for (const stop of ringing) stop();
  ringing = [];
}
// events : [délai en secondes, fonction(instant)]
export async function run(events) {
  silence();
  await Promise.all([audioReady(), loadPiano(), orchestraPending(), stringsPending()]);
  silence();
  const t0 = now() + 0.08;
  cancel = schedule(events.map(([d, play]) => ({ t: t0 + d, play: (t) => { const s = play(t); if (typeof s === 'function') ringing.push(s); } })));
  return t0;
}
// Lecture suivie à l'écran : onpos reçoit ce qu'on entend, au moment où on l'entend.
export function player() {
  let token = 0, timers = [], tick = 0, ends = [];
  const ready = () => Promise.all([audioReady(), loadPiano(), loadOrchestra()]);
  const quiet = () => { token++; timers.forEach(clearTimeout); clearInterval(tick); ends.forEach(([, stop]) => stop()); timers = []; ends = []; silence(); };
  const later = (me, f, t) => { timers.push(setTimeout(() => { if (me === token) f(); }, Math.max(0, (t - heard(performance.now())) * 1000))); };
  loadOrchestra();
  return {
    quiet,
    async hit(...sounds) { quiet(); const me = token; await ready(); if (me === token) run(sounds.flat()); },
    // make(mark) donne les sons ; onpos reçoit -1 à la fin.
    async play(make, length, onpos) {
      quiet();
      const me = token;
      await ready();
      if (me === token) run([...make((i, t) => { later(me, () => onpos(i), t); }), [length, (t) => { later(me, () => onpos(-1), t); }]]);
    },
    // bar(n) est relu à chaque mesure : on peut changer la musique pendant l'écoute.
    async loop(bar, length, onpos) {
      quiet();
      const me = token;
      await ready();
      if (me !== token) return;
      let n = 0, t = now() + 0.1;
      const pump = () => {
        const c = now();
        if (t < c - 0.3) t = c + 0.05;
        while (t < c + 0.25) { const i = n++; for (const [d, f] of bar(i)) { const stop = f(t + d); if (typeof stop === 'function') ends.push([t + length + 1, stop]); } later(me, () => onpos(i), t); t += length; }
        ends = ends.filter(([end]) => end > c);
      };
      tick = setInterval(pump, 40);
      pump();
    },
  };
}
export const N = (m, d = 0, dur = 0.8, velocity = 0.8) => [d, (t) => playNote(m, { when: t, duration: dur, velocity })];
export const chordAt = (ms, d = 0, dur = 1.7) => ms.map((m) => N(m, d, dur, 0.6));
export const melody = (ms, gap = 0.45) => ms.map((m, i) => N(m, i * gap, gap * 1.15));

/* ---------- Clavier ---------- */
export function miniKeyboard(lo, hi, onpress) {
  const whites = [];
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
  const board = h('div', { class: 'keyboard mini', role: 'group', 'aria-label': 'Clavier' });
  board.style.setProperty('--n', whites.length);
  board.keys = new Map();
  for (let m = lo; m <= hi; m++) {
    const press = () => {
      playNote(m, { duration: 0.9 });
      el.classList.add('down');
      setTimeout(() => el.classList.remove('down'), 220);
      onpress?.(m);
    };
    const el = h('div', {
      class: `key ${isBlack(m) ? 'black' : 'white'} ${noteClass(m)}`, 'data-midi': m, role: 'button', tabindex: 0, 'aria-label': noteName(m),
      onpointerdown: (e) => { e.preventDefault(); press(); },
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } },
    }, !isBlack(m) && h('span', { class: 'label' }, noteName(m)));
    if (isBlack(m)) el.style.setProperty('--i', whites.indexOf(m - 1) + 1);
    board.keys.set(m, el);
    board.append(el);
  }
  board.mark = (ms) => { for (const [m, el] of board.keys) el.classList.toggle('mark', ms.includes(m)); };
  return board;
}

/* ---------- Portée en clé de sol ----------
   Une note = { d, acc } : d compte les notes blanches depuis le do central (0), acc vaut -1, 0 ou 1. */
export const midiOf = ({ d, acc = 0 }) => 60 + [0, 2, 4, 5, 7, 9, 11][((d % 7) + 7) % 7] + 12 * Math.floor(d / 7) + acc;
const yOf = (d) => 90 - (d - 2) * 6;
// Dessin de la clé tiré de Noto Music (licence OFL).
export const CLEF = 'M12.8 25.8Q12.1 23.3 11.7 20.8Q11.3 18.2 11.3 15.6Q11.3 13.3 11.6 11.3Q11.9 9.3 12.5 7.6Q13.1 5.7 14.1 4.0Q15.1 2.2 16.3 1.1Q17.4 0.0 18.3 0.0Q19.4 0.0 21.5 4.1Q22.5 6.2 23.0 8.6Q23.5 11.1 23.5 13.8Q23.5 17.3 22.6 20.7Q21.6 24.1 19.9 27.1Q18.1 30.1 15.6 32.4L17.3 40.5Q18.0 40.4 18.5 40.4Q19.0 40.4 19.3 40.4Q22.2 40.4 24.5 42.0Q26.9 43.7 28.3 46.4Q29.6 49.1 29.6 52.4Q29.6 56.1 27.7 59.1Q25.8 62.1 22.0 63.5Q22.2 64.3 23.4 70.4Q23.7 71.8 23.8 72.7Q24.0 73.5 24.0 74.2Q24.1 74.8 24.1 75.6Q24.1 78.0 22.9 80.0Q21.7 81.9 19.7 82.9Q17.7 84.0 15.2 84.0Q12.7 84.0 10.7 83.1Q8.8 82.1 7.7 80.4Q6.5 78.8 6.5 76.6Q6.5 74.3 7.8 72.7Q9.1 71.1 11.5 71.1Q13.5 71.1 14.8 72.6Q16.1 74.1 16.1 76.1Q16.1 77.9 14.9 79.2Q13.7 80.5 11.7 80.5H11.3Q12.5 82.4 15.2 82.4Q18.6 82.4 20.5 80.2Q22.4 78.0 22.4 74.6Q22.4 73.8 22.2 72.4Q22.0 71.1 21.5 69.1Q21.0 67.2 20.7 65.9Q20.5 64.6 20.4 64.1Q18.7 64.6 16.5 64.6Q12.3 64.6 8.3 62.2Q4.5 59.8 2.2 55.8Q0.0 51.8 0.0 47.2Q0.0 42.8 2.0 39.0Q4.0 35.2 6.9 32.0Q9.8 28.8 12.8 25.8ZM14.1 24.6Q15.2 24.1 16.5 22.5Q17.8 20.9 18.9 18.9Q20.1 16.8 20.8 14.8Q21.5 12.7 21.5 11.1Q21.5 9.3 21.0 8.3Q20.5 7.3 19.2 7.3Q18.0 7.3 16.9 8.3Q15.8 9.4 15.0 11.2Q14.1 12.9 13.6 15.1Q13.1 17.3 13.1 19.6Q13.1 21.1 13.5 22.4Q13.8 23.7 14.1 24.6ZM21.6 62.0Q26.3 60.0 26.3 53.7Q26.3 51.6 25.3 49.9Q24.2 48.2 22.4 47.1Q20.6 46.1 18.4 46.1ZM16.9 46.3Q15.6 46.6 14.4 47.6Q13.2 48.5 12.5 49.8Q11.8 51.2 11.8 52.7Q11.8 53.9 12.5 55.2Q13.1 56.5 14.0 57.2Q14.6 57.8 15.3 58.1Q16.0 58.4 16.0 58.7Q16.0 58.9 15.5 59.0Q13.7 58.6 12.2 57.4Q10.7 56.2 9.9 54.4Q9.0 52.7 9.0 50.8Q9.0 48.7 9.9 46.8Q10.7 44.8 12.2 43.3Q13.8 41.7 15.7 40.9L14.3 33.6Q8.7 38.2 6.0 42.6Q3.4 46.9 3.4 51.3Q3.4 54.4 5.0 57.1Q6.7 59.8 9.6 61.5Q12.4 63.2 16.0 63.2Q17.0 63.2 18.0 63.0Q19.0 62.8 20.1 62.5Z';
export const FCLEF = 'M0.0 37.7Q8.1 32.4 11.5 29.1Q13.9 26.8 15.7 23.8Q17.5 20.9 18.5 17.7Q19.5 14.4 19.5 11.2Q19.5 8.3 18.7 6.1Q17.8 3.9 16.2 2.7Q14.5 1.4 12.2 1.4Q11.3 1.4 10.4 1.6Q9.5 1.8 8.4 2.2Q6.4 3.0 5.2 4.2Q4.1 5.4 4.1 6.5Q4.1 7.0 4.5 7.2Q4.9 7.4 5.2 7.4Q5.7 7.4 6.5 7.2Q6.8 7.1 7.1 7.0Q7.4 7.0 7.8 7.0Q9.6 7.0 10.8 8.1Q11.9 9.2 11.9 11.0Q11.9 12.7 10.5 14.0Q9.0 15.2 7.0 15.2Q4.7 15.2 3.0 13.7Q1.3 12.2 1.3 9.8Q1.3 7.0 2.9 4.8Q4.5 2.5 7.2 1.3Q9.9 0.0 13.3 0.0Q17.0 0.0 19.9 1.6Q22.8 3.2 24.5 6.0Q26.2 8.8 26.2 12.3Q26.2 16.9 23.7 21.1Q22.4 23.3 20.7 25.3Q19.0 27.2 16.4 29.2Q13.9 31.2 10.0 33.6Q6.1 35.9 0.3 38.8ZM30.9 4.4Q32.0 4.4 32.8 5.2Q33.6 6.0 33.6 7.1Q33.6 8.2 32.8 8.9Q32.0 9.7 30.9 9.7Q29.8 9.7 29.0 8.9Q28.2 8.2 28.2 7.1Q28.2 6.0 29.0 5.2Q29.8 4.4 30.9 4.4ZM30.9 15.1Q32.0 15.1 32.8 15.9Q33.6 16.6 33.6 17.8Q33.6 18.9 32.8 19.6Q32.0 20.4 30.9 20.4Q29.8 20.4 29.0 19.6Q28.2 18.9 28.2 17.8Q28.2 16.6 29.0 15.9Q29.8 15.1 30.9 15.1Z';
// clef 'fa' : le do central se lit au-dessus de la portée, douze degrés plus haut qu'en clé de sol.
const SHARPS = [10, 7, 11, 8, 5, 9, 6], FLATS = [6, 9, 5, 8, 4, 7, 3];
const sharpAt = (x, y) => `<path d="M${x - 24} ${y - 11}v24M${x - 18} ${y - 13}v24M${x - 28} ${y - 2}l14-4M${x - 28} ${y + 6}l14-4" stroke="currentColor" stroke-width="2" fill="none"/>`;
const flatAt = (x, y) => `<path d="M${x - 24} ${y - 19}v25c7-3 11-7 10-11-1-4-7-3-10 1" stroke="currentColor" stroke-width="2" fill="none"/>`;
// key : nombre de dièses, ou de bémols s'il est négatif.
export function staff(notes, { colored = false, width = 300, clef = 'sol', key = 0 } = {}) {
  const gap = (width - 90) / Math.max(1, notes.length);
  const lines = [42, 54, 66, 78, 90].map((y) => `<path d="M8 ${y}H${width - 8}" stroke="currentColor" stroke-width="1.300" opacity=".6"/>`).join('');
  const heads = notes.map((n, i) => {
    const x = 78 + gap * (i + 0.5);
    const p = n.d + (clef === 'fa' ? 12 : 0), y = yOf(p), m = midiOf(n);
    let s = '';
    for (let l = 0; l >= p; l -= 2) s += ledger(x, yOf(l));
    for (let l = 12; l <= p; l += 2) s += ledger(x, yOf(l));
    if (n.acc === 1) s += sharpAt(x, y);
    if (n.acc === -1) s += flatAt(x, y);
    const up = p < 6;
    s += `<ellipse cx="${x}" cy="${y}" rx="8" ry="6" transform="rotate(-20 ${x} ${y})" ${colored ? `class="${noteClass(m)} notehead"` : 'fill="currentColor"'}/>`;
    s += up ? `<path d="M${x + 7} ${y - 2}v-34" stroke="currentColor" stroke-width="2"/>` : `<path d="M${x - 7} ${y + 2}v34" stroke="currentColor" stroke-width="2"/>`;
    return `<g>${s}</g>`;
  }).join('');
  return h('div', { class: 'staff', html: `<svg viewBox="0 0 ${width} 132" role="img" aria-label="Portée en clé de ${clef}, ${key ? `${Math.abs(key)} ${key > 0 ? 'dièse' : 'bémol'}${Math.abs(key) > 1 ? 's' : ''}` : `${notes.length} note${notes.length > 1 ? 's' : ''}`}">${lines}${clef === 'fa' ? `<path d="${FCLEF}" transform="translate(14 41.600)" fill="currentColor"/>` : `<path d="${CLEF}" transform="translate(16 26)" fill="currentColor"/>`}${(key > 0 ? SHARPS : FLATS).slice(0, Math.abs(key)).map((d, i) => (key > 0 ? sharpAt : flatAt)(86 + i * 17, yOf(d))).join('')}${heads}</svg>` });
}
const ledger = (x, y) => `<path d="M${x - 14} ${y}h28" stroke="currentColor" stroke-width="1.500"/>`;

/* ---------- Petite partition ----------
   Une note = position sur la portée + durée : « 0q 2q 4h | 4e 5e rq 0h ». Durées : w ronde, h blanche, q noire, e croche. r = silence.
   Les parties portent une classe (p-cle, p-chiffrage…) pour être montrées une à une. */
const LEN = { w: 4, h: 2, q: 1, e: 0.5 };
export function parseSheet(text, beats = 4) {
  let at = 0;
  const list = text.split('|').flatMap((bar) => bar.trim().split(/\s+/).map((k) => {
    const n = { rest: k[0] === 'r', d: Number(k.slice(0, -1)), dur: k.at(-1), at };
    at += LEN[n.dur];
    return n;
  }));
  return { list, bars: at / beats, beats };
}
const REST = {
  w: (x) => `<path d="M${x - 8} 54h16v7h-16z" fill="currentColor"/>`,
  h: (x) => `<path d="M${x - 8} 59h16v7h-16z" fill="currentColor"/>`,
  q: (x) => `<path d="M${x - 4} 47l8 11c-6 5-5 9 1 16-7-3-10 1-5 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  e: (x) => `<circle cx="${x - 3}" cy="58" r="3.500" fill="currentColor"/><path d="M${x - 3} 61c4 1 8-1 10-5l-6 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>`,
};
// Un silence seul, agrandi, sur un morceau de portée.
export const restSign = (dur) => `<svg viewBox="0 0 100 60" aria-hidden="true"><g transform="translate(0 -36)">${[42, 54, 66, 78, 90].map((y) => `<path d="M6 ${y}h88" stroke="currentColor" stroke-width="1.200" opacity=".6"/>`).join('')}${REST[dur](50)}</g></svg>`;

export function sheet(text, { beats = 4, colored = false, nuance = '', repeat = false, small = false } = {}) {
  const { list, bars } = parseSheet(text, beats);
  const W = 360, x0 = small ? 66 : 92, k = (W - 14 - x0) / (bars * beats);
  const X = (n) => x0 + (n.at + (n.rest && n.dur !== 'e' ? LEN[n.dur] / 2 - 0.25 : 0) + 0.25) * k;
  const part = (name, s) => `<g class="p p-${name}">${s}</g>`;
  const line = (d, w = 2) => `<path d="${d}" stroke="currentColor" stroke-width="${w}"/>`;
  let s = part('portee', [42, 54, 66, 78, 90].map((y) => `<path d="M6 ${y}H${W - 6}" stroke="currentColor" stroke-width="1.300" opacity=".6"/>`).join(''));
  s += part('cle', `<path d="${CLEF}" transform="translate(12 26)" fill="currentColor"/>`);
  if (!small) s += part('chiffrage', `<g font-size="28" font-weight="800" text-anchor="middle" fill="currentColor"><text x="66" y="65">${beats}</text><text x="66" y="89">4</text></g>`);
  let b = '';
  for (let i = 1; i < bars; i++) { const x = x0 + i * beats * k - k * 0.12; b += line(`M${x} 42V90`, 1.6); }
  s += part('barre', b);
  s += part('fin', repeat ? `${line(`M${W - 14} 42V90`, 1.6)}${line(`M${W - 8} 42V90`, 4)}<circle cx="${W - 21}" cy="60" r="2.800" fill="currentColor"/><circle cx="${W - 21}" cy="72" r="2.800" fill="currentColor"/>` : `${line(`M${W - 13} 42V90`, 1.6)}${line(`M${W - 8} 42V90`, 4)}`);
  if (nuance) s += part('nuance', `<text x="${x0 + 4}" y="124" font-size="24" font-weight="800" font-style="italic" fill="currentColor">${nuance}</text>`);
  let notes = '';
  list.forEach((n, i) => {
    const x = X(n);
    if (n.rest) { notes += `<g class="n" data-i="${i}">${REST[n.dur](x)}</g>`; return; }
    const y = yOf(n.d);
    // Deux croches d'un même temps partagent une barre.
    const first = n.dur === 'e' && n.at % 1 === 0, mate = n.dur === 'e' ? list[first ? i + 1 : i - 1] : null;
    const pair = mate && !mate.rest && mate.dur === 'e' && Math.floor(mate.at) === Math.floor(n.at) ? mate : null;
    const up = pair ? n.d + pair.d < 12 : n.d < 6;
    const sx = up ? x + 7 : x - 7;
    const tip = up ? Math.min(y, pair ? yOf(pair.d) : y) - 34 : Math.max(y, pair ? yOf(pair.d) : y) + 34;
    let g = '';
    for (let l = 0; l >= n.d; l -= 2) g += ledger(x, yOf(l));
    for (let l = 12; l <= n.d; l += 2) g += ledger(x, yOf(l));
    const open = n.dur === 'w' || n.dur === 'h';
    const color = colored ? `class="${noteClass(midiOf(n))} notehead${open ? ' open' : ''}"` : open ? 'fill="none" stroke="currentColor" stroke-width="2.400"' : 'fill="currentColor"';
    g += `<ellipse cx="${x}" cy="${y}" rx="7.500" ry="5.500" transform="rotate(-20 ${x} ${y})" ${color}/>`;
    if (n.dur !== 'w') g += line(`M${sx} ${y + (up ? -2 : 2)}V${tip}`);
    if (pair && first) g += line(`M${sx - 1} ${tip}H${X(pair) + (up ? 8 : -6)}`, 5);
    if (n.dur === 'e' && !pair) g += up ? `<path d="M${sx} ${tip}c2 9 12 10 8 24 0-8-4-11-8-13z" fill="currentColor"/>` : `<path d="M${sx} ${tip}c2-9 12-10 8-24 0 8-4 11-8 13z" fill="currentColor"/>`;
    notes += `<g class="n" data-i="${i}">${g}</g>`;
  });
  s += part('notes', notes);
  const el = h('div', { class: `staff sheet${small ? ' small' : ''}`, html: `<svg viewBox="0 ${small ? 14 : 0} ${W} ${small ? 104 : 134}" role="img" aria-label="Partition de ${bars} mesure${bars > 1 ? 's' : ''}">${s}</svg>` });
  el.show = (name) => el.querySelectorAll('.p').forEach((g) => g.classList.toggle('dim', !!name && !g.classList.contains(`p-${name}`)));
  // Les sons, avec la note jouée mise en valeur.
  el.sounds = (bpm = 84) => {
    const beat = 60 / bpm;
    return list.flatMap((n, i) => [
      ...(n.rest ? [] : [N(midiOf(n), n.at * beat, LEN[n.dur] * beat * 0.95)]),
      [n.at * beat, (t) => { setTimeout(() => { el.querySelectorAll('.n').forEach((g) => g.classList.toggle('on', Number(g.dataset.i) === i)); }, Math.max(0, (t - heard(performance.now())) * 1000)); }],
    ]).concat([[bars * beats * beat, () => { el.querySelectorAll('.n').forEach((g) => g.classList.remove('on')); }]]);
  };
  el.seconds = (bpm = 84) => (bars * beats * 60) / bpm;
  return el;
}
