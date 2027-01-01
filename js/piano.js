import { h, fill, header, button, icon, stars, speak } from './ui.js';
import { kid, state, save, starsFor, recordStars, result } from './store.js';
import { isBlack, noteName, noteClass } from './notes.js';
import { audioReady, loadPiano, playNote, playDrum, schedule, now, heard } from './audio.js';
import { listenMidi, midiPanel } from './midi.js';
import { SONGS } from './songs.js';
import { drawScore, SIGN } from './score.js';
import { grade } from './loop.js';
import { calibrationPanel, nudge } from './calibration.js';

/* ---------- Clavier ----------
   onpress(midi) renvoie false pour une fausse note. glide : on peut glisser d'une touche à l'autre. */
const WHITE = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'];
const BLACK = [null, 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'];
export function pianoBoard({ glide = false, onpress = () => true, sustain = () => false } = {}) {
  const el = h('div', { class: 'keyboard', role: 'group', 'aria-label': 'Clavier de piano' });
  const keys = new Map(), held = new Map();
  let codes = new Map();
  const lift = (id) => {
    const o = held.get(id);
    if (!o) return;
    held.delete(id);
    if (!sustain()) o.stop();
    if (![...held.values()].some((x) => x.midi === o.midi)) keys.get(o.midi)?.classList.remove('down', 'bad');
  };
  const press = (id, midi, at = performance.now(), force = null) => {
    if (midi === null || midi === undefined || held.get(id)?.midi === midi) return;
    lift(id);
    held.set(id, { midi, stop: playNote(midi, force === null ? {} : { velocity: 0.12 + 0.88 * force }) });
    const k = keys.get(midi);
    k?.classList.add('down');
    if (onpress(midi, at) === false) k?.classList.add('bad');
  };
  const release = () => { for (const id of [...held.keys()]) lift(id); };
  function build(lo, hi) {
    release(); keys.clear(); codes = new Map();
    const w = [];
    for (let m = lo; m <= hi; m++) if (!isBlack(m)) w.push(m);
    el.style.setProperty('--n', w.length);
    el.replaceChildren();
    for (let m = lo; m <= hi; m++) {
      const black = isBlack(m);
      const k = h('div', { class: `key ${black ? 'black' : 'white'} ${noteClass(m)}`, 'data-midi': m }, !black && h('span', { class: 'label' }, noteName(m)));
      const i = black ? w.indexOf(m - 1) + 1 : w.indexOf(m), code = (black ? BLACK : WHITE)[i];
      if (black) k.style.setProperty('--i', i);
      if (code) codes.set(code, m);
      keys.set(m, k); el.append(k);
    }
  }
  const midiAt = (e) => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.key'); return k && el.contains(k) ? Number(k.dataset.midi) : null; };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    press(e.pointerId, midiAt(e), e.timeStamp || performance.now());
  });
  const on = [
    ['pointermove', (e) => { if (glide && held.has(e.pointerId)) press(e.pointerId, midiAt(e)); }], ['pointerup', (e) => lift(e.pointerId)], ['pointercancel', (e) => lift(e.pointerId)],
    ['keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !codes.has(e.code)) return; e.preventDefault(); press(e.code, codes.get(e.code), e.timeStamp || performance.now()); }],
    ['keyup', (e) => lift(e.code)], ['blur', release],
  ];
  on.forEach(([n, f]) => window.addEventListener(n, f));
  const unplug = listenMidi((m, v, at) => { if (v) press(`midi${m}`, m, at, v); else lift(`midi${m}`); });
  const only = (cls, m) => { for (const [q, k] of keys) k.classList.toggle(cls, q === m); };
  return { el, keys, build, press, lift, release, next: (m) => only('next', m), demo: (m) => only('demo', m),
    // Les numéros des doigts, posés sur les touches de départ.
    fingers(hand) { for (const [m, k] of keys) { k.querySelector('b')?.remove(); if (hand?.[m]) k.querySelector('.label')?.prepend(h('b', {}, hand[m])); } },
    destroy() { release(); unplug(); on.forEach(([n, f]) => window.removeEventListener(n, f)); } };
}

/* ---------- Jeu libre ---------- */
function freePiano(root) {
  let octave = 0, sustain = false, width = window.innerWidth;
  const board = pianoBoard({ glide: true, sustain: () => sustain });
  const build = () => {
    const w = window.innerWidth;
    if (kid()) board.build(60, w >= 900 ? 76 : 72); else if (w >= 1000) board.build(48, 84); else board.build((w >= 560 ? 48 : 60) + octave, 72 + octave);
  };
  const shift = (d) => { const max = window.innerWidth >= 560 ? [0, 12] : [-12, 12]; octave = Math.min(max[1], Math.max(max[0], octave + d)); build(); };
  root.append(header('Jeu libre', '#piano'), h('div', { class: 'piano-screen' }, h('div', { class: 'panel' }, kid() ? h('p', { class: 'lead' }, 'Joue ce que tu veux !') : h('div', { class: 'row tools' },
    button('Octave −', () => shift(-12), { kind: 'small quiet octave' }), button('Octave +', () => shift(12), { kind: 'small quiet octave' }),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { sustain = e.target.checked; } }), 'Pédale'))), board.el));
  build();
  if (kid()) speak('Joue ce que tu veux !');
  const resize = () => { if (window.innerWidth !== width) { width = window.innerWidth; build(); } };
  window.addEventListener('resize', resize);
  return () => { sustain = false; board.destroy(); window.removeEventListener('resize', resize); };
}

/* ---------- Choix du morceau ---------- */
// Sons programmés et images animées, arrêtés ensemble.
function transport() {
  let off = [], token = 0;
  const it = {
    stop() { token++; off.forEach((f) => f()); off = []; },
    async ready() { const my = token; await Promise.all([audioReady(), loadPiano()]); return my === token; },
    // events : { t, m, dur, v } pour une note, ou { t, play }.
    play(events) {
      const ringing = new Set();
      off.push(schedule(events.map((e) => ({ t: e.t, play: (t) => { if (e.play) { e.play(t); return; } const s = playNote(e.m, { when: t, duration: e.dur, velocity: e.v }); ringing.add(s); } }))), () => ringing.forEach((s) => s()));
    },
    frames(f) { let id = 0, on = true; const g = () => { if (!on) return; f(); if (on) id = requestAnimationFrame(g); }; id = requestAnimationFrame(g); off.push(() => { on = false; cancelAnimationFrame(id); }); },
  };
  return it;
}
const within = (s, [a, b]) => s.notes.map((n, i) => ({ ...n, i })).filter((n) => !n.rest && n.at >= a - 0.01 && n.at < b - 0.01);
const tune = (list, when, beat, v = 0.8) => list.map((n) => ({ t: when(n.at), m: n.m, dur: n.dur * beat * 0.92, v }));
const backing = (s, [a, b], when, beat) => s.left.filter((x) => x.at >= a - 0.01 && x.at < b - 0.01).map((x) => ({ t: when(x.at), m: x.m, dur: x.dur * beat * 0.92, v: x.v }));

function pieces(root) {
  const run = transport(), list = SONGS[kid() ? 'enfant' : 'adulte'];
  let hearing = null;
  const box = h('div', { class: 'pieces' });
  const reset = () => box.querySelectorAll('.hear').forEach((b) => b.replaceChildren(icon('play')));
  list.forEach((s, i) => {
    if (s.niveau !== list[i - 1]?.niveau) box.append(h('h3', {}, s.niveau));
    const hear = h('button', { type: 'button', class: 'hear', 'aria-label': `Écouter le début de ${s.titre}`, onclick: async () => {
      run.stop(); reset();
      if (hearing === s) { hearing = null; return; }
      hearing = s; hear.replaceChildren(icon('stop'));
      if (!(await run.ready())) return;
      const r = s.phrases[0], beat = 60 / s.bpm, t0 = now() + 0.1, when = (p) => t0 + (p - r[0]) * beat;
      run.play([...tune(within(s, r), when, beat), ...backing(s, r, when, beat)]);
      run.frames(() => { if (now() > when(r[1]) + 0.2) { run.stop(); hearing = null; reset(); } });
    } }, icon('play'));
    box.append(h('div', { class: 'piece' }, hear, h('a', { class: 'open', href: `#piano/${s.id}` }, h('strong', {}, s.titre), h('small', {}, s.info), stars(starsFor(`piano/${s.id}`)))));
  });
  root.append(header('Piano'), h('div', { class: 'game' },
    h('a', { class: 'btn main', href: '#piano/libre', style: 'text-decoration:none' }, icon('piano'), kid() ? 'Je joue ce que je veux' : 'Jeu libre'),
    h('p', { class: 'lead' }, kid() ? 'Ou écoute, puis choisis ta chanson.' : 'Ou apprenez un morceau, du plus simple au plus exigeant.'), box, midiPanel()));
  if (kid()) speak('Écoute, puis choisis ta chanson.');
  return () => run.stop();
}

/* ---------- Jouer un morceau ---------- */
const VERDICT = ['Parfait', 'Presque', 'Pas tout à fait', 'Loupé'];
const WORTH = [1, 0.8, 0.5, 0];
const mod = (a, n) => ((a % n) + n) % n;
const phraseKey = (s, i) => `${state.mode}/phrases/${s.id}/${i}`;
let skipped = false; // réglage du son passé, jusqu'à la prochaine ouverture
const small = matchMedia('(prefers-reduced-motion: reduce)');

function player(root, s) {
  const child = kid(), run = transport(), score = drawScore(s), nm = noteName;
  let mode = 'pas', part = 0, back = 0, range = s.phrases[0], speed = 0.8, opened = false, running = false, session = null;
  const aids = { Touches: true, Mélodie: child, Accords: true };
  const say = h('div', { class: 'say', role: 'status' }), acts = h('div', { class: 'acts' });
  const slot = (cls, label) => h('div', { class: `seg ${cls}`, role: 'group', 'aria-label': label });
  const modes = slot('modes', 'Façon de jouer'), parts = slot('parts7', 'Phrase'), tempo = slot('tempo', 'Vitesse'), aid = h('div', { class: 'aids' });
  const legend = h('div', { class: 'legend' }, VERDICT.map((v, i) => h('span', { html: `<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="${SIGN[i]}" style="stroke:var(--m${i})"/></svg>` }, v)));
  const board = pianoBoard({ onpress: (m, at) => session?.(m, at) });
  const body = h('div', { class: 'perform' }, modes, parts, score.node, legend, say, tempo, aid, acts);
  root.append(header(s.titre, '#piano'), body, board.el);
  const ms = s.notes.filter((n) => !n.rest).map((n) => n.m);
  let lo = Math.min(...ms), hi = Math.max(...ms);
  if (isBlack(lo)) lo--;
  if (isBlack(hi)) hi++;
  // Huit touches blanches au moins, davantage sur un grand écran.
  const whites = () => { let n = 0; for (let m = lo; m <= hi; m++) if (!isBlack(m)) n++; return n; };
  while (whites() < (window.innerWidth >= 900 ? 12 : 8)) { hi++; if (isBlack(hi)) hi++; }
  board.build(lo, hi);

  const tell = (k, a, st = null) => fill(say, st !== null && stars(st), h('span', {}, child ? k : a));
  const seg = (box, items, cur, pick) => box.replaceChildren(...items.map(([id, t, cls, label]) => h('button', { type: 'button', class: cls || null, 'aria-pressed': String(id === cur), 'aria-label': label, onclick: () => pick(id) }, t)));
  const buttons = (...list) => fill(acts, !running && h('button', { type: 'button', class: 'btn gear', 'aria-label': 'Vitesse et aides', 'aria-expanded': String(opened), onclick: (e) => { opened = !opened; e.currentTarget.setAttribute('aria-expanded', String(opened)); paint(); } }, icon('gear')),
    ...list.map(([t, f, kind]) => button(t, f, { kind })));

  function paint() {
    seg(modes, [['ecoute', 'Écouter'], ['pas', 'Pas à pas'], ['rythme', 'En rythme']], mode, (m) => { mode = m; halt(); if (m === 'ecoute') listen(); });
    const many = s.phrases.length > 1;
    seg(parts, [...s.phrases.map((_, i) => [i, i === part && s.phrases.length < 4 && many ? `Phrase ${i + 1}` : many ? `${i + 1}` : 'Tout le morceau', state.best[phraseKey(s, i)] ? 'ok' : '', `Phrase ${i + 1}${state.best[phraseKey(s, i)] ? ', réussie' : ''}`]), ...(many ? [['tout', 'Tout']] : [])], part,
      (i) => { part = i; range = i === 'tout' ? [s.phrases[0][0], s.phrases.at(-1)[1]] : s.phrases[i]; halt(); });
    seg(tempo, [[0.6, 'Lent'], [0.8, 'Moyen'], [1, 'Normal']], speed, (v) => { speed = v; halt(); });
    const names = { Touches: 'Touche à jouer', Mélodie: 'Mélodie', Accords: 'Accords' };
    aid.replaceChildren(...{ rythme: ['Touches', 'Mélodie', 'Accords'], pas: ['Touches'], ecoute: ['Accords'] }[mode].map((n) => h('button', { type: 'button', class: 'aid', 'aria-pressed': String(aids[n]), onclick: (e) => { aids[n] = !aids[n]; e.currentTarget.setAttribute('aria-pressed', String(aids[n])); if (mode === 'pas') session?.(null); } }, h('i'), names[n])));
    tempo.hidden = !opened || mode === 'pas';
    aid.hidden = !opened;
    legend.hidden = mode !== 'rythme';
  }
  function stop() { run.stop(); score.stop?.(); running = false; session = null; board.next(null); board.demo(null); }
  const clear = () => s.notes.forEach((_, i) => score.mark(i, null));
  function halt() {
    stop(); clear(); score.at(range[0]); paint(); board.fingers(s.hand);
    if (mode === 'pas') { steps(); return; }
    if (mode === 'ecoute') tell('Écoute bien !', 'Écoutez en suivant la partition.');
    else tell('Compte avec moi, puis joue quand la note touche la barre.', `${s.hand ? 'Placez vos doigts sur les numéros. ' : ''}Un compte, puis jouez quand la note touche la barre.`);
    buttons([mode === 'ecoute' ? 'Écouter' : 'Commencer', mode === 'ecoute' ? listen : perform, 'main']);
  }

  async function listen() {
    stop(); clear(); running = true; board.fingers(null);
    buttons(['Arrêter', halt, 'quiet']);
    if (!(await run.ready())) return;
    const list = within(s, range), beat = 60 / (s.bpm * speed), [a, b] = range, t0 = now() + 0.25, when = (p) => t0 + (p - a) * beat;
    run.play([...tune(list, when, beat), ...(aids.Accords ? backing(s, range, when, beat) : [])]);
    let last = null;
    run.frames(() => {
      const p = a + (heard(performance.now()) - t0) / beat;
      score.at(Math.max(a, Math.min(b, p)));
      const n = list.filter((x) => x.at <= p && p < x.at + x.dur * 0.92).at(-1);
      if (n !== last) { board.demo(n ? n.m : null); last = n; }
      if (p > b + 0.3) { stop(); score.at(a); tell('À toi maintenant !', 'À vous de jouer.'); buttons(['Réécouter', listen, 'quiet'], ['Pas à pas', () => { mode = 'pas'; halt(); }, 'main']); }
    });
  }

  // Pas à pas : la partition attend la bonne touche.
  function steps() {
    const list = within(s, range);
    let i = 0, wrong = 0;
    const show = () => { const n = list[i]; if (small.matches) score.at(n.at); else score.glide(n.at); board.next(aids.Touches ? n.m : null); };
    tell(s.hand ? 'Pose tes doigts sur les numéros, puis joue.' : 'Joue la touche qui brille.', s.hand ? 'Placez vos doigts sur les numéros. La partition vous attend.' : 'Jouez la note sur la barre. La partition vous attend.');
    buttons(['Écouter la phrase', () => { mode = 'ecoute'; halt(); listen(); }, 'quiet']);
    show();
    session = (m) => {
      if (!list[i]) return true;
      if (m === null) { show(); return true; }
      if (m !== list[i].m) { wrong++; tell('Pas celle-là, regarde la partition.', `Vous avez joué ${nm(m)}, il fallait ${nm(list[i].m)}.`); return false; }
      if (i === 0) board.fingers(null);
      score.mark(list[i].i, 0); i++;
      if (i < list.length) { tell('Oui !', `Mesure ${Math.max(1, Math.floor(list[i].at / s.beats + 0.001) + 1)}`); show(); return true; }
      board.next(null); session = null;
      result({ id: `piano/${s.id}`, n: 0 }); // un peu de points, et la mission du jour
      tell('Bravo ! Et maintenant, en rythme ?', wrong ? `Terminé, avec ${wrong} fausse${wrong > 1 ? 's' : ''} note${wrong > 1 ? 's' : ''}.` : 'Terminé sans fausse note.');
      buttons(['Encore', halt, 'quiet'], ['En rythme', () => { mode = 'rythme'; if (part === 'mesure') { part = back; range = s.phrases[back]; } halt(); }, 'main']);
      return true;
    };
  }

  // En rythme : la partition n'attend pas, chaque note reçoit sa couleur.
  async function perform() {
    if (!state.calibrated && !skipped) {
      stop();
      const panel = h('div', { class: 'game' }, calibrationPanel(() => { panel.remove(); body.hidden = board.el.hidden = false; skipped = true; perform(); }));
      body.hidden = board.el.hidden = true;
      root.append(panel);
      return;
    }
    stop(); clear(); running = true;
    buttons(['Arrêter', halt, 'quiet']);
    if (!(await run.ready())) return;
    const list = within(s, range), beat = 60 / (s.bpm * speed), [a, b] = range, u = s.unit;
    const lead = s.beats * (s.beats < 2 ? 2 : 1) + mod(a, s.beats), t0 = now() + 0.3 + lead * beat, when = (p) => t0 + (p - a) * beat;
    const got = new Map(), devs = [];
    let extra = 0;
    // Deux notes identiques et rapprochées se partagent le temps qui les sépare.
    const tol = (n, k) => Math.min(child ? 0.3 : 0.24, ...[list[k - 1], list[k + 1]].filter((q) => q?.m === n.m).map((q) => Math.abs(q.at - n.at) * beat * 0.48));
    const clicks = [];
    for (let p = a - lead; p < a - 0.01; p += u) { const first = mod(p + 0.001, s.beats) < 0.01; clicks.push({ t: when(p), play: (t) => playDrum(first ? 'tock' : 'tick', t) }); }
    run.play([...clicks, ...(aids.Mélodie ? tune(list, when, beat, 0.3) : []), ...(aids.Accords ? backing(s, range, when, beat) : [])]);
    session = (m, at) => {
      const t = heard(at);
      let best = null;
      list.forEach((n, k) => { if (n.m !== m || got.has(n.i)) return; const d = t - when(n.at); if (Math.abs(d) < tol(n, k) && (!best || Math.abs(d) < Math.abs(best.d))) best = { n, d }; });
      if (!best) { if (t > when(a) - 0.3 && t < when(b) - 0.15) { extra++; return false; } return true; }
      const v = grade(best.d, child);
      got.set(best.n.i, v); devs.push(best.d); score.mark(best.n.i, v);
      tell(VERDICT[v], v ? `${VERDICT[v]}, un peu ${best.d < 0 ? 'tôt' : 'tard'}` : VERDICT[v]);
      return true;
    };
    let shown = '';
    run.frames(() => {
      const t = heard(performance.now()), p = a + (t - t0) / beat;
      score.at(p);
      if (p < a) {
        const txt = p < a - lead ? '…' : `${Math.floor(mod(p, s.beats) / u + 0.001) + 1}`;
        if (txt !== shown) { shown = txt; fill(say, h('strong', { class: 'cpt' }, txt), h('span', {}, child ? 'Prépare tes doigts' : 'Préparez-vous')); }
      } else if (shown) { shown = ''; if (!got.size) tell('Joue !', 'Jouez'); board.fingers(null); }
      list.forEach((n, k) => { if (!got.has(n.i) && t > when(n.at) + tol(n, k) + 0.02) { got.set(n.i, 3); score.mark(n.i, 3); } });
      const n = aids.Touches && list.find((x) => !got.has(x.i));
      board.next(n && n.at - p < (child ? 1.2 : 1) ? n.m : null);
      if (p > b + 0.2 && got.size === list.length) finish(list, got, devs, extra);
    });
  }
  function finish(list, got, devs, extra) {
    stop();
    const r = Math.max(0, list.reduce((x, n) => x + WORTH[got.get(n.i)], 0) - 0.5 * extra) / list.length;
    const n = r >= 0.85 ? 3 : r >= 0.65 ? 2 : r >= 0.35 ? 1 : 0, hit = list.filter((x) => got.get(x.i) < 3).length;
    const mean = devs.length ? Math.round((1000 * devs.reduce((x, d) => x + d, 0)) / devs.length) : 0;
    if (n) for (const i of part === 'tout' ? s.phrases.keys() : [part]) state.best[phraseKey(s, i)] = Math.max(state.best[phraseKey(s, i)] || 0, n);
    save();
    // Les étoiles du morceau attendent que chaque phrase soit réussie.
    const all = Math.min(...s.phrases.map((_, i) => state.best[phraseKey(s, i)] || 0));
    if (n && all) recordStars(`piano/${s.id}`, all); else result({ id: `piano/${s.id}`, n });
    paint();
    const miss = list.find((x) => got.get(x.i) >= 2);
    score.glide(miss ? miss.at : range[0]);
    const loss = new Map();
    list.forEach((x) => { const q = Math.max(0, Math.floor(x.at / s.beats + 0.001)); loss.set(q, (loss.get(q) || 0) + 1 - WORTH[got.get(x.i)]); });
    const [worst, lost] = [...loss].sort((x, y) => y[1] - x[1])[0];
    tell(n === 3 ? 'Magnifique !' : n ? 'Bien joué ! Encore une fois ?' : 'On essaie plus lentement ?',
      `${hit} note${hit > 1 ? 's' : ''} sur ${list.length}${extra ? `, ${extra} fausse${extra > 1 ? 's' : ''}` : ''}. ${!devs.length ? 'Essayez plus lentement.' : Math.abs(mean) < 15 ? 'Vous êtes bien calé sur le tempo.' : `En moyenne ${Math.abs(mean)} ms trop ${mean < 0 ? 'tôt' : 'tard'}.`}`, n);
    const fix = nudge(devs);
    if (fix) say.append(fix);
    if (child) speak(n === 3 ? 'Magnifique !' : 'Bien joué !');
    const review = [`Revoir la mesure ${worst + 1}`, () => { back = typeof part === 'number' ? part : 0; part = 'mesure'; range = [Math.max(range[0], worst * s.beats), Math.min(range[1], (worst + 1) * s.beats)]; mode = 'pas'; halt(); }, 'main'];
    const more = typeof part === 'number' && part < s.phrases.length - 1;
    buttons(['Rejouer', perform, 'quiet'], !child && lost >= 0.9 && n < 3 ? review : more && n ? ['Phrase suivante', () => { part++; range = s.phrases[part]; halt(); }, 'main'] : ['Autres morceaux', () => { location.hash = 'piano'; }, 'main']);
  }

  // À l'arrêt, on fait glisser la partition au doigt pour revoir ses notes.
  let drag = null;
  score.node.addEventListener('pointerdown', (e) => { if (running || mode === 'pas') return; score.stop?.(); drag = { x: e.clientX, p: score.pos }; score.node.setPointerCapture(e.pointerId); });
  score.node.addEventListener('pointermove', (e) => { if (drag) score.at(Math.min(range[1], Math.max(range[0], drag.p - (e.clientX - drag.x) / score.px))); });
  for (const n of ['pointerup', 'pointercancel']) score.node.addEventListener(n, () => { drag = null; });
  const hide = () => { if (document.hidden && running) halt(); };
  document.addEventListener('visibilitychange', hide);

  loadPiano();
  halt();
  if (child) speak(s.hand ? 'Pose tes doigts sur les numéros, puis joue.' : 'Joue la touche qui brille.');
  return () => { stop(); board.destroy(); document.removeEventListener('visibilitychange', hide); };
}

export function pianoScreen(root, arg) {
  loadPiano();
  if (arg === 'libre') return freePiano(root);
  const s = SONGS[kid() ? 'enfant' : 'adulte'].find((x) => x.id === arg);
  return s ? player(root, s) : pieces(root);
}

/* ---------- Batterie ---------- */
const PADS = [
  { id: 'crash', nom: 'Cymbale', code: 'KeyT', c: 'n4' },
  { id: 'open', nom: 'Charleston ouvert', court: 'Tchii', code: 'KeyY', c: 'n5' },
  { id: 'hat', nom: 'Charleston fermé', court: 'Tss', code: 'KeyU', c: 'n7' },
  { id: 'tom', nom: 'Tom aigu', court: 'Tom', code: 'KeyG', c: 'n9' },
  { id: 'floor', nom: 'Tom grave', court: 'Gros tom', code: 'KeyH', c: 'n11' },
  { id: 'clap', nom: 'Clap', court: 'Clap', code: 'KeyJ', c: 'n2' },
  { id: 'kick', nom: 'Grosse caisse', court: 'Boum', code: 'KeyV', c: 'n0' },
  { id: 'snare', nom: 'Caisse claire', court: 'Tac', code: 'KeyB', c: 'n2b' },
];

export function drumScreen(root) {
  const pads = PADS.filter((p) => !kid() || !['open', 'floor'].includes(p.id));
  const els = new Map();
  let timer = null;
  let bpm = kid() ? 80 : 90;

  const hit = (p) => {
    playDrum(p.id);
    const el = els.get(p.id);
    el.classList.remove('hit');
    void el.offsetWidth; // relance l'animation
    el.classList.add('hit');
  };
  const grid = h('div', { class: 'pads' }, pads.map((p) => {
    const el = h('button', {
      type: 'button', class: `pad ${p.c} pad-${p.id}`,
      onpointerdown: (e) => { e.preventDefault(); hit(p); },
      onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); hit(p); } },
    }, h('span', {}, kid() ? p.court || p.nom : p.nom));
    els.set(p.id, el);
    return el;
  }));

  const btn = button('Métronome', toggle, { kind: 'small', ic: 'play' });
  const out = h('output', {}, `${bpm}`);
  function toggle() {
    if (timer) { clearInterval(timer); timer = null; } else {
      let next = now() + 0.1;
      let i = 0;
      timer = setInterval(() => {
        while (next < now() + 0.15) { playDrum(i % 4 ? 'tick' : 'tock', next); next += 60 / bpm; i++; }
      }, 30);
    }
    btn.classList.toggle('on', !!timer);
    btn.setAttribute('aria-pressed', String(!!timer));
    btn.firstChild.replaceWith(icon(timer ? 'stop' : 'play'));
  }
  const kd = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    const p = pads.find((x) => x.code === e.code);
    if (p) hit(p);
  };
  window.addEventListener('keydown', kd);

  root.append(header('Batterie'), h('div', { class: 'drum-screen' },
    h('div', { class: 'row tools' }, btn,
      h('label', { class: 'tempo' }, h('input', { type: 'range', min: 50, max: 160, value: bpm, 'aria-label': 'Tempo', oninput: (e) => { bpm = Number(e.target.value); out.textContent = bpm; } }), out, kid() ? '' : ' à la noire')),
    grid));
  if (kid()) speak('Tape sur les tambours !');
  return () => { clearInterval(timer); window.removeEventListener('keydown', kd); };
}
