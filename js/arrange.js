// Arrangement. L'enfant remplit les wagons d'un train, l'adulte construit une chanson section par section.
import { h, fill, header, button, icon, stars, speak, reminder, choiceGrid } from './ui.js';
import { state, save, kid, starsFor, recordStars } from './store.js';
import { audioReady, loadOrchestra, loadPiano, now, heard, playDrum, playInstrument, playNote } from './audio.js';
import { silence } from './parts.js';
import { mySounds, pickSound } from './sound.js';
import { animal } from './band.js';

/* ---------- La chanson : Au clair de la lune, deux airs de 4 mesures. [temps, durée, note] ---------- */
function line(text) {
  let at = 0;
  return text.split(' ').map((x) => { const [n, d] = x.split(':'); const e = [at, Number(d || 1), Number(n)]; at += e[1]; return e; });
}
const TUNE = { A: line('72 72 72 74 76:2 74:2 72 76 74 74 72:4'), B: line('74 74 74 74 69:2 69:2 74 72 71 69 67:4') };
// Basse, puis trois notes d'accord.
const CHORD = { C: [48, 60, 64, 67], G: [43, 59, 62, 67], F: [41, 60, 65, 69], Am: [45, 60, 64, 69], Dm: [50, 62, 65, 69], FM: [41, 60, 64, 69] };
// Un accord par blanche.
const HARMONY = {
  simple: { A: 'C C C G C G C C'.split(' '), B: 'G G Dm Dm G G G G'.split(' ') },
  riche: { A: 'C Am FM G Am G C C'.split(' '), B: 'G G Dm F Dm G G G'.split(' ') },
};
const STYLES = { ballade: { nom: 'Ballade', enfant: 'Dodo', bpm: 84 }, pop: { nom: 'Pop', enfant: 'Marche', bpm: 112 }, bossa: { nom: 'Bossa', enfant: 'Danse', bpm: 126 } };
// Nom de la piste, instrument, animal.
const TRACKS = { mel: ['Mélodie', 'Flûte', 5], voix: ['2e voix', 'Violon', 4], nappe: ['Nappe', 'Clarinette', 7], piano: ['Piano', 'Piano', 6], basse: ['Basse', 'Violoncelle', 0], bat: ['Batterie', 'Batterie', 9] };
const KEYS = Object.keys(TRACKS);
const BEATS = 16;

// Une piste dans une section : [temps, jouer(instant, durée d'un temps)].
function events(k, air, style, harm, solo = 'flute') {
  const chords = HARMONY[harm][air], at = (t) => CHORD[chords[Math.min(7, Math.floor(t / 2))]], out = [];
  const tone = (t, d, name, m, v) => out.push([t, (when, b) => playInstrument(name, m, { when, duration: d * b, velocity: v })]);
  const key = (t, d, m, v) => out.push([t, (when, b) => playNote(m, { when, duration: d * b, velocity: v })]);
  const hit = (t, name, v) => out.push([t, (when) => playDrum(name, when, v)]);
  const bars = [0, 4, 8, 12];
  if (k === 'mel') for (const [t, d, m] of TUNE[air]) tone(t, d, solo, m, 0.8);
  // La seconde voix prend la note de l'accord la plus proche, au moins une tierce sous la mélodie.
  if (k === 'voix') for (const [t, d, m] of TUNE[air]) tone(t, d, 'violon', Math.max(...at(t).slice(1).flatMap((x) => [x - 12, x, x + 12]).filter((x) => x <= m - 3)), 0.42);
  if (k === 'nappe') chords.forEach((c, i) => CHORD[c].slice(1).forEach((m) => tone(i * 2, 2, 'clar', m, 0.17)));
  if (k === 'basse') chords.forEach((c, i) => {
    const r = CHORD[c][0], t = i * 2;
    if (style === 'ballade') tone(t, 2, 'cello', r, 0.7);
    else if (style === 'pop') [0, 0.5, 1, 1.5].forEach((q) => tone(t + q, 0.45, 'cello', r, 0.62));
    else { tone(t, 1.4, 'cello', r, 0.7); tone(t + 1.5, 0.5, 'cello', r + (r > 44 ? -5 : 7), 0.55); }
  });
  if (k === 'piano') {
    if (style === 'ballade') chords.forEach((c, i) => [1, 2, 3, 2].forEach((x, q) => key(i * 2 + q / 2, 0.9, CHORD[c][x], 0.55)));
    else for (const o of bars) for (const q of style === 'pop' ? [0, 1, 2, 3] : [0, 1.5, 3]) for (const m of at(o + q).slice(1)) key(o + q, style === 'pop' ? 0.8 : 0.5, m, 0.42);
  }
  if (k === 'bat') bars.forEach((o, bar) => {
    if (style === 'ballade') { hit(o, 'kick', 0.42); hit(o + 2, 'wood', 0.35); [0, 1, 2, 3].forEach((q) => hit(o + q, 'hat', 0.4)); }
    else if (style === 'pop') { [0, 2, 2.5].forEach((q) => hit(o + q, 'kick', 0.5)); [1, 3].forEach((q) => hit(o + q, 'snare', 0.4)); for (let q = 0; q < 8; q++) hit(o + q / 2, 'hat', q % 2 ? 0.3 : 0.5); }
    else { [0, 1.5, 2, 3.5].forEach((q) => hit(o + q, 'kick', 0.36)); (bar % 2 ? [1, 2.5] : [0, 1.5, 3]).forEach((q) => hit(o + q, 'wood', 0.5)); for (let q = 0; q < 8; q++) hit(o + q / 2, 'hat', 0.3); }
  });
  return out;
}
// Un court extrait pour les leçons, prêt pour run().
export function excerpt({ air = 'A', on = ['mel'], style = 'pop', harm = 'simple' }, beats = 8) {
  const b = 60 / STYLES[style].bpm;
  return on.flatMap((k) => events(k, air, style, harm).filter(([t]) => t < beats).map(([t, f]) => [t * b, (when) => f(when, b)]));
}

/* ---------- Lecture : les sections sont relues à chaque demi-temps, on arrange pendant que ça joue ---------- */
let timer = 0, raf = 0, token = 0, ringing = [];
function quiet() {
  token++;
  clearInterval(timer); cancelAnimationFrame(raf);
  timer = 0;
  silence();
  ringing.forEach(([, stop]) => stop());
  ringing = [];
}
// song : { count, at(i) => { air, on, style, harm }, beats, gap }. onpos(i) quand une section s'entend, puis -1 à la fin.
async function play(song, from, onpos) {
  quiet();
  const mine = token;
  await Promise.all([audioReady(), loadPiano(), loadOrchestra()]);
  if (mine !== token) return;
  const length = song.beats || BEATS, marks = [];
  let i = from, p = 0, t = now() + 0.1, over = false;
  const pump = () => {
    const c = now();
    if (t < c - 0.3) t = c + 0.05; // l'appareil a pris du retard : on reprend ici, sans rattraper
    while (!over && t < c + 0.2) {
      if (!p) marks.push([t, i]);
      const s = song.at(i), b = 60 / STYLES[s.style].bpm;
      for (const k of s.on) for (const [q, f] of events(k, s.air, s.style, s.harm, s.solo)) if (q >= p && q < p + 0.5) {
        const stop = f(t + (q - p) * b, b);
        if (stop) ringing.push([t + 5 * b + 1, stop]);
      }
      p += 0.5; t += b / 2;
      if (p >= length) { p = 0; i++; t += song.gap || 0; if (i >= song.count) { over = true; marks.push([t + 0.3, -1]); clearInterval(timer); } }
    }
    ringing = ringing.filter(([end]) => end > c);
  };
  timer = setInterval(pump, 40);
  pump();
  const frame = () => {
    while (marks.length && marks[0][0] <= heard(performance.now())) { const [, n] = marks.shift(); if (n < 0) timer = 0; onpos(n); if (n < 0 || mine !== token) return; }
    raf = requestAnimationFrame(frame);
  };
  frame();
}
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const same = (a, b) => [...a].sort().join() === [...b].sort().join();

/* ---------- Travail gardé dans le profil, s'il est lisible ---------- */
const AIRS = 'AABA';
const SECTIONS = [['Intro', 'A'], ['A', 'A'], ['A', 'A'], ['B', 'B'], ['A', 'A'], ['Fin', 'A']];
function saved(id, count, start) {
  const s = state.arrangement?.[id] || {};
  return {
    style: STYLES[s.style] ? s.style : 'pop', harm: HARMONY[s.harm] ? s.harm : 'simple', solo: mySounds().some(([k]) => k === s.solo) ? s.solo : 'flute',
    on: Array.from({ length: count }, (_, i) => (Array.isArray(s.on?.[i]) ? s.on[i].filter((k) => TRACKS[k]) : [...start])),
  };
}

// [équilibré, titre, explication] : un seul conseil à la fois, le plus utile d'abord.
export function advice(on) {
  const n = on.map((x) => x.length), empty = n.indexOf(0), mute = [1, 2, 3, 4].find((i) => !on[i].includes('mel'));
  if (empty >= 0) return [false, `Silence en section ${empty + 1}`, 'Un arrêt peut surprendre, mais quatre mesures vides cassent la chanson. Gardez au moins une piste.'];
  if (mute) return [false, `La mélodie disparaît en section ${mute + 1}`, 'Sans elle, on perd le fil. Gardez-la dans toutes les parties A et B.'];
  if (on.every((x) => same(x, on[0]))) return [false, 'Tout se ressemble', 'Les six sections sonnent pareil. Commencez par alléger l’intro.'];
  if (n[0] >= Math.max(...n.slice(1))) return [false, 'Tout est dévoilé dès l’intro', 'Gardez des musiciens en réserve : l’oreille aime que la chanson grandisse.'];
  if (same(on[1], on[2])) return [false, 'Les deux premiers A sont identiques', 'L’air se répète, l’arrangement peut avancer : ajoutez une piste au second.'];
  if (same(on[3], on[2]) || same(on[3], on[4])) return [false, 'Le B ne contraste pas', 'C’est un autre air : donnez-lui sa couleur. Retirez la batterie, ou ajoutez une nappe.'];
  if (n[4] < Math.max(...n)) return [false, 'Le dernier A retombe', 'C’est le retour attendu : faites-en le moment le plus plein.'];
  if (n[5] >= n[4]) return [false, 'La fin ne se pose pas', 'Allégez la dernière section pour que l’on sente l’arrivée.'];
  return [true, 'La chanson raconte quelque chose', 'Elle s’ouvre légère, contraste au milieu, culmine au dernier A, puis se pose. Essayez maintenant un autre style.'];
}

// Redessine sans perdre le bouton choisi au clavier.
const redraw = (el, ...parts) => { const f = document.activeElement?.dataset?.f; fill(el, ...parts.flat()); if (f) el.querySelector(`[data-f=${f}]`)?.focus({ preventScroll: true }); };

export function arrangeScreen(root, place) {
  const body = h('div', { class: 'game arr' });
  const show = (...parts) => { quiet(); fill(body, ...parts.flat()); window.scrollTo(0, 0); };
  const top = (title, back = '#arrangement') => root.append(header(title, back), body);
  let halt = quiet; // arrête la musique et remet les boutons en accord
  const hidden = () => { if (document.hidden) halt(); };
  document.addEventListener('visibilitychange', hidden);
  loadOrchestra();

  if (kid() && place === 'train') train();
  else if (kid() && place === 'air') sameAir();
  else if (!kid() && place === 'chanson') grid();
  else if (!kid() && place === 'change') changed();
  else menu();
  return () => { quiet(); document.removeEventListener('visibilitychange', hidden); };

  function menu() {
    top(kid() ? 'Le train musical' : 'Arrangement', '#jouer');
    const row = (id, name, text) => h('a', { class: 'level', href: `#arrangement/${id}`, style: 'text-decoration:none' }, h('strong', {}, name), h('span', {}, text), stars(starsFor(`arrangement/${id}`)));
    const t = kid() ? 'Une chanson, c’est un petit train. Qui monte dans chaque wagon ?' : 'La mélodie ne change pas. L’arrangement décide qui joue, quand, et comment.';
    show(h('p', { class: 'lead' }, t), h('div', { class: 'levels' }, kid()
      ? [row('train', 'Le train de la chanson', 'Quatre wagons à remplir'), row('air', 'Même air ou autre air ?', 'Écoute les deux wagons')]
      : [row('chanson', 'Arranger une chanson', 'Six sections, six pistes'), row('change', 'Qu’est-ce qui a changé ?', 'Comparer deux arrangements')]));
    speak(t);
  }

  // Partie commune au train et à la grille : lecture, styles, sauvegarde, étoiles à la fin de l'écoute.
  function studio(id, S, airs, paint, grade) {
    const it = { pos: -1, busy: false };
    let best = 0;
    it.keep = () => { save({ arrangement: { ...state.arrangement, [id]: S } }); paint(); };
    it.stop = () => { quiet(); it.busy = false; it.pos = -1; paint(); };
    it.start = (i) => {
      it.busy = true;
      play({ count: airs.length, at: (k) => ({ air: airs[k], on: S.on[k], style: S.style, harm: S.harm, solo: S.solo }) }, i, (k) => {
        it.pos = k;
        if (k < 0) { it.busy = false; const n = grade(); if (n > best) { best = n; recordStars(`arrangement/${id}`, n); } }
        paint();
      });
      paint();
    };
    it.toggle = (k, i) => { const s = S.on[i]; if (s.includes(k)) s.splice(s.indexOf(k), 1); else s.push(k); it.keep(); };
    it.styles = h('div', { class: 'seg', role: 'group', 'aria-label': 'Style' }, Object.entries(STYLES).map(([k, x]) => h('button', { type: 'button', 'aria-pressed': String(k === S.style), onclick: (e) => {
      S.style = k;
      for (const b of it.styles.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      it.keep();
      if (it.busy) it.start(Math.max(0, it.pos)); // le tempo change : on reprend la section
    } }, kid() ? x.enfant : x.nom)));
    it.voice = pickSound([['flute', 'Flûte']], S.solo, (k) => { S.solo = k; it.keep(); });
    halt = it.stop;
    return it;
  }

  /* ---------- Enfant : le train ---------- */
  function train() {
    top('Le train de la chanson');
    const S = saved('train', 4, ['mel']);
    let cur = 0;
    const wagons = h('div', { class: 'train' }), crew = h('div', { class: 'crew' }), name = h('h2'), info = h('p', { class: 'lead say', role: 'status' });
    const go = button('', () => { if (it.busy) it.stop(); else it.start(0); }, { kind: 'main go' });
    const surprise = () => !same(S.on[2], S.on[1]) && !same(S.on[2], S.on[3]);
    const it = studio('train', S, AIRS, paint, () => (S.on.some((w) => !w.length) ? 0 : surprise() ? 3 : S.on.every((w) => same(w, S.on[0])) ? 1 : 2));
    show(wagons, name, crew, it.styles, it.voice, info, go, reminder('arrangement/train'));
    paint();
    speak('Qui monte dans chaque wagon ?');
    function paint() {
      if (it.pos >= 0) cur = it.pos;
      redraw(wagons, h('div', { class: 'loco', 'aria-hidden': 'true' }, h('i'), h('b')), S.on.map((w, i) => h('button', { type: 'button', class: `w${AIRS[i]}${i === it.pos ? ' rolls' : ''}`, 'data-f': `w${i}`, 'aria-pressed': String(i === cur), 'aria-label': `Wagon ${i + 1}, ${AIRS[i] === 'A' ? 'premier' : 'deuxième'} air, ${w.length} musicien${w.length > 1 ? 's' : ''}`, onclick: () => { cur = i; if (it.busy) it.start(i); else paint(); } },
        String(i + 1), h('span', { class: 'riders', html: w.map((k) => animal(TRACKS[k][2], false)).join('') }))));
      name.textContent = `Qui monte dans le wagon ${cur + 1} ?`;
      redraw(crew, KEYS.map((k, j) => h('button', { type: 'button', class: `tr${j}`, 'data-f': k, 'aria-pressed': String(S.on[cur].includes(k)), onclick: () => { it.toggle(k, cur); if (!it.busy) it.start(cur); } }, h('span', { html: animal(TRACKS[k][2], false) }), TRACKS[k][1])));
      info.textContent = S.on.some((w) => !w.length) ? 'Un wagon est vide : on n’entendra rien !' : S.on.every((w) => same(w, S.on[0])) ? 'Tous les wagons sont pareils. Fais une surprise dans l’un d’eux !' : surprise() ? 'Le wagon bleu a son air et ses musiciens à lui. Bravo !' : 'Le wagon bleu joue un autre air. Et si ses musiciens changeaient aussi ?';
      go.lastChild.textContent = it.busy ? 'Arrêter le train' : 'Faire partir le train';
    }
  }

  /* ---------- Adulte : la grille ---------- */
  function grid() {
    top('Arranger une chanson');
    const S = saved('chanson', SECTIONS.length, ['mel', 'piano', 'basse', 'bat']);
    const table = h('div', { class: 'tracks' }), tip = h('div', { class: 'advice', role: 'status' });
    const go = button('', () => { if (it.busy) it.stop(); else it.start(0); }, { kind: 'main go' });
    const it = studio('chanson', S, SECTIONS.map(([, a]) => a), paint, () => (advice(S.on)[0] ? 3 : 1));
    const harm = h('div', { class: 'seg', role: 'group', 'aria-label': 'Harmonie' }, [['simple', 'Accords simples'], ['riche', 'Accords enrichis']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(S.harm === k), onclick: (e) => { S.harm = k; for (const b of harm.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); it.keep(); } }, t)));
    show(it.styles, harm, it.voice, table, tip, go, reminder('arrangement/chanson'));
    paint();
    function paint() {
      const here = (i) => (i === it.pos ? ' heard' : '');
      redraw(table, h('span', {}, 'Intensité'), S.on.map((x) => h('div', { class: 'level-bar' }, h('i', { style: `height:${(x.length / KEYS.length) * 100}%` }))),
        h('span'), SECTIONS.map(([n], i) => h('button', { type: 'button', class: `sec${here(i)}`, 'data-f': `s${i}`, 'aria-label': `Écouter à partir de la section ${i + 1}, ${n}`, onclick: () => it.start(i) }, n)),
        KEYS.flatMap((k, j) => [h('span', {}, TRACKS[k][0]), ...SECTIONS.map(([n], i) => h('button', { type: 'button', class: `cell tr${j}${here(i)}`, 'data-f': `${k}${i}`, 'aria-pressed': String(S.on[i].includes(k)), 'aria-label': `${TRACKS[k][0]}, section ${i + 1}, ${n}`, onclick: () => it.toggle(k, i) }))]));
      const [ok, t, why] = advice(S.on);
      tip.className = `advice ${ok ? 'fine' : 'todo'}`;
      fill(tip, h('strong', {}, t), h('span', {}, why));
      go.lastChild.textContent = it.busy ? 'Arrêter' : 'Écouter la chanson';
    }
  }

  /* ---------- Deux écoutes à comparer ---------- */
  function compare(id, ask, make) {
    const total = 4;
    let q = 0, good = 0;
    const next = () => {
      const { ans, choices, pair, why } = make(q);
      const turns = [1, 2].map((n) => h('span', {}, String(n)));
      const listen = () => play({ count: 2, beats: 8, gap: 0.7, at: (i) => pair[i] }, 0, (i) => turns.forEach((d, k) => d.classList.toggle('heard', k === i)));
      const info = h('div', { class: 'feedback', role: 'status' });
      const btns = choices.map((c) => h('button', { type: 'button', class: `choice ${c.c}`, 'data-id': c.id, onclick: () => {
        const ok = c.id === ans;
        if (ok) good++;
        btns.forEach((b) => { b.disabled = true; if (b.dataset.id === ans) b.classList.add('right'); else if (b.dataset.id === c.id) b.classList.add('wrong'); });
        fill(info, h('span', {}, `${ok ? (kid() ? 'Oui !' : 'Juste.') : 'Pas tout à fait.'} ${why}`), button(q < total - 1 ? 'Suivant' : 'Terminer', () => { q++; if (q < total) next(); else end(); }, { kind: 'main small' }));
      } }, c.label));
      show(h('h2', {}, ask), h('p', { class: 'note' }, `Question ${q + 1} sur ${total}`), h('button', { type: 'button', class: 'listen', 'aria-label': 'Réécouter les deux', onclick: listen }, icon('voice')), h('div', { class: 'turns' }, turns), h('div', { class: choiceGrid(choices) }, btns), info, reminder(id));
      body.dataset.but = ans; // réponse, lue par les tests
      if (q === 0) speak(ask).then(() => { if (info.isConnected && !info.textContent) listen(); }); else listen();
    };
    const end = () => {
      const n = good === total ? 3 : good >= total - 1 ? 2 : 1;
      const t = kid() ? (n === 3 ? 'Tu reconnais l’air, même quand les musiciens changent !' : 'Bien écouté ! On recommence ?') : n === 3 ? 'Comparer couche par couche, c’est déjà penser en arrangeur.' : 'Réécoutez une couche à la fois : la basse, puis les accords, puis la batterie.';
      delete body.dataset.but;
      show(h('div', { class: 'end' }, stars(n), h('h2', {}, `${good} sur ${total}`), h('p', { class: 'lead' }, t)), h('div', { class: 'row center' }, button('Recommencer', () => compare(id, ask, make), { kind: 'main' }), h('a', { class: 'btn quiet', href: '#arrangement', style: 'text-decoration:none' }, kid() ? 'Autres jeux' : 'Autres exercices')));
      recordStars(id, n);
      speak(t);
    };
    next();
  }
  function sameAir() {
    top('Même air ou autre air ?');
    let order = [];
    compare('arrangement/air', 'Les deux wagons jouent le même air ?', (q) => {
      if (!q) order = shuffle([true, true, false, false]);
      const s = order[q], a = 'AB'[q % 2], s1 = { style: 'pop', harm: 'simple' };
      return { ans: s ? 'o' : 'n', choices: [{ id: 'o', label: 'Même air', c: 'n4' }, { id: 'n', label: 'Autre air', c: 'n9' }], why: s ? 'C’est le même air, avec plus de musiciens.' : 'La mélodie a changé.',
        pair: [{ ...s1, air: a, on: ['mel', 'basse'] }, { ...s1, air: s ? a : 'BA'[q % 2], on: ['mel', 'piano', 'basse', 'bat'] }] };
    });
  }
  function changed() {
    top('Qu’est-ce qui a changé ?');
    const base = { air: 'A', on: ['mel', 'piano', 'bat'], style: 'pop', harm: 'simple' };
    const CASES = {
      harm: ['Les accords', 'n4', { harm: 'riche' }, 'Même mélodie, autres accords dessous : c’est une réharmonisation.'], style: ['Le style', 'n9', { style: 'bossa' }, 'La batterie et le piano sont passés en bossa.'],
      basse: ['Une basse', 'n7', { on: [...base.on, 'basse'] }, 'Une basse a rempli le grave.'], voix: ['Une 2e voix', 'n2', { on: [...base.on, 'voix'] }, 'Un violon suit la mélodie, un peu plus bas.'],
    };
    let order = [];
    compare('arrangement/change', 'Qu’est-ce qui change la deuxième fois ?', (q) => {
      if (!q) order = shuffle(Object.keys(CASES));
      const c = CASES[order[q]];
      return { ans: order[q], choices: Object.entries(CASES).map(([id, [label, color]]) => ({ id, label, c: color })), why: c[3], pair: [base, { ...base, ...c[2] }] };
    });
  }
}
