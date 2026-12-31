// Motif de rythme en boucle : on écoute, on entre quand on est prêt. Chaque frappe colore sa note.
import { h, fill, button, hush } from './ui.js';
import { kid, state } from './store.js';
import { audioReady, playDrum, now, heardAt } from './audio.js';
import { parseBar, notation, blocks, X } from './notation.js';

const NEED = 2; // mesures réussies pour acquérir un motif
const NAMES = ['Parfait', 'Presque', 'Pas tout à fait', 'Loupé'];
const POINTS = [1, 0.8, 0.5, 0];
const svg = (n, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
const vis = (n, v) => n.setAttribute('visibility', v ? 'visible' : 'hidden');

// 0 parfait, 1 presque, 2 pas tout à fait. dev en secondes.
export const grade = (dev, child) => { const d = Math.abs(dev), [a, b] = child ? [0.07, 0.12] : [0.05, 0.1]; return d <= a ? 0 : d <= b ? 1 : 2; };
// Écart maximal, en temps, pour rattacher une frappe à une note.
export const tolerance = (onsets, beat, child) => Math.min(0.2 / beat, child ? 0.3 : 0.24, 0.48 * Math.min(1, ...onsets.slice(1).map((o, i) => o - onsets[i])));
export function nearest(onsets, taken, p, tol) {
  let best = -1;
  onsets.forEach((o, i) => { const d = Math.abs(p - o); if (taken[i] === undefined && d < tol && (best < 0 || d < Math.abs(p - onsets[best]))) best = i; });
  return best;
}
export function summary({ grades, devs, extras }) {
  const ratio = grades.length ? (grades.reduce((a, g) => a + POINTS[g], 0) - 0.5 * extras) / grades.length : 0;
  const mean = devs.length ? devs.reduce((a, d) => a + d, 0) / devs.length : 0;
  const ms = Math.round(Math.abs(mean) * 1000);
  return { stars: ratio >= 0.85 ? 3 : ratio >= 0.65 ? 2 : 1, spread: devs.length ? Math.round((1000 * devs.reduce((a, d) => a + Math.abs(d), 0)) / devs.length) : null,
    trend: ms < 12 ? 'Vous êtes bien calé.' : `En moyenne, ${ms} ms trop ${mean < 0 ? 'tôt' : 'tard'}.` };
}

/* ---------- La mesure, qui s'allume ---------- */
function makeLane(text) {
  const child = kid();
  const bar = parseBar(text);
  const root = svg('svg', { viewBox: `0 0 400 ${child ? 92 : 122}`, role: 'img', 'aria-label': 'La mesure à frapper' });
  const back = svg('g', {}), mid = svg('g', {}), front = svg('g', {});
  mid.innerHTML = (child ? blocks : notation)(bar);
  root.append(back, mid, front);
  const heads = [...mid.querySelectorAll('ellipse, rect')], words = [...mid.querySelectorAll('.shh')];
  // Une note ou un silence : début, durée, abscisse, dessin.
  const events = bar.cells.flatMap((c) => {
    const list = c.on.map((o, i) => ({ at: c.at + o, len: (c.on[i + 1] ?? c.len) - o, note: true }));
    if (c.k === 'er') { list[0].len = 0.5; list.push({ at: c.at + 0.5, len: 0.5 }); }
    if (c.k === 're') list.unshift({ at: c.at, len: 0.5 });
    if (!list.length) list.push({ at: c.at, len: c.len, shift: c.k === 'R' ? 45 : 0 });
    return list;
  }).map((e) => ({ ...e, x: X(e.at) + (e.shift || 0), el: e.note ? heads.shift() : words.shift() }));
  const notes = events.filter((e) => e.note);
  const place = svg('circle', { class: 'glow', r: 20, cy: 62 }), ring = svg('circle', { class: 'ring', cy: 62 }), frame = svg('rect', { class: 'rst', y: 20, width: 34, height: 52, rx: 10 }), ball = svg('circle', { class: 'ball', r: 7 });
  const counts = [];
  if (child) front.append(ball);
  else {
    back.append(place);
    for (const e of notes) {
      e.w = e.len * 90 - 12;
      const at = { x: e.x - 7, y: 80, height: 6, rx: 3 };
      back.append(svg('rect', { class: 'durb', width: e.w, ...at }));
      front.append(e.bar = svg('rect', { class: 'dur', width: 0, ...at }));
    }
    for (let i = 0; i < 4; i++) { const t = svg('text', { class: 'cnt', x: X(i), y: 112 }); t.textContent = i + 1; counts.push(t); }
    front.append(...counts, ring, frame);
  }
  for (const e of notes) {
    const k = child ? 1 : 0.7, y = child ? 45 : 12, x = child ? Number(e.el.getAttribute('x')) + e.el.getAttribute('width') / 2 : e.x + 1;
    e.signs = [`M${x - 9 * k} ${y}l${6 * k} ${7 * k} ${12 * k} ${-14 * k}`, `M${x - 9 * k} ${y + 2 * k}q${4.5 * k} ${-9 * k} ${9 * k} ${-2 * k}t${9 * k} ${-2 * k}`, `M${x - 9 * k} ${y}h${18 * k}`, `M${x - 7 * k} ${y - 7 * k}l${14 * k} ${14 * k}m0 ${-14 * k}l${-14 * k} ${14 * k}`];
    front.append(e.tick = svg('path', { class: 'tick', visibility: 'hidden' }));
  }
  const mark = (i, m) => {
    const e = notes[i];
    e.el.classList.remove('m0', 'm1', 'm2', 'm3');
    vis(e.tick, m !== null);
    if (m === null) return;
    e.el.classList.add(`m${m}`);
    e.tick.setAttribute('d', e.signs[m]);
    e.tick.setAttribute('class', `tick k${m}`);
  };
  // b : position dans la mesure, en temps ; négative pendant le compte.
  const at = (b, light) => {
    let cur = null, next = null;
    for (const e of events) {
      const on = light && b >= e.at && b < e.at + e.len - 0.06;
      if (on) cur = e;
      if (light && e.note && !next && e.at > b) next = e;
      e.el?.classList.toggle('lit', on);
      e.bar?.setAttribute('width', on ? Math.min(1, (b - e.at) / e.len) * e.w : 0);
    }
    if (light && !next && b > 2) next = { at: notes[0].at + 4, x: notes[0].x };
    if (child) {
      vis(ball, light);
      ball.setAttribute('cx', X(Math.min(3.9, Math.max(0, b))) + 8);
      ball.setAttribute('cy', 15 - 12 * Math.abs(Math.sin(Math.PI * b)));
      return cur;
    }
    vis(place, cur?.note); vis(frame, cur && !cur.note);
    if (cur) { place.setAttribute('cx', cur.x); frame.setAttribute('x', cur.x - 17); }
    const d = next ? next.at - b : 9;
    vis(ring, d < 0.75);
    if (next) { ring.setAttribute('cx', next.x); ring.setAttribute('r', 11 + 26 * Math.max(0, d)); }
    counts.forEach((t, i) => t.classList.toggle('lit', Math.floor(b) === i));
    return cur;
  };
  // keep : note déjà frappée, juste avant la barre.
  const wipe = (keep = -1) => notes.forEach((e, i) => { if (i !== keep) mark(i, null); });
  const clear = () => { at(-9, false); wipe(); };
  clear();
  return { el: h('div', { class: 'lane' }, root), onsets: bar.onsets, at, mark, wipe, clear };
}

/* ---------- La boucle ---------- */
// finish(bilan) renvoie { msg, label, act } : le message, le texte du bouton, ce qu'il fait ensuite.
// tried(n) est appelé après chaque mesure jouée.
export function rhythmLoop({ bpm, motifs, aids = false, finish, tried = () => {} }) {
  const child = kid();
  const beat = 60 / bpm;
  const first = child ? 'Écoute un tour, puis tape avec le tambour.' : 'Écoutez un tour, puis frappez avec le modèle.';
  let lane = makeLane(motifs[0]);
  let motif = 0, won = 0, tol = 0, drum = true, light = true;
  let play = null, act = null, wake = 0, raf = 0, token = 0;

  const info = h('p', { class: 'lead', role: 'status' });
  const legend = h('div', { class: 'legend' }, NAMES.map((n, i) => h('span', {}, h('i', { style: `background:var(--m${i})` }), n)));
  const pad = h('button', { type: 'button', class: 'tap', onpointerdown: (e) => { e.preventDefault(); press(e); } });
  const stopper = button('Arrêter', () => idle(first), { kind: 'quiet small stop' });
  const count = h('strong');
  const pips = h('div', { class: 'pips', role: 'img' }, Array.from({ length: NEED }, () => h('i')));
  const aid = (name, flip) => h('button', { type: 'button', class: 'aid', 'aria-pressed': 'true', onclick: (e) => e.currentTarget.setAttribute('aria-pressed', String(flip())) }, h('i'), name);
  const el = h('div', { class: `loop${aids ? '' : ' bare'}` }, lane.el, legend,
    aids && h('div', { class: 'aids' }, aid('Tambour', () => (drum = !drum)), aid('Lumière', () => (light = !light))),
    pad, h('div', { class: 'row' }, count, pips), info, stopper);

  const say = (a, b) => { info.textContent = child ? a : b; };
  const mark = (i, m) => { lane.mark(i, m); [...legend.children].forEach((x, k) => x.classList.toggle('last', k === m)); };
  const paint = () => {
    count.textContent = motifs.length > 1 ? `Motif ${motif + 1} sur ${motifs.length}` : 'Mesures réussies';
    [...pips.children].forEach((x, i) => { x.className = i < won ? 'ok' : ''; });
    pips.setAttribute('aria-label', `${won} mesures réussies sur ${NEED}`);
  };
  function show(m) {
    motif = m; won = 0;
    const fresh = makeLane(motifs[m]);
    lane.el.replaceWith(fresh.el);
    lane = fresh;
    tol = tolerance(lane.onsets, beat, child);
    paint();
  }
  function halt() { token++; cancelAnimationFrame(raf); play = null; }
  function idle(msg, label = 'Commencer', then = null) {
    halt();
    lane.clear();
    for (const x of legend.children) x.classList.remove('last');
    act = then;
    pad.className = 'tap ready';
    pad.textContent = label;
    stopper.style.visibility = 'hidden';
    fill(info, ...[msg].flat());
  }
  function stop() { halt(); window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hidden); }
  const hidden = () => { if (document.hidden && play) idle(first); };
  // La barre d'espace frappe, sauf quand un autre bouton a le focus.
  const key = (e) => {
    const other = document.activeElement?.closest?.('button, a, input');
    if (e.repeat || !(e.code === 'Space' || (e.key === 'Enter' && other === pad)) || (other && other !== pad)) return;
    e.preventDefault(); press(e);
  };
  window.addEventListener('keydown', key);
  document.addEventListener('visibilitychange', hidden);

  async function start() {
    halt(); hush();
    const my = token;
    show(0);
    pad.className = 'tap'; pad.textContent = '…';
    await audioReady();
    if (my !== token || !el.isConnected) return;
    // bars[k] : frappes de la mesure k. since : première mesure du motif en cours. swap : mesure où arrive le suivant.
    play = { t0: now() + 0.3, bars: {}, since: 1, swap: 0, half: 0, bar: 0, judged: 0, tries: 0, grades: [], devs: [], extras: 0, early: -1, lost: new Set() };
    stopper.style.visibility = '';
    info.textContent = first;
    frame();
  }
  // Le son est programmé demi-temps par demi-temps : couper le tambour agit presque tout de suite.
  function sound() {
    while (play.t0 + (play.half / 2) * beat < now() + 0.2) {
      const b = play.half / 2, p = b % 4, k = Math.floor(b / 4), t = play.t0 + b * beat;
      if (Number.isInteger(b)) playDrum(p ? 'tick' : 'tock', t, k ? 0.5 : 1);
      const onsets = play.swap && k >= play.swap ? parseBar(motifs[motif + 1]).onsets : lane.onsets;
      if (k && drum) for (const o of onsets) if (o >= p && o < p + 0.5) playDrum('snare', t + (o - p) * beat, 0.6);
      play.half++;
    }
  }
  const joined = (k) => k > play.since && !!play.bars[k - 1]; // la personne jouait déjà à la mesure d'avant
  function frame() {
    if (!el.isConnected) { stop(); return; }
    sound();
    const b = (heardAt(performance.now()) - play.t0) / beat, k = Math.floor(b / 4), p = b - k * 4;
    if (k < 1) {
      lane.at(p - 4, true);
      if (b >= 0) { pad.className = 'tap count'; pad.textContent = 4 - Math.floor(p); }
    } else {
      if (k !== play.bar) {
        play.bar = k;
        if (play.swap && k >= play.swap) { show(motif + 1); play.since = k; play.swap = 0; say('Nouveau motif ! Écoute, puis tape.', 'Nouveau motif. Écoutez, puis frappez.'); } else lane.wipe(play.early);
        play.early = -1;
      }
      if (k > play.since && !play.swap && p > 0.2 && play.judged < k) { play.judged = k; judge(k - 1); if (!play) return; }
      const t = play.bars[k];
      // Une note passée sans frappe est loupée, seulement si la personne a commencé à jouer.
      if (t || joined(k)) lane.onsets.forEach((o, i) => { if (p > o + tol && t?.hit[i] === undefined && !play.lost.has(`${k}-${i}`) && (joined(k) || o >= t.from)) { play.lost.add(`${k}-${i}`); mark(i, 3); } });
      const cur = lane.at(p, light);
      const text = light && cur && !cur.note ? (child ? 'Chut…' : 'Silence') : child ? 'Tape !' : 'Frappez';
      if (pad.textContent !== text) pad.textContent = text;
      pad.classList.remove('count');
      pad.classList.toggle('now', !!(light && cur?.note));
    }
    raf = requestAnimationFrame(frame);
  }
  // Une mesure est réussie quand chaque note est frappée, sans frappe en trop.
  function judge(k) {
    const t = play.bars[k];
    if (!t) return;
    if (!joined(k) && t.from > lane.onsets[0]) { say('C’est parti, continue !', 'C’est parti, continuez.'); return; }
    lane.onsets.forEach((o, i) => { const d = t.hit[i]; play.grades.push(d === undefined ? 3 : grade(d, child)); if (d !== undefined) play.devs.push(d); });
    play.extras += t.extra;
    const missed = lane.onsets.some((o, i) => t.hit[i] === undefined);
    if (!missed && !t.extra) { won++; say('Oui, encore une fois !', 'Mesure réussie, encore une.'); }
    else if (t.extra) say('Une frappe en trop. Ça tourne, continue !', 'Une frappe en trop. La boucle continue.');
    else say('Presque ! Ça tourne, continue !', 'Il manque une frappe. La boucle continue.');
    paint();
    tried(++play.tries);
    if (won < NEED) return;
    if (motif < motifs.length - 1) { play.swap = k + 2; say('Bravo ! Un nouveau motif arrive.', 'Motif acquis. Le suivant arrive au prochain tour.'); return; }
    const r = finish(summary(play));
    idle(r.msg, r.label, r.act);
    // Les dernières frappes ne doivent pas lancer la suite par erreur.
    wake = performance.now() + 1300;
    pad.classList.add('pause');
    setTimeout(() => pad.classList.remove('pause'), 1300);
  }
  function press(e) {
    if (!play) {
      if (pad.classList.contains('ready') && performance.now() >= wake) { if (act) act(); else start(); }
      return;
    }
    playDrum(child ? 'floor' : 'wood');
    pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit');
    const b = (heardAt(e.timeStamp || performance.now()) - state.offset - play.t0) / beat;
    let k = Math.floor(b / 4), p = b - k * 4;
    // Une frappe juste avant la barre compte pour la mesure qui commence.
    if (p > 4 - tol && lane.onsets[0] === 0) { if (play.swap === k + 1) return; k++; p -= 4; }
    if (k < play.since) return;
    const t = (play.bars[k] ||= { hit: [], extra: 0, from: p - tol });
    const i = nearest(lane.onsets, t.hit, p, tol);
    if (i < 0) { t.extra++; return; }
    t.hit[i] = (p - lane.onsets[i]) * beat;
    if (k > play.bar) play.early = i;
    mark(i, grade(t.hit[i], child));
  }
  show(0);
  idle(first);
  return { el, stop };
}
