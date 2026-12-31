import { h, fill, header, button, icon, stars, speak, reminder } from './ui.js';
import { kid, state, starsFor, recordStars } from './store.js';
import { audioReady, playDrum, schedule, now, heardAt } from './audio.js';
import { calibrationPanel } from './calibration.js';

// Cellules rythmiques : longueur en temps et position des frappes.
const CELLS = {
  q: { len: 1, on: [0] }, h: { len: 2, on: [0] }, r: { len: 1, on: [] }, R: { len: 2, on: [] }, P: { len: 4, on: [] },
  ee: { len: 1, on: [0, 0.5] }, re: { len: 1, on: [0.5] }, er: { len: 1, on: [0] },
  eqe: { len: 2, on: [0, 0.5, 1.5] },
  ssss: { len: 1, on: [0, 0.25, 0.5, 0.75] }, ess: { len: 1, on: [0, 0.5, 0.75] }, sse: { len: 1, on: [0, 0.25, 0.5] },
};
const LEVELS = {
  enfant: [
    { id: 'pas', nom: 'Je marche', desc: 'Des frappes régulières', bpm: 76, bars: ['q q q q', 'h q q', 'q q h', 'h h'] },
    { id: 'cours', nom: 'Je cours', desc: 'Lent et rapide', bpm: 76, bars: ['q q ee q', 'ee q q q', 'q ee q q', 'ee ee q q', 'q q ee ee'] },
    { id: 'chut', nom: 'Chut !', desc: 'Attention aux silences', bpm: 76, bars: ['q r q q', 'q q r q', 'q r q r', 'ee q r q', 'q q q r', 'q q R'] },
  ],
  adulte: [
    { id: 'croches', nom: 'Noires et croches', desc: 'Une croche dure un demi-temps.', bpm: 90, bars: ['q ee q ee', 'ee ee q q', 'q q ee q', 'ee q ee q', 'h ee q'] },
    { id: 'silences', nom: 'Silences', desc: 'Le silence se compte comme une note.', bpm: 90, bars: ['q r ee q', 'ee r q ee', 'r q q ee', 'q er q er', 'ee q r q', 'q R q', 'ee q R'] },
    { id: 'syncopes', nom: 'Contretemps et syncopes', desc: 'La frappe tombe entre deux temps.', bpm: 84, bars: ['re re re q', 'eqe q q', 'q re eqe', 'eqe eqe', 'q re q re', 'ee re q q'] },
    { id: 'doubles', nom: 'Doubles croches', desc: 'Quatre frappes par temps.', bpm: 72, bars: ['ssss q ssss q', 'ess q ess q', 'sse ee q q', 'q ssss ee q', 'ess sse q ee'] },
  ],
};

export function parseBar(text) {
  let at = 0;
  const cells = text.split(' ').map((k) => { const c = { k, at, ...CELLS[k] }; at += c.len; return c; });
  return { cells, onsets: cells.flatMap((c) => c.on.map((o) => c.at + o)) };
}

/* Notation sur une ligne ; X(0..4) donne l'abscisse d'un temps. */
const W = 400;
const X = (b) => 28 + b * 90;
export function notation(bar) {
  let s = '';
  const y = 62;
  const head = (x, open) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="5.200" transform="rotate(-20 ${x} ${y})" ${open ? 'fill="none" stroke="currentColor" stroke-width="2.200"' : 'fill="currentColor"'}/>`;
  const stem = (x) => `<path d="M${x + 6.3} ${y - 2}V24" stroke="currentColor" stroke-width="2"/>`;
  const beam = (a, b, yy) => `<path d="M${a + 5.3} ${yy}H${b + 7.3}" stroke="currentColor" stroke-width="5"/>`;
  const flag = (x) => `<path d="M${x + 6.3} 24c2 9 12 10 8 24 0-8-4-11-8-13z" fill="currentColor"/>`;
  const rest4 = (x) => `<path d="M${x - 4} 32l8 10c-6 5-5 8 1 15-7-3-10 1-5 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rest8 = (x) => `<circle cx="${x - 3}" cy="40" r="3.500" fill="currentColor"/><path d="M${x - 3} 43c4 1 8-1 10-5l-6 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>`;
  for (const c of bar.cells) {
    const xs = c.on.map((o) => X(c.at + o));
    xs.forEach((x) => { s += head(x, c.k === 'h') + stem(x); });
    if (c.k === 'r') s += rest4(X(c.at));
    // Des tracés et non des rectangles : posée sur la ligne, ou suspendue dessous.
    if (c.k === 'R') s += `<path d="M${X(c.at + 0.5) - 20} 54h40" stroke="currentColor" stroke-width="1.300"/><path d="M${X(c.at + 0.5) - 9} 46h18v8h-18z" fill="currentColor"/>`;
    if (c.k === 'P') s += `<path d="M${X(1.5) - 20} 40h40" stroke="currentColor" stroke-width="1.300"/><path d="M${X(1.5) - 9} 40h18v8h-18z" fill="currentColor"/>`;
    if (c.k === 're') s += rest8(X(c.at)) + flag(xs[0]);
    if (c.k === 'er') s += flag(xs[0]) + rest8(X(c.at + 0.5));
    if (c.k === 'eqe') s += flag(xs[0]) + flag(xs[2]);
    if (['ee', 'ssss', 'ess', 'sse'].includes(c.k)) s += beam(xs[0], xs.at(-1), 26);
    if (c.k === 'ssss') s += beam(xs[0], xs[3], 34);
    if (c.k === 'ess') s += beam(xs[1], xs[2], 34);
    if (c.k === 'sse') s += beam(xs[0], xs[1], 34);
  }
  return s;
}
export function blocks(bar) {
  return bar.cells.map((c) => (!c.on.length
    ? `<text x="${X(c.at) - 14 + c.len * 45}" y="52" text-anchor="middle" font-size="19" class="shh">${c.len > 1 ? 'chuuut' : 'chut'}</text>`
    : c.on.map((o, i) => {
      const w = ((c.on[i + 1] ?? c.len) - o) * 90 - 8;
      return `<rect x="${X(c.at + o) - 10}" y="24" width="${w}" height="42" rx="12" class="${w > 60 ? 'long' : 'short'}"/>`;
    }).join(''))).join('');
}

// Attribue chaque frappe à la note attendue la plus proche encore libre.
export function matchTap(expected, taken, t, tol) {
  let best = -1;
  for (let i = 0; i < expected.length; i++) {
    if (taken[i] !== undefined) continue;
    const d = Math.abs(t - expected[i]);
    if (d <= tol && (best < 0 || d < Math.abs(t - expected[best]))) best = i;
  }
  return best;
}
export function toleranceFor(onsets, beat, child) {
  const gaps = onsets.slice(1).map((o, i) => (o - onsets[i]) * beat);
  return Math.min(child ? 0.2 : 0.13, 0.48 * Math.min(beat, ...gaps));
}

export function rhythmScreen(root, arg) {
  let stopGame = null;
  const body = h('div', { class: 'game rhythm' });
  root.append(header(kid() ? 'Jeu de rythme' : 'Rythme'), body);

  function menu() {
    stopGame?.();
    let bpm = null;
    fill(body,
      h('p', { class: 'lead' }, kid() ? 'Écoute, puis tape pareil.' : 'Écoutez une mesure, puis frappez-la à votre tour.'),
      h('div', { class: 'levels' }, LEVELS[kid() ? 'enfant' : 'adulte'].map((l) => h('button', { type: 'button', class: 'level', onclick: () => begin(l, bpm) },
        h('strong', {}, l.nom), h('span', {}, l.desc), stars(starsFor(`rythme/${l.id}`))))),
      !kid() && tempoRow((v) => { bpm = v; }),
      h('p', { class: 'note' }, h('a', { href: '#reglages' }, state.calibrated ? `Retard corrigé : ${Math.round(state.offset * 1000)} ms` : 'Régler le retard du son')));
    if (kid()) speak('Écoute, puis tape pareil.');
  }
  function tempoRow(set) {
    const out = h('output', {}, 'celui de l’exercice');
    return h('label', { class: 'tempo' }, 'Tempo ', h('input', { type: 'range', min: 50, max: 130, value: 84, 'aria-label': 'Tempo', oninput: (e) => { set(Number(e.target.value)); out.textContent = `${e.target.value} à la noire`; } }), out);
  }

  function begin(level, bpm) {
    if (state.calibrated) { play(level, bpm); return; }
    body.replaceChildren(calibrationPanel(() => play(level, bpm)));
  }

  async function play(level, chosenBpm) {
    stopGame?.();
    let alive = true;
    let raf = 0;
    let cancel = () => {};
    stopGame = () => { alive = false; cancelAnimationFrame(raf); cancel(); window.removeEventListener('keydown', kd); };
    const child = kid();
    const beat = 60 / (chosenBpm || level.bpm);
    const rounds = child ? 3 : 4;
    const pool = [...level.bars].sort(() => Math.random() - 0.5).slice(0, rounds);

    const word = h('div', { class: 'cue', role: 'status' }, 'Prêt ?');
    const lane = h('div', { class: 'lane' });
    const pad = h('button', { type: 'button', class: 'tap', 'aria-label': 'Frapper' }, icon('hand'), h('span', {}, child ? 'Tape ici' : 'Frappez ici, ou barre d’espace'));
    const dots = h('div', { class: 'dots' }, pool.map(() => h('i')));
    body.replaceChildren(dots, word, lane, pad, h('div', { class: 'row center' }, button('Arrêter', menu, { kind: 'quiet small' }), reminder(`rythme/${level.id}`)));
    const kd = (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); tap(e); } };
    window.addEventListener('keydown', kd);
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(e); });

    await audioReady();
    if (!alive) return;

    const t0 = now() + 0.5;
    const events = [];
    const bars = pool.map((text, i) => {
      const bar = parseBar(text);
      const demo = t0 + (4 + i * 8) * beat;
      const start = demo + 4 * beat;
      return { ...bar, demo, start, expected: bar.onsets.map((o) => start + o * beat), taken: [], taps: [], extras: 0, tol: toleranceFor(bar.onsets, beat, child) };
    });
    const end = bars.at(-1).start + 4 * beat;
    for (let b = 0; b < 4 + rounds * 8; b++) {
      const strong = b % 4 === 0;
      events.push({ t: t0 + b * beat, play: (t) => playDrum(strong ? 'tock' : 'tick', t) });
    }
    for (const bar of bars) for (const o of bar.onsets) events.push({ t: bar.demo + o * beat, play: (t) => playDrum('snare', t, 0.75) });
    cancel = schedule(events);

    let shown = -1;
    let marks = null;
    let head = null;
    function show(i) {
      shown = i;
      const bar = bars[i];
      lane.innerHTML = `<svg viewBox="0 0 ${W} 104" role="img" aria-label="Rythme à jouer">
        <g class="beats">${[0, 1, 2, 3].map((b) => `<path d="M${X(b)} 14v64"/>`).join('')}</g>
        <g class="score">${child ? blocks(bar) : notation(bar)}</g>
        <path class="base" d="M14 88H${W - 10}"/><g class="marks"></g><path class="head" d="M0 8v88"/></svg>`;
      marks = lane.querySelector('.marks');
      head = lane.querySelector('.head');
      dots.childNodes.forEach((d, k) => { d.className = k < i ? 'past' : k === i ? 'cur' : ''; });
    }
    show(0);

    function tap(e) {
      playDrum(child ? 'floor' : 'wood');
      pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit');
      const t = heardAt(e.timeStamp || performance.now()) - state.offset;
      const bar = bars.find((b) => t >= b.start - 0.4 * beat && t < b.start + 4 * beat + 0.1 * beat);
      if (!bar) return;
      const i = matchTap(bar.expected, bar.taken, t, bar.tol);
      let cls = 'extra';
      if (i >= 0) {
        const dev = t - bar.expected[i];
        bar.taken[i] = dev;
        cls = Math.abs(dev) <= (child ? 0.11 : 0.05) ? 'good' : dev < 0 ? 'early' : 'late';
        if (child && cls !== 'good') cls = 'near';
      } else bar.extras++;
      if (bars[shown] === bar) {
        const x = Math.min(W - 12, Math.max(12, X((t - bar.start) / beat)));
        marks.insertAdjacentHTML('beforeend', `<circle cx="${x}" cy="88" r="6.500" class="${cls}"/>`);
      }
    }

    const draw = () => {
      if (!alive) return;
      const t = heardAt(performance.now());
      if (t > end + 0.25) { finish(); return; }
      let i = bars.findIndex((b) => t < b.start + 4 * beat + 0.12 * beat);
      if (i < 0) i = bars.length - 1;
      if (i !== shown) show(i);
      const bar = bars[i];
      const mine = t >= bar.start - 0.4 * beat;
      const count = Math.floor((t - t0) / beat) + 1;
      const label = t < bars[0].demo - 0.05 ? (count < 1 ? 'Prêt ?' : String(Math.min(4, count))) : mine ? (child ? 'À toi !' : 'À vous') : (child ? 'Écoute' : 'Écoutez');
      if (word.textContent !== label) word.textContent = label;
      body.classList.toggle('mine', mine);
      const origin = mine ? bar.start : bar.demo;
      const p = (t - origin) / beat;
      head.setAttribute('transform', `translate(${X(Math.max(-0.2, Math.min(4.05, p)))} 0)`);
      head.style.opacity = t < bars[0].demo - 0.2 * beat ? 0 : 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    function finish() {
      stopGame();
      body.classList.remove('mine');
      const r = summarize(bars, child);
      recordStars(`rythme/${level.id}`, r.stars, r.stars === 3 ? r.spread : null);
      const msg = child ? (r.stars === 3 ? 'Super rythme !' : r.stars ? 'Bien joué !' : 'On réessaie ensemble ?') : `${r.hits} frappes justes sur ${r.total}`;
      body.replaceChildren(h('div', { class: 'end' }, stars(r.stars), h('h2', {}, msg),
        !child && r.hits > 0 && h('p', {}, r.trend),
        !child && h('p', { class: 'note' }, r.detail),
        h('div', { class: 'row center' }, button(child ? 'Encore !' : 'Recommencer', () => play(level, chosenBpm), { kind: 'main' }), button('Autres rythmes', menu, { kind: 'quiet' }))));
      speak(msg);
    }
  }

  const wanted = LEVELS[kid() ? 'enfant' : 'adulte'].find((l) => l.id === arg);
  if (wanted) begin(wanted, null); else menu();
  return () => stopGame?.();
}

export function summarize(bars, child) {
  const devs = bars.flatMap((b) => b.taken.filter((x) => x !== undefined));
  const total = bars.reduce((a, b) => a + b.expected.length, 0);
  const extras = bars.reduce((a, b) => a + b.extras, 0);
  const good = child ? 0.11 : 0.05;
  const points = devs.reduce((a, d) => a + (Math.abs(d) <= good ? 1 : 0.6), 0) - 0.5 * extras;
  const ratio = Math.max(0, points / total);
  const mean = devs.length ? devs.reduce((a, d) => a + d, 0) / devs.length : 0;
  const ms = Math.round(Math.abs(mean) * 1000);
  const trend = ms < 12 ? 'Vous êtes bien calé sur le tempo.' : `En moyenne, vous frappez ${ms} ms trop ${mean < 0 ? 'tôt' : 'tard'}.`;
  const missed = total - devs.length;
  const detail = `Notes manquées : ${missed}. Frappes en trop : ${extras}.`;
  const spread = devs.length ? Math.round((1000 * devs.reduce((a, d) => a + Math.abs(d), 0)) / devs.length) : null;
  return { spread, hits: devs.length, total, extras, ratio, mean, trend, detail, stars: ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : ratio >= 0.45 ? 1 : 0 };
}
