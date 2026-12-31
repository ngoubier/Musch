// Éléments partagés par les leçons et les exercices : clavier, portée, suites de sons.
import { h } from './ui.js';
import { isBlack, noteName, noteClass } from './notes.js';
import { audioReady, loadPiano, playNote, now, schedule } from './audio.js';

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
  await Promise.all([audioReady(), loadPiano()]);
  silence();
  const t0 = now() + 0.08;
  cancel = schedule(events.map(([d, play]) => ({ t: t0 + d, play: (t) => { const s = play(t); if (typeof s === 'function') ringing.push(s); } })));
  return t0;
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
export const midiOf = ({ d, acc = 0 }) => 60 + [0, 2, 4, 5, 7, 9, 11][d % 7] + 12 * Math.floor(d / 7) + acc;
const yOf = (d) => 90 - (d - 2) * 6;
// Dessin de la clé tiré de Noto Music (licence OFL).
const CLEF = 'M12.8 25.8Q12.1 23.3 11.7 20.8Q11.3 18.2 11.3 15.6Q11.3 13.3 11.6 11.3Q11.9 9.3 12.5 7.6Q13.1 5.7 14.1 4.0Q15.1 2.2 16.3 1.1Q17.4 0.0 18.3 0.0Q19.4 0.0 21.5 4.1Q22.5 6.2 23.0 8.6Q23.5 11.1 23.5 13.8Q23.5 17.3 22.6 20.7Q21.6 24.1 19.9 27.1Q18.1 30.1 15.6 32.4L17.3 40.5Q18.0 40.4 18.5 40.4Q19.0 40.4 19.3 40.4Q22.2 40.4 24.5 42.0Q26.9 43.7 28.3 46.4Q29.6 49.1 29.6 52.4Q29.6 56.1 27.7 59.1Q25.8 62.1 22.0 63.5Q22.2 64.3 23.4 70.4Q23.7 71.8 23.8 72.7Q24.0 73.5 24.0 74.2Q24.1 74.8 24.1 75.6Q24.1 78.0 22.9 80.0Q21.7 81.9 19.7 82.9Q17.7 84.0 15.2 84.0Q12.7 84.0 10.7 83.1Q8.8 82.1 7.7 80.4Q6.5 78.8 6.5 76.6Q6.5 74.3 7.8 72.7Q9.1 71.1 11.5 71.1Q13.5 71.1 14.8 72.6Q16.1 74.1 16.1 76.1Q16.1 77.9 14.9 79.2Q13.7 80.5 11.7 80.5H11.3Q12.5 82.4 15.2 82.4Q18.6 82.4 20.5 80.2Q22.4 78.0 22.4 74.6Q22.4 73.8 22.2 72.4Q22.0 71.1 21.5 69.1Q21.0 67.2 20.7 65.9Q20.5 64.6 20.4 64.1Q18.7 64.6 16.5 64.6Q12.3 64.6 8.3 62.2Q4.5 59.8 2.2 55.8Q0.0 51.8 0.0 47.2Q0.0 42.8 2.0 39.0Q4.0 35.2 6.9 32.0Q9.8 28.8 12.8 25.8ZM14.1 24.6Q15.2 24.1 16.5 22.5Q17.8 20.9 18.9 18.9Q20.1 16.8 20.8 14.8Q21.5 12.7 21.5 11.1Q21.5 9.3 21.0 8.3Q20.5 7.3 19.2 7.3Q18.0 7.3 16.9 8.3Q15.8 9.4 15.0 11.2Q14.1 12.9 13.6 15.1Q13.1 17.3 13.1 19.6Q13.1 21.1 13.5 22.4Q13.8 23.7 14.1 24.6ZM21.6 62.0Q26.3 60.0 26.3 53.7Q26.3 51.6 25.3 49.9Q24.2 48.2 22.4 47.1Q20.6 46.1 18.4 46.1ZM16.9 46.3Q15.6 46.6 14.4 47.6Q13.2 48.5 12.5 49.8Q11.8 51.2 11.8 52.7Q11.8 53.9 12.5 55.2Q13.1 56.5 14.0 57.2Q14.6 57.8 15.3 58.1Q16.0 58.4 16.0 58.7Q16.0 58.9 15.5 59.0Q13.7 58.6 12.2 57.4Q10.7 56.2 9.9 54.4Q9.0 52.7 9.0 50.8Q9.0 48.7 9.9 46.8Q10.7 44.8 12.2 43.3Q13.8 41.7 15.7 40.9L14.3 33.6Q8.7 38.2 6.0 42.6Q3.4 46.9 3.4 51.3Q3.4 54.4 5.0 57.1Q6.7 59.8 9.6 61.5Q12.4 63.2 16.0 63.2Q17.0 63.2 18.0 63.0Q19.0 62.8 20.1 62.5Z';
export function staff(notes, { colored = false, width = 300 } = {}) {
  const gap = (width - 90) / Math.max(1, notes.length);
  const lines = [42, 54, 66, 78, 90].map((y) => `<path d="M8 ${y}H${width - 8}" stroke="currentColor" stroke-width="1.300" opacity=".6"/>`).join('');
  const heads = notes.map((n, i) => {
    const x = 78 + gap * (i + 0.5);
    const y = yOf(n.d);
    const m = midiOf(n);
    let s = '';
    for (let l = 0; l >= n.d; l -= 2) s += ledger(x, yOf(l));
    for (let l = 12; l <= n.d; l += 2) s += ledger(x, yOf(l));
    if (n.acc === 1) s += `<path d="M${x - 24} ${y - 11}v24M${x - 18} ${y - 13}v24M${x - 28} ${y - 2}l14-4M${x - 28} ${y + 6}l14-4" stroke="currentColor" stroke-width="2" fill="none"/>`;
    if (n.acc === -1) s += `<path d="M${x - 24} ${y - 19}v25c7-3 11-7 10-11-1-4-7-3-10 1" stroke="currentColor" stroke-width="2" fill="none"/>`;
    const up = n.d < 6;
    s += `<ellipse cx="${x}" cy="${y}" rx="8" ry="6" transform="rotate(-20 ${x} ${y})" ${colored ? `class="${noteClass(m)} notehead"` : 'fill="currentColor"'}/>`;
    s += up ? `<path d="M${x + 7} ${y - 2}v-34" stroke="currentColor" stroke-width="2"/>` : `<path d="M${x - 7} ${y + 2}v34" stroke="currentColor" stroke-width="2"/>`;
    return `<g>${s}</g>`;
  }).join('');
  return h('div', { class: 'staff', html: `<svg viewBox="0 0 ${width} 132" role="img" aria-label="Portée en clé de sol, ${notes.length} note${notes.length > 1 ? 's' : ''}">${lines}<path d="${CLEF}" transform="translate(16 26)" fill="currentColor"/>${heads}</svg>` });
}
const ledger = (x, y) => `<path d="M${x - 14} ${y}h28" stroke="currentColor" stroke-width="1.500"/>`;
