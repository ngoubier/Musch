// Guitare et basse : un manche à toucher, des accords à placer, des suites à jouer en rythme.
import { h, fill, header, button, stars, speak, reminder } from './ui.js';
import { kid, state, starsFor, recordStars } from './store.js';
import { noteName, nameClass } from './notes.js';
import { audioReady, loadStrings, playString, playDrum, playSynth, schedule, now, heard } from './audio.js';
import { grade } from './loop.js';
import { calibrationPanel, nudge } from './calibration.js';

export const TUNING = { guitare: [40, 45, 50, 55, 59, 64], basse: [28, 33, 38, 43] };
const FRETS = { guitare: 4, basse: 5 };
// De la corde grave à la corde aiguë : case, 0 à vide, x muette. Puis le doigt.
const shape = (nom, frets, doigts) => ({ nom, f: [...frets].map((c) => (c === 'x' ? null : Number(c))), d: [...doigts].map((c) => (c === '-' ? '' : c)) });
export const CHORDS = {
  Em: shape('mi mineur', '022000', '-23---'), E: shape('mi majeur', '022100', '-231--'), Am: shape('la mineur', 'x02210', '--231-'), A: shape('la majeur', 'x02220', '--123-'),
  Dm: shape('ré mineur', 'xx0231', '---231'), D: shape('ré majeur', 'xx0232', '---132'), C: shape('do majeur', 'x32010', '-32-1-'), G: shape('sol majeur', '320003', '21---3'),
  // Trois cordes aiguës seulement, pour les petites mains.
  do: shape('do', 'xxx010', '----1-'), sol: shape('sol', 'xxx003', '-----3'), mi: shape('mi', 'xxx000', '------'), la: shape('la', 'xxx210', '---21-'),
};
const label = (c) => (c[0] === c[0].toLowerCase() ? cap(CHORDS[c].nom) : state.names === 'en' ? c : cap(CHORDS[c].nom).replace(' majeur', ''));
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const notes = (frets) => frets.map((f, s) => (f === null ? null : TUNING.guitare[s] + f));
// Gratter : les cordes s'enchaînent en quelques centièmes.
export function strum(frets, when = 0, velocity = 0.75, up = false) {
  const t = Math.max(when, now()), list = notes(frets).filter((m) => m !== null);
  const cuts = (up ? list.reverse() : list).map((m, i) => playString('guitare', m, { when: t + i * 0.022, velocity: velocity * 0.62 }));
  return () => cuts.forEach((c) => c());
}
export const strumChord = (c, d = 0, v = 0.75) => [d, (t) => strum(CHORDS[c].f, t, v)];

/* ---------- Le manche ---------- */
// Cordes en colonnes, la plus grave à gauche, comme sur une grille d'accord. oncase(corde, case, événement).
function neck(k, oncase) {
  const strings = TUNING[k], cells = new Map();
  const el = h('div', { class: `neck ${k}`, role: 'group', 'aria-label': `Manche de ${k}`, style: `--s:${strings.length}` });
  for (let f = 0; f <= FRETS[k]; f++) strings.forEach((open, s) => {
    const c = h('button', { type: 'button', class: f ? 'case' : 'case vide', 'data-s': s, 'data-f': f, 'aria-label': `${noteName(open + f)}, corde ${strings.length - s}, ${f ? `case ${f}` : 'à vide'}`, onpointerdown: (e) => { e.preventDefault(); oncase(s, f, e); }, onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); oncase(s, f, e); } } }, h('i'));
    cells.set(`${s}-${f}`, c); el.append(c);
  });
  const each = (f) => cells.forEach((c, id) => f(c, ...id.split('-').map(Number)));
  return { el, cells, ring(s, f) { const c = cells.get(`${s}-${f}`); c.classList.remove('sonne'); void c.offsetWidth; c.classList.add('sonne'); },
    // frets : doigts posés ; hint : accord montré en transparence.
    show(frets, hint = null, doigts = null) { each((c, s, f) => {
      const on = frets[s] === f && f > 0, ghost = !on && hint?.[s] === f && f > 0;
      c.classList.toggle('pose', on); c.classList.toggle('aide', ghost);
      c.firstChild.textContent = f === 0 ? (frets[s] === null ? '×' : frets[s] === 0 ? '○' : '') : (on || ghost) && doigts?.[s] ? doigts[s] : '';
    }); },
    target(s, f) { each((c, a, b) => c.classList.toggle('cible', a === s && b === f)); },
    names(on) { el.classList.toggle('nomme', !!on); if (on) each((c, s, f) => { c.firstChild.textContent = noteName(strings[s] + f); }); } };
}
// Zone à gratter : toucher joue tout l'accord, glisser fait sonner chaque corde traversée.
function strumZone(frets, onstrum = () => {}) {
  const el = h('div', { class: 'gratte', role: 'button', tabindex: 0, 'aria-label': 'Gratter les cordes' }, TUNING.guitare.map(() => h('i')), h('span', {}, 'Gratter'));
  let last = null, moved = false;
  const at = (e) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(5, Math.floor(((e.clientX - r.left) / r.width) * 6))); };
  const pluck = (s) => { const m = notes(frets())[s]; if (m === null) return; playString('guitare', m, { velocity: 0.6 }); const i = el.children[s]; i.classList.remove('sonne'); void i.offsetWidth; i.classList.add('sonne'); };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); last = at(e); moved = false; });
  el.addEventListener('pointermove', (e) => { if (last === null) return; const s = at(e); if (s === last) return; if (!moved) { moved = true; pluck(last); } for (let i = last; i !== s;) { i += Math.sign(s - last); pluck(i); } last = s; });
  el.addEventListener('pointerup', () => { if (last === null) return; if (!moved) all(); last = null; onstrum(); });
  el.addEventListener('pointercancel', () => { last = null; });
  el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); all(); onstrum(); } });
  const all = () => { strum(frets()); [...el.querySelectorAll('i')].forEach((i, s) => { if (frets()[s] !== null) { i.classList.remove('sonne'); void i.offsetWidth; i.classList.add('sonne'); } }); };
  return el;
}

/* ---------- Jouer en rythme ---------- */
// events : { at, key }, en temps. Chaque geste reçoit une couleur. Renvoie { press, stop }.
const WORTH = [1, 0.8, 0.5, 0], VERDICT = ['Parfait', 'Presque', 'Pas tout à fait', 'Loupé'];
async function timed({ events, bpm, beats, length, band, onbeat, onmark, onend }) {
  const b = 60 / bpm, child = kid(), tol = child ? 0.3 : 0.24, got = new Map(), devs = [];
  let extra = 0, on = true, raf = 0, cancel = () => {};
  const me = { press(key, at) {
    if (!on || !t0) return null;
    const t = heard(at);
    let best = null;
    events.forEach((e, i) => { const d = t - (t0 + e.at * b); if (e.key === key && !got.has(i) && Math.abs(d) < tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { i, d }; });
    if (!best) { if (t > t0 - 0.2 && t < t0 + length * b - 0.2) extra++; return null; }
    const v = grade(best.d, child); got.set(best.i, v); devs.push(best.d); onmark(best.i, v, VERDICT[v]); return v;
  }, stop() { on = false; cancelAnimationFrame(raf); cancel(); } };
  let t0 = 0;
  Promise.all([audioReady(), loadStrings()]).then(() => {
    if (!on) return;
    const from = now() + 0.3; t0 = from + beats * b;
    cancel = schedule([...Array.from({ length: beats }, (_, i) => ({ t: from + i * b, play: (t) => playDrum(i ? 'tick' : 'tock', t) })), ...band.map(([at, f]) => ({ t: t0 + at * b, play: (t) => f(t, b) }))]);
    const frame = () => {
      if (!on) return;
      const t = heard(performance.now()), p = (t - t0) / b;
      onbeat(p);
      events.forEach((e, i) => { if (!got.has(i) && t > t0 + e.at * b + tol) { got.set(i, 3); onmark(i, 3, VERDICT[3]); } });
      if (p > length && got.size === events.length) {
        me.stop();
        const r = Math.max(0, [...got.values()].reduce((a, v) => a + WORTH[v], 0) - 0.5 * extra) / events.length, ms = devs.length ? Math.round((1000 * devs.reduce((a, d) => a + d, 0)) / devs.length) : 0;
        onend({ fix: nudge(devs), n: r >= 0.85 ? 3 : r >= 0.65 ? 2 : r >= 0.35 ? 1 : 0, hit: [...got.values()].filter((v) => v < 3).length, total: events.length, trend: !devs.length ? 'Ralentissez, et guettez le premier temps.' : Math.abs(ms) < 15 ? 'Vous êtes bien calé.' : `En moyenne ${Math.abs(ms)} ms trop ${ms < 0 ? 'tôt' : 'tard'}.` });
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    frame();
  });
  return me;
}
const drums = (bars, beats = 4) => Array.from({ length: bars * beats }, (_, i) => [[i, (t) => playDrum('hat', t, 0.3)], i % 4 === 0 && [i, (t) => playDrum('kick', t, 0.5)], i % 4 === 2 && [i, (t) => playDrum('snare', t, 0.3)]]).flat().filter(Boolean);
const ROOT = { do: 48, sol: 43, mi: 40, la: 45, C: 48, G: 43, D: 50, Em: 40, Am: 45, Dm: 50, E: 40, A: 45 };

const SUITES = {
  guitare: {
    enfant: [{ id: 'suite1', nom: 'Ma première chanson', desc: 'Trois accords très doux', bpm: 66, bars: ['do', 'do', 'sol', 'sol', 'la', 'la', 'sol', 'do'] }],
    adulte: [{ id: 'suite1', nom: 'Quatre accords', desc: 'Sol, ré, mi mineur, do : des centaines de chansons', bpm: 72, bars: ['G', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C'] },
      { id: 'suite2', nom: 'En mineur', desc: 'La mineur, ré mineur, mi, deux accords par mesure', bpm: 76, half: true, bars: ['Am', 'Dm', 'Am', 'E', 'Am', 'Dm', 'E', 'Am', 'Am', 'Dm', 'Am', 'E', 'Dm', 'E', 'Am', 'Am'] }],
  },
  // Basse : [temps, corde, case]
  basse: {
    enfant: [{ id: 'suite1', nom: 'Les pas du géant', desc: 'De grosses notes lentes', bpm: 66, bars: 4, line: [[0, 1, 3], [2, 1, 3], [4, 1, 0], [6, 1, 0], [8, 0, 3], [10, 0, 3], [12, 1, 3], [14, 1, 3]] }],
    adulte: [{ id: 'suite1', nom: 'Fondamentales', desc: 'Avec la grosse caisse, deux notes par mesure', bpm: 84, bars: 4, line: [[0, 0, 3], [2, 0, 3], [4, 1, 5], [6, 1, 5], [8, 0, 0], [10, 0, 0], [12, 1, 3], [14, 1, 3]] },
      { id: 'suite2', nom: 'Basse marchante', desc: 'Une note par temps, sur un blues en la', bpm: 88, bars: 4, line: [[0, 1, 0], [1, 1, 4], [2, 2, 2], [3, 2, 4], [4, 2, 0], [5, 2, 4], [6, 3, 2], [7, 3, 4], [8, 1, 0], [9, 1, 4], [10, 2, 2], [11, 1, 4], [12, 0, 0], [13, 0, 4], [14, 1, 2], [15, 0, 4]] }],
  },
};
let skipped = false; // réglage du son passé, jusqu'à la prochaine ouverture

export const guitarScreen = (root, arg) => strings(root, 'guitare', arg);
export const bassScreen = (root, arg) => strings(root, 'basse', arg);
function strings(root, k, arg) {
  const child = kid(), body = h('div', { class: 'game cordes' }), suites = SUITES[k][child ? 'enfant' : 'adulte'], suite = suites.find((s) => s.id === arg);
  let stop = () => {};
  root.append(header(k === 'guitare' ? 'Guitare' : 'Basse', arg ? `#${k}` : '#jouer'), body);
  loadStrings();
  const page = suite ? () => play(suite) : { libre: free, accords: k === 'guitare' && place, notes: k === 'basse' && find }[arg];
  if (page) page(); else menu();
  return () => stop();

  function menu() {
    const row = (id, nom, desc, st = true) => h('a', { class: 'level', href: `#${k}/${id}`, style: 'text-decoration:none' }, h('strong', {}, nom), h('span', {}, desc), st && stars(starsFor(`${k}/${id}`)));
    const t = k === 'guitare' ? (child ? 'Pose tes doigts, puis gratte les cordes.' : 'Les accords ouverts, de la main gauche à la main droite.') : child ? 'La basse, ce sont les gros pas de la musique.' : 'Le manche, puis le jeu avec la batterie.';
    fill(body, h('p', { class: 'lead' }, t), h('div', { class: 'levels' }, row('libre', 'Jeu libre', k === 'guitare' ? 'Choisir un accord, gratter' : 'Toucher les cordes', false),
      k === 'guitare' ? row('accords', child ? 'Pose l’accord' : 'Placer les accords', child ? 'Avec l’aide, puis sans' : 'Avec la grille, puis de mémoire') : row('notes', child ? 'Trouve la note' : 'Les notes du manche', child ? 'Sur les grosses cordes' : 'Du mi grave au do'),
      suites.map((s) => row(s.id, s.nom, s.desc))));
    if (child) speak(t);
  }

  function free() {
    const names = child ? ['do', 'sol', 'la', 'mi'] : ['Em', 'Am', 'Dm', 'E', 'A', 'D', 'C', 'G'];
    let frets = k === 'guitare' ? [...CHORDS[names[0]].f] : TUNING.basse.map(() => 0);
    const say = h('p', { class: 'lead say', role: 'status' });
    const board = neck(k, (s, f) => {
      if (k === 'guitare') { frets[s] = frets[s] === f ? (f ? 0 : null) : f; paint(); if (frets[s] !== null) { playString(k, TUNING[k][s] + frets[s], {}); board.ring(s, frets[s]); } } else { playString(k, TUNING[k][s] + f, { velocity: 0.9 }); board.ring(s, f); say.textContent = noteName(TUNING[k][s] + f); }
    });
    const chips = h('div', { class: 'grilles', role: 'group', 'aria-label': 'Accords' });
    function paint() {
      const same = names.find((c) => CHORDS[c].f.join() === frets.join());
      fill(chips, ...names.map((c) => h('button', { type: 'button', 'aria-pressed': String(c === same), onclick: () => { frets = [...CHORDS[c].f]; paint(); strum(frets); } }, label(c))));
      board.show(frets, null, same && CHORDS[same].d);
      say.textContent = same ? `${cap(CHORDS[same].nom)}.` : child ? 'Un accord inventé !' : 'Votre propre doigté.';
    }
    if (k === 'guitare') { paint(); fill(body, chips, board.el, strumZone(() => frets), say); } else { board.names(true); say.textContent = child ? 'Touche une corde.' : 'Chaque case monte d’un demi-ton.'; fill(body, board.el, say); }
    body.append(reminder(`${k}/libre`) || '');
  }

  /* ---------- Placer un accord ---------- */
  function place() {
    const list = child ? ['do', 'sol', 'la'] : ['Em', 'Am', 'D', 'G', 'C'], rounds = [...list.map((c) => [c, true]), ...[...list].reverse().map((c) => [c, false])];
    let q = 0, wrong = 0, frets = [], ready = false, timer = 0;
    const title = h('h2'), say = h('p', { class: 'lead say', role: 'status' }), dots = h('div', { class: 'dots' }), help = button('Montrer la grille', () => { wrong++; board.show(frets, CHORDS[rounds[q][0]].f, CHORDS[rounds[q][0]].d); }, { kind: 'small quiet' });
    const board = neck(k, (s, f) => {
      const c = CHORDS[rounds[q][0]];
      if (ready || c.f[s] === null) return;
      frets[s] = frets[s] === f ? 0 : f;
      playString(k, TUNING[k][s] + frets[s], {});
      if (frets[s] && frets[s] !== c.f[s]) { wrong++; say.textContent = child ? 'Pas là, essaie une autre case.' : c.f[s] ? 'Bonne corde, autre case.' : 'Cette corde reste à vide.'; } else say.textContent = '';
      ready = c.f.every((x, i) => x === frets[i]);
      board.show(frets, rounds[q][1] ? c.f : null, c.d);
      if (ready) { say.textContent = child ? 'Oui ! Maintenant, gratte !' : 'En place. Grattez.'; help.hidden = true; zone.classList.add('pret'); }
    });
    const zone = strumZone(() => frets, () => { if (!ready || timer) return; timer = setTimeout(() => { timer = 0; q++; if (q < rounds.length) ask(); else end(); }, 900); });
    function ask() {
      const [c, aid] = rounds[q], sh = CHORDS[c];
      ready = false; frets = sh.f.map((x) => (x === null ? null : 0)); zone.classList.remove('pret');
      title.textContent = aid ? label(c) : `${label(c)}, de mémoire`; help.hidden = aid;
      say.textContent = aid ? (child ? 'Pose tes doigts sur les ronds.' : 'Posez les doigts indiqués, puis grattez.') : child ? 'Tu t’en souviens ?' : 'Retrouvez les cases sans la grille.';
      fill(dots, ...rounds.map((_, i) => h('i', { class: i < q ? 'past' : i === q ? 'cur' : '' })));
      board.show(frets, aid ? sh.f : null, sh.d);
      if (child) speak(title.textContent);
    }
    function end() {
      const n = wrong <= 1 ? 3 : wrong <= 4 ? 2 : 1; recordStars('guitare/accords', n);
      const t = n === 3 ? (child ? 'Tes doigts connaissent le chemin !' : 'Ces accords sont en place.') : child ? 'Bravo ! Encore une fois ?' : 'Refaites la série : la mémoire des doigts vient en répétant.';
      fill(body, h('div', { class: 'end' }, stars(n), h('h2', {}, t), h('div', { class: 'row center' }, button('Recommencer', () => { fill(body); place(); }, { kind: 'main' }), h('a', { class: 'btn quiet', href: '#guitare', style: 'text-decoration:none' }, 'Autres exercices'))));
      if (child) speak(t);
    }
    stop = () => clearTimeout(timer);
    fill(body, dots, title, board.el, zone, say, help, reminder('guitare/accords'));
    ask();
  }

  /* ---------- Trouver une note ---------- */
  function find() {
    const pool = child ? [40, 43, 45, 48].map((m) => m - 12) : [28, 29, 31, 33, 35, 36, 38, 40, 41, 43, 45, 48], total = child ? 6 : 10;
    let q = 0, good = 0, tries = 0, goal = 0, timer = 0;
    const title = h('h2'), say = h('p', { class: 'lead say', role: 'status' }), dots = h('div', { class: 'dots' });
    const board = neck(k, (s, f) => {
      if (timer) return;
      const m = TUNING.basse[s] + f; playString(k, m, { velocity: 0.9 }); board.ring(s, f);
      if (m % 12 === goal % 12) { if (!tries) good++; board.target(s, f); say.textContent = child ? 'Oui !' : 'Juste.'; timer = setTimeout(() => { timer = 0; q++; if (q < total) ask(); else end(); }, 750); return; }
      tries++; say.textContent = tries > 1 ? (child ? 'Regarde la case qui brille.' : 'La voici.') : `C’était ${noteName(m)}. ${child ? 'Cherche encore.' : 'Encore un essai.'}`;
      if (tries > 1) { const s2 = TUNING.basse.findIndex((o) => goal - o >= 0 && goal - o <= FRETS.basse); board.target(s2, goal - TUNING.basse[s2]); }
    });
    function ask() { const old = goal; do goal = pool[Math.floor(Math.random() * pool.length)]; while (goal === old); tries = 0; board.target(-1, -1); title.textContent = child ? `Trouve ${noteName(goal)}` : `Jouez ${noteName(goal)}`; title.dataset.but = goal; if (!q) say.textContent = child ? 'Les cordes à vide : mi, la, ré, sol.' : 'À vide, de gauche à droite : mi, la, ré, sol.'; else say.textContent = ''; fill(dots, ...Array.from({ length: total }, (_, i) => h('i', { class: i < q ? 'past' : i === q ? 'cur' : '' }))); if (child) speak(title.textContent); }
    function end() {
      const n = good === total ? 3 : good >= total * 0.7 ? 2 : 1; recordStars('basse/notes', n);
      fill(body, h('div', { class: 'end' }, stars(n), h('h2', {}, `${good} du premier coup sur ${total}`), h('div', { class: 'row center' }, button('Recommencer', () => { fill(body); find(); }, { kind: 'main' }), h('a', { class: 'btn quiet', href: '#basse', style: 'text-decoration:none' }, 'Autres exercices'))));
    }
    stop = () => clearTimeout(timer);
    fill(body, dots, title, board.el, say, reminder('basse/notes'));
    ask();
  }

  /* ---------- Une suite en rythme ---------- */
  function play(s) {
    if (!state.calibrated && !skipped) { fill(body, calibrationPanel(() => { skipped = true; fill(body); play(s); })); return; }
    const guitar = k === 'guitare', step = s.half ? 2 : 4, events = guitar ? s.bars.map((c, i) => ({ at: i * step, key: c })) : s.line.map(([at, a, f]) => ({ at, key: `${a}-${f}` }));
    const length = guitar ? s.bars.length * step : s.bars * 4, set = guitar ? [...new Set(s.bars)] : [];
    let run = null, token = 0;
    const lane = h('div', { class: 'voie', style: `--c:${s.half || events.length > 8 ? 8 : 4}` }), say = h('p', { class: 'lead say', role: 'status' });
    const cells = events.map((e) => h('div', {}, guitar ? label(e.key).replace(' mineur', ' m') : noteName(TUNING.basse[e.key.split('-')[0]] + Number(e.key.split('-')[1])), h('b')));
    fill(lane, ...cells);
    const ready = child ? (guitar ? 'Compte jusqu’à 4, puis touche l’accord qui s’allume.' : 'Compte jusqu’à 4, puis touche la case qui brille.') : guitar ? 'Un compte, puis l’accord au premier temps de chaque case.' : 'Un compte, puis chaque note à son temps.';
    const board = guitar ? null : neck(k, (a, f, e) => { playString(k, TUNING.basse[a] + f, { velocity: 0.95 }); board.ring(a, f); run?.press(`${a}-${f}`, e.timeStamp || performance.now()); });
    const pads = guitar && h('div', { class: 'accords' }, set.map((c, i) => h('button', { type: 'button', class: nameClass(label(c)), 'data-c': c, onpointerdown: (e) => { e.preventDefault(); hit(c, e); }, onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); hit(c, e); } } }, label(c), h('small', {}, String(i + 1)))));
    const hit = (c, e) => { strum(CHORDS[c].f, 0, 0.85); const b = pads.querySelector(`[data-c="${c}"]`); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); run?.press(c, e.timeStamp || performance.now()); };
    const key = (e) => { const c = guitar && !e.repeat && set[Number(e.key) - 1]; if (c) hit(c, e); };
    window.addEventListener('keydown', key);
    const go = button('Commencer', () => (run ? halt() : start()), { kind: 'main go' });
    const light = (p) => {
      const next = events.findIndex((e) => e.at > p - 0.3);
      cells.forEach((c, i) => c.classList.toggle('cur', i === next && p > -4));
      if (guitar) pads.querySelectorAll('button').forEach((b) => b.classList.toggle('vise', next >= 0 && b.dataset.c === events[next].key));
      else if (next >= 0) board.target(...events[next].key.split('-').map(Number)); else board.target(-1, -1);
      if (p < 0) say.textContent = String(Math.max(1, Math.min(4, Math.floor(p + 4) + 1)));
      else if (/^\d$/.test(say.textContent)) say.textContent = child ? 'Joue !' : 'Jouez.';
    };
    function halt() { token++; run?.stop(); run = null; go.lastChild.textContent = 'Commencer'; say.textContent = ready; light(-9); say.textContent = ready; }
    async function start() {
      const my = ++token;
      cells.forEach((c) => { c.className = ''; }); go.lastChild.textContent = 'Arrêter'; say.textContent = '…';
      const band = [...drums(length / 4), ...(guitar ? events.map((e) => [e.at, (t, b) => playSynth(ROOT[e.key] > 47 ? ROOT[e.key] - 12 : ROOT[e.key], { when: t, duration: b * step * 0.8, type: 'triangle', volume: 0.22, cut: 700 })]) : [])];
      const r = await timed({ events, bpm: s.bpm, beats: 4, length, band, onbeat: light, onmark: (i, v, t) => { cells[i].classList.add(`m${v}`); say.textContent = t; }, onend: (x) => {
        run = null; go.lastChild.textContent = child ? 'Encore !' : 'Recommencer'; light(99); recordStars(`${k}/${s.id}`, x.n);
        const t = child ? (x.n === 3 ? 'Magnifique !' : x.n ? 'Bien joué ! Encore une fois ?' : 'On essaie encore ?') : `${x.hit} sur ${x.total}. ${x.trend}`;
        fill(say, ...[stars(x.n), h('span', {}, t), x.fix].filter(Boolean)); if (child) speak(t);
      } });
      if (my !== token) { r.stop(); return; }
      run = r;
    }
    const hidden = () => { if (document.hidden && run) halt(); };
    document.addEventListener('visibilitychange', hidden);
    stop = () => { token++; run?.stop(); window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hidden); };
    fill(body, h('h2', {}, s.nom), lane, say, guitar ? pads : board.el, go, reminder(`${k}/${s.id}`));
    say.textContent = ready;
    if (child) speak(ready);
  }
}
