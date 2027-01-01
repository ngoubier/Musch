// Petites leçons : écouter, comprendre, essayer, trois questions, pratiquer.
import { h, fill, header, tabs, button, icon, stars, speak, choiceGrid, onReminder } from './ui.js';
import { kid, state, starsFor, recordStars } from './store.js';
import { answerClass, noteName, noteClass } from './notes.js';
import { playNote, playTone, playDrum, loadPiano } from './audio.js';
import { N, chordAt, melody, run, silence, miniKeyboard, staff, midiOf, sheet, restSign } from './parts.js';
import { artOf, phrase, scope, par, waves, A0 } from './sound.js';
import { loadOrchestra, loadStrings, playString, playPatch } from './audio.js';
import { picture, solo, tone } from './orchestra.js';
import { excerpt } from './arrange.js';
import { face, MOODS, progression } from './chords.js';
import { STEPS, songSound, themeSound, tune } from './compose.js';
import { SHAPES, KINDS, chordSound, mood, phraseSound, towerSound } from './colors.js';
import { arrival, stopBand } from './band.js';
import { members } from './rewards.js';
import { parseBar, notation, blocks } from './notation.js';
import { strumChord } from './strings.js';
import { rhythmLoop } from './loop.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const drum = (name, d, v = 0.9) => [d, (t) => playDrum(name, t, v)];
// Une ou plusieurs mesures à 4 temps, avec ou sans clic.
function bars(texts, { bpm = 84, click = true, sound = 'snare', beats = 4 } = {}) {
  const b = 60 / bpm;
  return texts.flatMap((text, i) => {
    const at = i * beats * b;
    const e = text ? parseBar(text).onsets.map((o) => drum(sound, at + o * b, 0.8)) : [];
    if (click) for (let k = 0; k < beats; k++) e.push(drum(k ? 'tick' : 'tock', at + k * b));
    return e;
  });
}
const score = (text) => h('div', { class: 'mini-score', html: `<svg viewBox="0 0 400 84" aria-hidden="true">${(kid() ? blocks : notation)(parseBar(text))}</svg>` });

/* ---------- Étapes ---------- */
// Chaque étape reçoit { box, go } et appelle go() quand on peut continuer.

const listen = (title, text, items, after) => ({ box, go }) => {
  const heard = new Set();
  const said = h('p', { class: 'lead', role: 'status' });
  fill(box, h('h2', {}, title), text && h('p', { class: 'lead' }, text),
    h('div', { class: 'listenrow' }, items.map((it, i) => {
      const b = h('button', { type: 'button', class: `card ${answerClass(it.label, it.c)}${it.score ? ' wide' : ''}`, onclick: () => {
        run(it.sound());
        b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit', 'heard');
        heard.add(i);
        if (heard.size === items.length) { said.textContent = after || ''; go(); }
      } }, it.art ? h('span', { html: it.art }) : icon('play'), it.score && score(it.score), h('span', {}, it.label));
      return b;
    })), said);
  speak(title);
};

const facts = (title, text, rows, example) => ({ box, go }) => {
  fill(box, h('h2', {}, title), text && h('p', { class: 'lead' }, text),
    rows && h('div', { class: 'facts' }, rows.map(([a, b]) => h('p', {}, h('strong', {}, a), h('span', {}, b)))),
    example && button(example.label, () => run(example.sound()), { ic: 'play' }));
  speak(`${title} ${kid() ? text || '' : ''}`);
  go();
};

const stairs = (title, text, midis, min = 5) => ({ box, go }) => {
  let n = 0;
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text),
    h('div', { class: 'stairs' }, midis.map((m, i) => {
      const play = () => { playNote(m, { duration: 0.7 }); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); if (++n >= min) go(); };
      const b = h('button', { type: 'button', class: `stair ${noteClass(m)}`, style: `height:${26 + i * (74 / (midis.length - 1))}%`,
        onpointerdown: play, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); } } }, noteName(m));
      return b;
    })), h('p', { class: 'note' }, `Joue au moins ${min} marches.`));
  speak(`${title} ${text}`);
};

// Chercher une suite de touches. asks : [{ title, text, marks, target, ok, then }]
const findKeys = (lo, hi, asks, wrong) => ({ box, go }) => {
  let i = 0;
  let locked = false;
  const title = h('h2');
  const text = h('p', { class: 'lead' });
  const info = h('div', { class: 'feedback', role: 'status' });
  const board = miniKeyboard(lo, hi, (m) => {
    const a = asks[i];
    if (locked || !a || a.marks?.includes(m)) return;
    if (m !== a.target) { info.textContent = wrong ? wrong(m, a) : kid() ? 'Essaie encore !' : 'Cherchez encore.'; return; }
    locked = true;
    board.mark([...(a.marks || []), m]);
    info.textContent = a.ok;
    if (a.then) run(a.then().map(([d, f]) => [d + 0.5, f]));
    setTimeout(() => { if (!box.isConnected) return; locked = false; i++; if (i < asks.length) show(); else go(); }, a.then ? 2200 : 900);
  });
  const show = () => { const a = asks[i]; title.textContent = a.title; text.textContent = a.text || ''; info.textContent = ''; board.mark(a.marks || []); speak(a.title); };
  fill(box, title, text, board, info);
  show();
};

// Montrer une à une les parties d'une partition. items : [[classe, nom, explication]]
const explore = (title, text, make, items) => ({ box, go }) => {
  const page = make();
  const seen = new Set();
  const info = h('p', { class: 'lead', role: 'status' }, kid() ? 'Touche chaque mot.' : 'Touchez chaque mot.');
  const btns = items.map(([name, label, why], i) => button(label, () => {
    page.show(name);
    btns.forEach((b, k) => b.classList.toggle('on', k === i));
    btns[i].classList.add('seen');
    info.textContent = why;
    speak(why);
    seen.add(i);
    if (seen.size === items.length) go();
  }, { kind: 'small' }));
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), page, h('div', { class: 'row explore' }, btns), info);
  speak(`${title} ${text}`);
};
// Suivre des yeux la partition pendant qu'elle joue.
const follow = (title, text, make, bpm) => ({ box, go }) => {
  const page = make();
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), page, button('Écouter', () => {
    run(page.sounds(bpm));
    setTimeout(() => { if (box.isConnected) go(); }, page.seconds(bpm) * 1000);
  }, { ic: 'play', kind: 'play' }));
  speak(`${title} ${text}`);
};
const rest = (dur) => h('div', { class: 'staff restview', html: restSign(dur) });

// Respirer avec le cercle : inspirer, puis souffler longtemps.
const breathe = (title, text, inn = 3, out = 5) => ({ box, go }) => {
  const word = h('span', { role: 'status' }, kid() ? 'Touche pour commencer' : 'Toucher pour commencer');
  const b = h('button', { type: 'button', class: 'breath', style: `--in:${inn}s;--out:${out}s`, onclick: async () => {
    if (b.disabled) return;
    b.disabled = true;
    for (let i = 0; i < 3; i++) {
      for (const [cls, w, d] of [['in', kid() ? 'Inspire' : 'Inspirez', inn], ['out', kid() ? 'Souffle « sss »' : 'Soufflez « sss »', out]]) {
        if (!box.isConnected) return;
        b.className = `breath ${cls}`; word.textContent = w;
        await new Promise((r) => setTimeout(r, d * 1000));
      }
      if (box.isConnected) go();
    }
    b.className = 'breath'; b.disabled = false; word.textContent = 'Encore';
  } }, word);
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), b);
  speak(`${title} ${text}`);
};
// Une note de repère au piano, puis une « voix » : off en demi-tons, from pour une attaque par-dessous.
const T = (m, t, d, to) => [t, (at) => playTone(m, { when: at, duration: d, to })];
const sung = (m, off = 0) => [T(m, 0, 1), T(m + off, 1.3, 1.4)];

// Un son de l'atelier, et une étape pour régler soi-même.
const P = (S, m = 48, d = 0, dur = 0.9) => [d, (t) => playPatch(S, m, { when: t, duration: dur })];
const A = (patch) => ({ ...A0, echo: 0, ...patch });
const tweak = (title, text, patch, keys, view, midi = 48) => ({ box, go }) => {
  const S = A(patch);
  const left = new Set(keys);
  let heard = false;
  const pic = scope(S, () => view);
  const check = () => { if (heard && !left.size) go(); };
  const listenTo = () => { heard = true; run([P(S, midi, 0, 1.2)]); check(); };
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), h('div', { class: 'sound step' }, pic,
    keys.map((k) => (k === 'onde' ? waves(S, () => { left.delete(k); pic.draw(); listenTo(); }) : par(S, k, () => { left.delete(k); pic.draw(); check(); }, listenTo))),
    button('Écouter', listenTo, { ic: 'play' })));
};
const creatures = (list) => list.map(([label, c, S]) => ({ label, c, art: artOf(S), sound: () => phrase(S) }));

const chordShapes = (title, text, shapes) => ({ box, go }) => {
  const board = miniKeyboard(60, 77);
  const rows = h('div', { class: 'facts' });
  const btns = shapes.map((s, i) => button(s.label, () => { show(i); run(chordAt(s.midis)); if (i) go(); }, { kind: 'small' }));
  const show = (i) => {
    board.mark(shapes[i].midis);
    btns.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
    fill(rows, ...shapes[i].facts.map(([a, b]) => h('p', {}, h('strong', {}, a), h('span', {}, b))));
  };
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), board, h('div', { class: 'row' }, btns), rows);
  show(0);
  speak(title);
};

const readStaff = (title, text, notes) => ({ box, go }) => {
  const seen = new Set();
  const info = h('p', { class: 'lead', role: 'status' }, kid() ? 'Touche chaque note.' : 'Touchez chaque note pour l’entendre.');
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), staff(notes, { colored: kid() }),
    h('div', { class: 'names', style: `--cols:${notes.length}` }, notes.map((n, i) => h('button', { type: 'button', class: `choice ${kid() ? noteClass(midiOf(n)) : ''}`, onclick: () => {
      run([N(midiOf(n))]);
      seen.add(i);
      info.textContent = n.dit;
      if (seen.size === notes.length) go();
    } }, noteName(midiOf(n))))), info);
  speak(`${title} ${text}`);
};

// Taper sur un motif qui tourne en boucle. On peut continuer après deux mesures réussies, ou quatre essais.
const tapAlong = (title, text, bar, bpm) => ({ box, go }) => {
  const loop = rhythmLoop({ bpm, motifs: [bar], tried: (n) => { if (n >= 4) go(); }, finish(r) {
    go();
    return { msg: kid() ? 'Bravo, tu tiens le rythme !' : `Motif acquis. ${state.calibrated ? r.trend : 'Le retard du son n’est pas encore mesuré, cela viendra avec l’exercice.'}`, label: kid() ? 'Encore !' : 'Recommencer' };
  } });
  fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), loop.el);
  speak(`${title} ${text}`);
};

// Trois questions. draw(q) renvoie { ans, sound?, view? } ; why explique chaque réponse.
// q.quiz marque les étapes réutilisées par les révisions et le test de niveau.
const quiz = (...a) => Object.assign(ask(...a), { quiz: true });
const ask = (question, choices, draw, why, total = 3) => ({ box, go, result }) => {
  let q = 0;
  let good = 0;
  const next = () => {
    silence();
    const { ans, sound, view } = draw(q);
    const info = h('div', { class: 'feedback', role: 'status' });
    const play = () => { run(sound()); again?.classList.remove('ping'); void again?.offsetWidth; again?.classList.add('ping'); };
    const again = sound && h('button', { type: 'button', class: 'listen', 'aria-label': 'Réécouter', onclick: play }, icon('voice'));
    const btns = choices.map((c) => h('button', { type: 'button', class: `choice ${answerClass(c.label, c.c)}${c.draw ? ' drawn' : ''}`, 'data-id': c.id, 'aria-label': c.aria || null, onclick: (e) => {
      const ok = c.id === ans;
      if (ok) good++;
      btns.forEach((b) => { b.disabled = true; if (b.dataset.id === ans) b.classList.add('right'); });
      if (!ok) { e.currentTarget.classList.add('wrong'); if (sound) play(); }
      const w = typeof why === 'function' ? why(ans, q) : why[ans];
      fill(info, h('span', {}, `${ok ? (kid() ? 'Oui !' : 'Juste.') : 'Pas tout à fait.'} ${w || ''}`),
        button(q < total - 1 ? 'Suivant' : 'Continuer', () => { q++; if (q < total) next(); else end(); }, { kind: 'main small' }));
    } }, c.draw ? c.draw() : c.score ? score(c.score) : c.label));
    fill(box, h('h2', {}, question), h('p', { class: 'note' }, `Question ${q + 1} sur ${total}`), again, view, h('div', { class: choiceGrid(choices) }, btns), info);
    if (q === 0) speak(question).then(() => { if (sound && info.isConnected && !info.textContent) play(); }); else if (sound) play();
  };
  const end = () => {
    result(good, total);
    fill(box, h('div', { class: 'end' }, stars(good === total ? 3 : good >= total - 1 ? 2 : 1), h('h2', {}, `${good} sur ${total}`),
      h('p', { class: 'lead' }, kid() ? (good === total ? 'Tu as tout compris !' : 'Bien ! On s’entraîne encore dans le jeu.') : good === total ? 'C’est acquis. Place à l’exercice.' : 'L’exercice vous fera retravailler ce point.')));
    go();
  };
  next();
};
const C = (id, label, c) => ({ id, label, c });
const from = (list) => (q) => list[q];

// Une main droite, paume vers le bas, avec un doigt mis en couleur. 0 : aucun.
const DOIGTS = [[38, 78, 26, 64, -38], [58, 18, 21, 82, -8], [83, 8, 21, 92, 0], [108, 18, 21, 82, 8], [131, 40, 19, 62, 18]];
const main = (n = 0) => h('div', { class: 'staff', html: `<svg viewBox="0 0 180 170" style="max-height:210px" role="img" aria-label="Main droite${n ? `, doigt ${n} en couleur` : ', doigts numérotés de 1 à 5, du pouce au petit doigt'}"><g fill="currentColor"><rect x="52" y="82" width="92" height="80" rx="30"/>${DOIGTS.map(([x, y, w, k, r], i) => `<rect x="${x}" y="${y}" width="${w}" height="${k}" rx="${w / 2}" transform="rotate(${r} ${x + w / 2} ${y + k})" ${n === i + 1 ? 'style="fill:var(--accent)"' : ''}/>`).join('')}</g>${n ? '' : DOIGTS.map(([x, y, w, k, r], i) => `<g transform="rotate(${r} ${x + w / 2} ${y + k})"><circle cx="${x + w / 2}" cy="${y + 12}" r="9" style="fill:var(--accent)"/><text x="${x + w / 2}" y="${y + 16.5}" text-anchor="middle" font-size="13" font-weight="800" style="fill:var(--on-accent)" transform="rotate(${-r} ${x + w / 2} ${y + 12})">${i + 1}</text></g>`).join('')}</svg>` });
const show = (title, text, view) => ({ box, go }) => { fill(box, h('h2', {}, title), h('p', { class: 'lead' }, text), view()); speak(`${title} ${text}`); go(); };
// Notes liées ou détachées, douces ou fortes : [note, durée relative, force]
const jeu = (ms, tenue, gap = 0.45, force = () => 0.75) => ms.map((m, i) => N(m, i * gap, gap * tenue, force(i)));
const pince = (m, d = 0) => [d, (t) => playString('guitare', m, { when: t })];
const grave = (m, d = 0) => [d, (t) => playString('basse', m, { when: t, velocity: 0.9, duration: 1.1 })];
const CINQ = [60, 62, 64, 65, 67], GAMME = [60, 62, 64, 65, 67, 69, 71, 72];

/* ---------- Dessins ---------- */
const OURS = '<svg viewBox="0 0 160 130"><g fill="#17324a"><circle cx="42" cy="34" r="18"/><circle cx="118" cy="34" r="18"/><ellipse cx="80" cy="72" rx="58" ry="52"/></g><ellipse cx="80" cy="90" rx="30" ry="23" fill="#fffdf6"/><ellipse cx="80" cy="78" rx="10" ry="7" fill="#17324a"/><circle cx="58" cy="58" r="6" fill="#fff"/><circle cx="102" cy="58" r="6" fill="#fff"/><path d="M80 84v10M68 98q12 9 24 0" stroke="#17324a" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
const OISEAU = '<svg viewBox="0 0 160 130"><path d="M52 66L18 48l4 34z" fill="#17324a"/><ellipse cx="82" cy="66" rx="36" ry="30" fill="#17324a"/><path d="M52 62q18-26 40 4-20 20-40-4" fill="#e5484d"/><path d="M114 52l32 6-32 12z" fill="#b34b00"/><circle cx="98" cy="54" r="8" fill="#fff"/><circle cx="100" cy="54" r="4" fill="#17324a"/><path d="M76 96v18M90 96v18" stroke="#17324a" stroke-width="5" stroke-linecap="round"/></svg>';
const rond = (r) => `<svg viewBox="0 0 160 130"><circle cx="80" cy="65" r="${r}" fill="#17324a"/><circle cx="80" cy="65" r="${r * 0.55}" fill="#fffdf6"/></svg>`;
const trait = (w) => `<svg viewBox="0 0 160 130"><rect x="${80 - w / 2}" y="51" width="${w}" height="28" rx="14" fill="#17324a"/></svg>`;
const visage = (gai) => `<svg viewBox="0 0 160 130"><circle cx="80" cy="65" r="54" fill="#17324a"/><circle cx="61" cy="54" r="7" fill="#fff"/><circle cx="99" cy="54" r="7" fill="#fff"/><path d="M56 ${gai ? 78 : 92}q24 ${gai ? 24 : -24} 48 0" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`;
const coeur = (dur) => { const b = 60 / 72; return Array.from({ length: 8 }, (_, i) => drum('kick', i * b + (dur ? 0 : [0, 0.25, -0.2, 0.3, 0, -0.28, 0.2, 0.1][i]) + 0.1)); };

const MAJ = [0, 4, 7];
const MIN = [0, 3, 7];
const on = (r, steps) => steps.map((s) => r + s);
const demi = (n) => `${n} demi-ton${n > 1 ? 's' : ''}`;
const position = { fond: 'La fondamentale est à la basse.', r1: 'La tierce est à la basse.', r2: 'La quinte est à la basse.' };
const CADENCES = { parfaite: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67, 72]], demi: [[60, 64, 67], [65, 69, 72], [62, 65, 69], [67, 71, 74]], rompue: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [69, 72, 76]] };
const cadence = (k, up = 0) => CADENCES[k].flatMap((c, i) => [N(c[0] - 12 + up, i * 0.85, i === 3 ? 1.8 : 0.8, 0.6), ...c.map((m) => N(m + up, i * 0.85, i === 3 ? 1.8 : 0.8, 0.45))]);

// Pour composer : une mesure s'écrit « durée:hauteur », en doubles croches, r pour un silence.
const bar = (c, text) => ({ c, n: text.split(' ').map((x) => { const [d, p] = x.split(':'); return { d: Number(d), h: p === 'r' ? null : Number(p) }; }) });
const MOTIF = { idee: bar(0, '6:2 2:3 4:4 4:2'), haut: bar(0, '6:4 2:5 4:6 4:4'), miroir: bar(0, '6:2 2:1 4:0 4:2') };
const AIR = { debut: [5, null, 4, null, 3, 2, 1, null], fin: [5, null, 4, null, 4, null, 5, null] };

/* ---------- Programme ---------- */
const KID = [
  ['Bases du son', [
    { id: 'grave-aigu', titre: 'Grave et aigu', exo: '#oreille/monte', steps: [
      listen('Touche les deux animaux. Écoute bien !', '', [
        { label: 'L’ours', c: 'n9', art: OURS, sound: () => melody([43, 41, 43], 0.4) }, { label: 'L’oiseau', c: 'n4', art: OISEAU, sound: () => melody([79, 83, 79], 0.4) }],
      'L’ours a une voix grave. L’oiseau a une voix aiguë.'),
      stairs('Monte et descends l’escalier.', 'En haut, le son est aigu. En bas, il est grave.', [60, 62, 64, 65, 67, 69, 71, 72]),
      quiz('Qui chante ?', [C('g', 'L’ours', 'n9'), C('a', 'L’oiseau', 'n4')], (q) => { const ans = 'aga'[q]; return { ans, sound: () => melody(ans === 'a' ? [76 + q, 76 + q] : [44, 44]) }; }, { g: 'Ce son est grave.', a: 'Ce son est aigu.' }),
    ], retenir: 'Grave, c’est en bas, comme l’ours. Aigu, c’est en haut, comme l’oiseau.' },
    { id: 'fort-doux', titre: 'Fort et doux', exo: '#oreille/nuances', steps: [
      listen('Touche les deux ronds.', '', [
        { label: 'Fort', c: 'n0', art: rond(52), sound: () => [N(60, 0, 0.6, 1), N(64, 0.4, 0.6, 1), N(67, 0.8, 0.8, 1)] }, { label: 'Doux', c: 'n9', art: rond(18), sound: () => [N(60, 0, 0.6, 0.16), N(64, 0.4, 0.6, 0.16), N(67, 0.8, 0.8, 0.16)] }],
      'Ce sont les mêmes notes. Seule la force change.'),
      facts('En musique, on l’écrit avec deux lettres.', 'La lettre f veut dire fort. La lettre p veut dire doux.', [['f', 'forte, fort'], ['p', 'piano, doux']], { label: 'Du plus doux au plus fort', sound: () => [0.12, 0.25, 0.45, 0.7, 1].map((v, i) => N(64, i * 0.5, 0.45, v)) }),
      quiz('Fort ou doux ?', [C('f', 'Fort', 'n0'), C('p', 'Doux', 'n9')], (q) => { const ans = 'pfp'[q]; return { ans, sound: () => [N(62 + q, 0, 0.5, ans === 'f' ? 1 : 0.16), N(65 + q, 0.4, 0.7, ans === 'f' ? 1 : 0.16)] }; }, { f: 'C’était fort.', p: 'C’était doux.' }),
    ], retenir: 'Une même note peut être forte ou douce.' },
    { id: 'long-court', titre: 'Long et court', exo: '#oreille/durees', steps: [
      listen('Touche les deux traits.', '', [
        { label: 'Long', c: 'n7', art: trait(140), sound: () => [N(60, 0, 2.2)] }, { label: 'Court', c: 'n2', art: trait(34), sound: () => [N(60, 0, 0.16)] }],
      'Un son peut durer longtemps, ou s’arrêter tout de suite.'),
      quiz('Long ou court ?', [C('l', 'Long', 'n7'), C('c', 'Court', 'n2')], (q) => { const ans = 'clc'[q]; return { ans, sound: () => [N(62 + q * 2, 0, ans === 'l' ? 2.2 : 0.16)] }; }, { l: 'Le son a duré longtemps.', c: 'Le son s’est vite arrêté.' }),
    ], retenir: 'Long ou court : c’est la durée du son.' }]],
  ['Rythme', [
    { id: 'battement', titre: 'Le battement du cœur', exo: '#rythme/pas', steps: [
      listen('Écoute ces deux tambours.', '', [{ label: 'Régulier', c: 'n7', sound: () => coeur(true) }, { label: 'En désordre', c: 'n0', sound: () => coeur(false) }],
        'Le premier bat comme ton cœur : toujours pareil. C’est la pulsation.'),
      tapAlong('Tape le battement.', 'Un coup à chaque battement.', 'q q q q', 76),
      quiz('C’est régulier, ou en désordre ?', [C('r', 'Régulier', 'n7'), C('d', 'En désordre', 'n0')], (q) => { const ans = 'drd'[q]; return { ans, sound: () => coeur(ans === 'r') }; }, { r: 'Tous les coups sont bien espacés.', d: 'Les coups sont mal rangés.' }),
    ], retenir: 'La pulsation, c’est le cœur de la musique.' },
    { id: 'marche-cours', titre: 'Je marche, je cours', exo: '#rythme/cours', steps: [
      listen('Écoute la différence.', '', [{ label: 'Je marche', c: 'n7', score: 'q q q q', sound: () => bars(['q q q q'], { bpm: 76 }) }, { label: 'Je cours', c: 'n2', score: 'ee ee ee ee', sound: () => bars(['ee ee ee ee'], { bpm: 76 }) }],
        'Quand je cours, je fais deux pas pendant un battement.'),
      tapAlong('Marche, puis cours.', 'Les petits blocs vont deux fois plus vite.', 'q q ee q', 72),
      quiz('Quel dessin entends-tu ?', [{ id: 'a', score: 'q q q q', aria: 'Quatre grands blocs' }, { id: 'b', score: 'q q ee ee', aria: 'Deux grands blocs, puis quatre petits' }], (q) => { const ans = 'bab'[q]; return { ans, sound: () => bars([ans === 'a' ? 'q q q q' : 'q q ee ee'], { bpm: 76 }) }; }, { a: 'On marchait tout le temps.', b: 'On courait à la fin.' }),
    ], retenir: 'Grand bloc : je marche. Deux petits blocs : je cours.' },
    { id: 'silence', titre: 'Le silence, ça se joue', exo: '#rythme/chut', steps: [
      listen('Écoute bien le trou.', '', [{ label: 'Sans silence', c: 'n7', score: 'q q q q', sound: () => bars(['q q q q'], { bpm: 76 }) }, { label: 'Avec un silence', c: 'n9', score: 'q q r q', sound: () => bars(['q q r q'], { bpm: 76 }) }],
        'Pendant le silence, on ne joue pas, mais on compte dans sa tête.'),
      tapAlong('Ne tape pas pendant « chut ».', 'Compte : un, deux, chut, quatre.', 'q q r q', 72),
      quiz('Où est le silence ?', [{ id: 'a', score: 'q r q q', aria: 'Le silence est en deuxième' }, { id: 'b', score: 'q q q r', aria: 'Le silence est à la fin' }], (q) => { const ans = 'aba'[q]; return { ans, sound: () => bars([ans === 'a' ? 'q r q q' : 'q q q r'], { bpm: 76 }) }; }, { a: 'Le silence était en deuxième.', b: 'Le silence était à la fin.' }),
    ], retenir: 'Un silence se compte comme une note.' },
    { id: 'signes-silence', titre: 'Les signes du silence', exo: '#rythme/courschut', steps: [
      listen('Le silence a ses dessins.', 'Touche chaque signe et compte dans ta tête.', [
        { label: 'Le soupir : 1 temps', c: 'n5', art: restSign('q'), sound: () => bars(['q r q q'], { bpm: 80 }) }, { label: 'La demi-pause : 2 temps', c: 'n4', art: restSign('h'), sound: () => bars(['q R q'], { bpm: 80 }) }],
      'La demi-pause est un petit chapeau posé sur la ligne. Elle dure deux fois plus longtemps.'),
      tapAlong('Tape, puis fais un grand chut.', 'Un, deux, chut, chut.', 'q q R', 76),
      quiz('Combien de temps on se tait ?', [C('1', '1 temps', 'n5'), C('2', '2 temps', 'n4')], (q) => { const ans = '212'[q]; return { ans, view: rest(ans === '2' ? 'h' : 'q') }; }, { 1: 'C’est le soupir.', 2: 'C’est la demi-pause.' }),
    ], retenir: 'Soupir : un temps. Demi-pause : deux temps.' }]],
  ['Notes', [
    { id: 'couleurs', titre: 'Les notes en couleurs', exo: '#piano/clair-de-lune', steps: [
      stairs('Sept notes, sept couleurs.', 'Après si, on retrouve do, plus aigu.', [60, 62, 64, 65, 67, 69, 71, 72], 6),
      findKeys(60, 72, [{ title: 'Trouve le do.', target: 60, ok: 'Oui, le do rouge !' }, { title: 'Trouve le sol.', target: 67, ok: 'Oui, le sol !' }, { title: 'Trouve le mi.', target: 64, ok: 'Oui, le mi jaune !' }]),
      quiz('Quelle note vient juste après ?', [C('mi', 'mi', 'n4'), C('la', 'la', 'n9'), C('fa', 'fa', 'n5')], from([{ ans: 'mi', view: h('p', { class: 'big' }, 'do, ré, …') }, { ans: 'fa', view: h('p', { class: 'big' }, 'ré, mi, …') }, { ans: 'la', view: h('p', { class: 'big' }, 'fa, sol, …') }]), { mi: 'do, ré, mi.', fa: 'ré, mi, fa.', la: 'fa, sol, la.' }),
    ], retenir: 'do, ré, mi, fa, sol, la, si… et on recommence !' },
    { id: 'pas-sauts', titre: 'Petit pas, grand saut', exo: '#oreille/sauts', steps: [
      listen('La musique marche, ou elle saute.', '', [
        { label: 'Petits pas', c: 'n5', sound: () => melody([60, 62, 64, 65, 67], 0.4) }, { label: 'Grands sauts', c: 'n2', sound: () => melody([60, 67, 60, 72], 0.5) }],
      'La distance entre deux notes s’appelle un intervalle.'),
      findKeys(60, 72, [
        { title: 'Fais un petit pas vers le haut.', text: 'Pars du do marqué.', marks: [60], target: 62, ok: 'Oui, do puis ré !', then: () => melody([60, 62], 0.6) },
        { title: 'Encore un petit pas.', text: 'Pars du ré marqué.', marks: [62], target: 64, ok: 'Oui, ré puis mi !', then: () => melody([62, 64], 0.6) },
        { title: 'Un grand saut, jusqu’au sol !', text: 'Pars du do marqué.', marks: [60], target: 67, ok: 'Hop ! De do à sol.', then: () => melody([60, 67], 0.6) }]),
      quiz('Petit pas, ou grand saut ?', [C('p', 'Petit pas', 'n5'), C('s', 'Grand saut', 'n2')], (q) => { const ans = 'psp'[q]; return { ans, sound: () => melody([[64, 65], [60, 69], [67, 65]][q], 0.7) }; }, { p: 'Les deux notes sont voisines.', s: 'Les deux notes sont loin.' }),
    ], retenir: 'Un intervalle, c’est la distance entre deux notes.' },
    { id: 'portee', titre: 'La portée, une maison à 5 lignes', exo: '#lecture/portee', steps: [
      readStaff('Les notes habitent sur les lignes et entre les lignes.', 'Plus la note est haute, plus le son est aigu.', [{ d: 0, dit: 'Le do a sa petite ligne à lui, sous la maison.' }, { d: 1, dit: 'Le ré est juste sous la première ligne.' }, { d: 2, dit: 'Le mi est sur la première ligne.' }, { d: 3, dit: 'Le fa est entre deux lignes.' }, { d: 4, dit: 'Le sol est sur la deuxième ligne.' }]),
      quiz('Quelle est cette note ?', [C('do', 'do'), C('mi', 'mi'), C('sol', 'sol')], (q) => { const n = [{ d: 4 }, { d: 0 }, { d: 2 }][q]; return { ans: ['sol', 'do', 'mi'][q], view: staff([n], { width: 220 }) }; }, { do: 'Il a sa petite ligne.', mi: 'Il est sur la première ligne.', sol: 'Il est sur la deuxième ligne.' }),
    ], retenir: 'En bas : grave. En haut : aigu.' },
    { id: 'petite-partition', titre: 'Ma première partition', exo: '#lecture/premiere', steps: [
      follow('La musique se lit comme un livre.', 'De gauche à droite. Suis la note qui s’allume.', () => sheet('0q 1q 2q 0q | 2q 3q 4h', { colored: true }), 88),
      explore('Regarde bien la page.', '', () => sheet('0q 1q 2q 0q | 2q 3q 4h', { colored: true }), [
        ['cle', 'La clé', 'La clé ouvre la maison, tout au début.'], ['chiffrage', 'Le 4', 'Le 4 du haut dit qu’on compte jusqu’à quatre.'], ['barre', 'La barre', 'La barre sépare deux mesures. On recommence à compter un.'], ['notes', 'Les notes', 'Une note vide dure plus longtemps qu’une note pleine.'], ['fin', 'La fin', 'La double barre veut dire : c’est fini !']]),
      quiz('Quelle partition entends-tu ?', [{ id: 'm', aria: 'Les notes montent', draw: () => sheet('0q 1q 2q 4q', { colored: true, small: true }) }, { id: 'd', aria: 'Les notes descendent', draw: () => sheet('4q 2q 1q 0q', { colored: true, small: true }) }], (q) => { const ans = 'dmd'[q]; return { ans, sound: () => melody(ans === 'm' ? [60, 62, 64, 67] : [67, 64, 62, 60], 0.6) }; }, { m: 'Les notes montaient.', d: 'Les notes descendaient.' }),
    ], retenir: 'On lit de gauche à droite, mesure après mesure.' }]],
  ['Au piano', [
    { id: 'ma-main', titre: 'Cinq doigts, cinq numéros', exo: '#piano/clair-de-lune', steps: [
      show('Chaque doigt a son numéro.', 'Le pouce, c’est 1. Le petit doigt, c’est 5.', () => main()),
      findKeys(60, 72, [{ title: 'Pose le pouce sur do.', text: 'Doigt 1.', target: 60, ok: 'Oui !' }, { title: 'Le doigt 2 est juste à côté.', marks: [60], target: 62, ok: 'Ré !' }, { title: 'Et le doigt 3 ?', marks: [60, 62], target: 64, ok: 'Mi !' }, { title: 'Où tombe le petit doigt ?', text: 'Doigt 5.', marks: [60, 62, 64, 65], target: 67, ok: 'Sol ! Toute la main est posée.', then: () => melody(CINQ, 0.35) }]),
      quiz('Quel est ce doigt ?', [C('1', '1', 'n0'), C('3', '3', 'n4'), C('5', '5', 'n7')], (q) => { const ans = '513'[q]; return { ans, view: main(Number(ans)) }; }, { 1: 'C’est le pouce.', 3: 'C’est le doigt du milieu.', 5: 'C’est le petit doigt.' }),
    ], retenir: 'Pouce 1, petit doigt 5. Un doigt par touche.' },
    { id: 'pouce-passe', titre: 'Le pouce passe dessous', exo: '#piano/maman', steps: [
      facts('Huit notes, mais cinq doigts !', 'Après le doigt 3, le pouce se glisse sous la main pour continuer.', [['do ré mi', 'doigts 1, 2, 3'], ['fa', 'le pouce passe dessous : 1'], ['sol la si do', 'doigts 2, 3, 4, 5']], { label: 'Écouter la gamme', sound: () => jeu(GAMME, 1.1, 0.35) }),
      findKeys(60, 72, [{ title: 'Joue mi avec le doigt 3.', marks: [60, 62], target: 64, ok: 'Oui !' }, { title: 'Glisse le pouce sur fa.', text: 'Doigt 1, sous la main.', marks: [60, 62, 64], target: 65, ok: 'Bravo, le pouce est passé !' }, { title: 'Continue avec le doigt 2.', marks: [65], target: 67, ok: 'Sol ! Tu peux aller jusqu’au do.', then: () => jeu(GAMME, 1.1, 0.3) }]),
      quiz('Quel doigt joue le fa de la gamme ?', [C('1', 'Le pouce, 1', 'n0'), C('4', 'Le doigt 4', 'n5')], (q) => ({ ans: '1', view: h('p', { class: 'big' }, ['do ré mi fa', '1 2 3 …', 'mi, puis fa'][q]) }), { 1: 'Le pouce passe dessous, et il reste des doigts pour la suite.' }),
    ], retenir: 'Le pouce passe dessous, et la main continue.' },
    { id: 'doux-fort-piano', titre: 'Jouer doux, jouer fort', exo: '#piano/ode-joie', steps: [
      listen('Le même air, deux façons.', '', [{ label: 'Doux', c: 'n9', sound: () => jeu([64, 64, 65, 67], 1, 0.5, () => 0.2) }, { label: 'Fort', c: 'n0', sound: () => jeu([64, 64, 65, 67], 1, 0.5, () => 1) }], 'Sur un vrai piano, on appuie lentement pour jouer doux, et vite pour jouer fort.'),
      quiz('Et là ?', [C('d', 'De plus en plus doux', 'n9'), C('f', 'De plus en plus fort', 'n0')], (q) => { const ans = 'fdf'[q]; return { ans, sound: () => jeu([60, 62, 64, 65, 67], 1, 0.45, (i) => (ans === 'f' ? 0.15 + i * 0.21 : 1 - i * 0.21)) }; }, { d: 'Le son s’éloigne.', f: 'Le son s’approche.' }),
    ], retenir: 'Doux, c’est p. Fort, c’est f. L’écran ne sent pas la force : essaie sur un vrai piano !' },
    { id: 'lie-pique', titre: 'Glisser ou sautiller', exo: '#piano/jacques', steps: [
      listen('Les notes se tiennent la main, ou elles sautent.', '', [{ label: 'Elles glissent', c: 'n7', sound: () => jeu(CINQ, 1.15) }, { label: 'Elles sautillent', c: 'n2', sound: () => jeu(CINQ, 0.25) }], 'Glisser, c’est lié. Sautiller, c’est piqué.'),
      quiz('Lié, ou piqué ?', [C('l', 'Lié', 'n7'), C('p', 'Piqué', 'n2')], (q) => { const ans = 'plp'[q]; return { ans, sound: () => jeu([[67, 65, 64, 62, 60], [60, 64, 67, 64, 60], [64, 65, 67, 69, 67]][q], ans === 'l' ? 1.15 : 0.25) }; }, { l: 'Pas de trou entre les notes.', p: 'Il y a un petit silence après chaque note.' }),
    ], retenir: 'Lié : les notes se touchent. Piqué : elles rebondissent.' }]],
  ['Chant', [
    { id: 'respire-chante', titre: 'Je respire, je chante', exo: '#chant/sirene', steps: [
      breathe('On gonfle le ventre comme un ballon.', 'Pose une main sur ton ventre. Il gonfle quand tu inspires, sans lever les épaules.'),
      listen('Ta voix peut glisser, ou se poser.', 'Touche, puis essaie de faire pareil avec ta voix.', [
        { label: 'La sirène glisse', c: 'n7', sound: () => [T(60, 0, 1.4, 72), T(72, 1.4, 1.4, 60)] }, { label: 'La note se pose', c: 'n4', sound: () => [T(64, 0, 2.4)] }],
      'Pour chanter une note, on la garde bien droite, comme un fil tendu.'),
      quiz('La deuxième voix chante la même note ?', [C('o', 'Oui, pareil', 'n7'), C('n', 'Non, autre note', 'n0')], (q) => { const ans = 'non'[q]; return { ans, sound: () => sung(62 + q, [4, 0, -5][q]) }; }, { o: 'Les deux notes sont pareilles.', n: 'La deuxième note est différente.' }),
    ], retenir: 'J’inspire, j’écoute la note, puis je chante.' }]],
  ['Accords', [
    { id: 'joyeux-triste', titre: 'Joyeux ou triste', exo: '#oreille/humeur', steps: [
      listen('Trois notes ensemble, c’est un accord.', '', [{ label: 'Plutôt joyeux', c: 'n4', art: visage(true), sound: () => chordAt(on(60, MAJ)) }, { label: 'Plutôt triste', c: 'n9', art: visage(false), sound: () => chordAt(on(60, MIN)) }],
        'Une seule note a changé, celle du milieu !'),
      quiz('Joyeux ou triste ?', [C('j', 'Joyeux', 'n4'), C('t', 'Triste', 'n9')], (q) => { const ans = 'tjt'[q]; return { ans, sound: () => chordAt(on([62, 65, 57][q], ans === 'j' ? MAJ : MIN)) }; }, { j: 'C’est un accord majeur.', t: 'C’est un accord mineur.' }),
    ], retenir: 'Majeur sonne souvent joyeux. Mineur sonne souvent triste.' }]],
  ['Sons inventés', [
    { id: 'rond-piquant', titre: 'Son rond, son piquant', exo: '#son/voix', steps: [
      listen('Touche les deux créatures.', '', creatures([['Rond', 'n7', { h: 0.4, p: 0, t: 0 }], ['Piquant', 'n0', { h: 0.4, p: 1, t: 0 }]]),
        'Elles chantent les mêmes notes. Seule la couleur du son change : c’est le timbre.'),
      quiz('Rond ou piquant ?', [C('r', 'Rond', 'n7'), C('p', 'Piquant', 'n0')], (q) => { const ans = 'prp'[q]; return { ans, sound: () => phrase({ h: [0.2, 0.6, 0.8][q], p: ans === 'p' ? 1 : 0, t: 0 }) }; }, { r: 'Le son était doux, comme une bulle.', p: 'Le son grattait un peu.' }),
    ], retenir: 'Le timbre, c’est la couleur d’un son.' },
    { id: 'calme-tremblant', titre: 'Calme ou tremblant', exo: '#son/voix', steps: [
      listen('Touche les deux créatures.', '', creatures([['Calme', 'n9', { h: 0.5, p: 0.3, t: 0 }], ['Tremblant', 'n4', { h: 0.5, p: 0.3, t: 0.8 }]]),
        'Quand le son monte et descend très vite, il tremble. Ça s’appelle le vibrato.'),
      quiz('Calme ou tremblant ?', [C('c', 'Calme', 'n9'), C('t', 'Tremblant', 'n4')], (q) => { const ans = 'tct'[q]; return { ans, sound: () => phrase({ h: [0.7, 0.2, 0.4][q], p: 0.3, t: ans === 't' ? 0.8 : 0 }) }; }, { c: 'La voix restait bien droite.', t: 'La voix tremblait, comme un fantôme.' }),
    ], retenir: 'Une voix qui tremble, c’est du vibrato.' }]],
  ['Orchestre', [
    { id: 'familles', titre: 'Les familles de l’orchestre', exo: '#orchestre/qui', orc: true, steps: [
      listen('Quatre familles, quatre façons de jouer.', '', [['On frotte : les cordes', 'n2', 'violon', 0], ['On souffle : les bois', 'n7', 'flute', 0], ['On souffle fort : les cuivres', 'n4', 'trompette', -12], ['On tape : les percussions', 'n11', 'xylo', 0]]
        .map(([label, c, k, up]) => ({ label, c, art: picture(k), sound: () => solo(k, 'mel', { beats: 4, up, beat: 0.42 }) })),
        'Le violon, la flûte, la trompette et le xylophone jouent le même air.'),
      quiz('Quelle famille entends-tu ?', [C('cordes', 'Cordes', 'n2'), C('cuivres', 'Cuivres', 'n4'), C('percu', 'Percussions', 'n11')], (q) => { const [ans, k, up] = [['percu', 'xylo', 0], ['cordes', 'cello', -24], ['cuivres', 'trompette', -12]][q]; return { ans, sound: () => solo(k, 'mel', { beats: 4, up, beat: 0.42 }) }; }, { percu: 'On tapait sur le xylophone.', cordes: 'Un archet frottait les cordes du violoncelle.', cuivres: 'C’était la trompette, toute brillante.' }),
    ], retenir: 'Cordes, bois, cuivres, percussions : les quatre familles.' },
    { id: 'melodie-basse', titre: 'La mélodie et la basse', exo: '#orchestre/dirige', orc: true, steps: [
      listen('Dans l’orchestre, chacun a son travail.', '', [{ label: 'La mélodie', c: 'n4', art: picture('flute'), sound: () => solo('flute', 'mel', { beats: 8 }) }, { label: 'La basse', c: 'n9', art: picture('cello'), sound: () => solo('cello', 'bas', { beats: 8 }) }, { label: 'Ensemble', c: 'n7', art: picture('cor'), sound: () => [...solo('flute', 'mel', { beats: 8 }), ...solo('cello', 'bas', { beats: 8 }), ...solo('cor', 'har', { beats: 8 })] }],
        'La mélodie, c’est l’air qu’on chante. La basse, grave et lente, porte tout le monde.'),
      quiz('Mélodie ou basse ?', [C('m', 'La mélodie', 'n4'), C('b', 'La basse', 'n9')], (q) => { const ans = 'bmb'[q]; return { ans, sound: () => (ans === 'm' ? solo('violon', 'mel', { beats: 8 }) : solo(q ? 'cor' : 'cello', 'bas', { beats: 8 })) }; }, { m: 'On pouvait chanter cet air.', b: 'C’était grave et lent.' }),
    ], retenir: 'La mélodie chante, la basse porte.' }]],
  ['Arrangement', [
    { id: 'meme-air', titre: 'L’air qui revient', exo: '#arrangement/air', orc: true, steps: [
      listen('Dans une chanson, un air revient souvent.', '', [{ label: 'Air 1', c: 'n4', sound: () => excerpt({ air: 'A' }, 16) }, { label: 'Air 2', c: 'n9', sound: () => excerpt({ air: 'B' }, 16) }],
        'Au clair de la lune, c’est : air 1, air 1, air 2, air 1.'),
      quiz('Quel air entends-tu ?', [C('A', 'Air 1', 'n4'), C('B', 'Air 2', 'n9')], (q) => { const ans = 'BAB'[q]; return { ans, sound: () => excerpt({ air: ans, on: [['mel'], ['mel', 'basse'], ['mel', 'piano', 'bat']][q] }) }; }, { A: 'C’est l’air du début : « Au clair de la lune ».', B: 'C’est l’autre air, celui du milieu.' }),
    ], retenir: 'L’air 1 revient, l’air 2 fait la surprise.' },
    { id: 'peu-beaucoup', titre: 'Peu ou beaucoup de musiciens', exo: '#arrangement/train', orc: true, steps: [
      listen('Le même air, avec plus ou moins de musiciens.', '', [{ label: 'Tout seul', c: 'n7', sound: () => excerpt({}) }, { label: 'À deux', c: 'n2', sound: () => excerpt({ on: ['mel', 'basse'] }) }, { label: 'Tous ensemble', c: 'n0', sound: () => excerpt({ on: ['mel', 'voix', 'nappe', 'piano', 'basse', 'bat'] }) }],
        'Avec peu de musiciens, c’est calme. Avec beaucoup, c’est la fête !'),
      quiz('Un seul musicien, ou plusieurs ?', [C('u', 'Un seul', 'n7'), C('p', 'Plusieurs', 'n0')], (q) => { const ans = 'pup'[q]; return { ans, sound: () => excerpt({ air: 'ABB'[q], on: ans === 'u' ? ['mel'] : ['mel', 'piano', 'basse', 'bat'] }) }; }, { u: 'La flûte jouait toute seule.', p: 'Plusieurs musiciens jouaient ensemble.' }),
    ], retenir: 'Changer de musiciens, c’est déjà arranger.' }]],
  ['Accords magiques', [
    { id: 'maison', titre: 'La maison des accords', exo: '#accords/chemin', orc: true, steps: [
      listen('Certains accords se reposent, d’autres veulent bouger.', '', [{ label: 'La maison : on est bien', c: 'n4', art: face('joie'), sound: () => progression([0], { bpm: 80 }) }, { label: 'Le pressé : il veut rentrer', c: 'n0', art: face('presse'), sound: () => progression([4], { bpm: 80 }) }, { label: 'Le pressé rentre à la maison', c: 'n7', art: face('balade'), sound: () => progression([4, 0]) }],
        'Quand le pressé arrive à la maison, la musique est contente.'),
      quiz('La musique est rentrée à la maison ?', [C('o', 'Oui, on se repose', 'n4'), C('n', 'Non, on attend', 'n0')], (q) => { const ans = 'non'[q]; return { ans, sound: () => progression(ans === 'o' ? [0, 4, 0] : [[0, 3, 4], [], [0, 5, 4]][q], { bpm: 126 }) }; }, { o: 'Le dernier accord, c’était la maison.', n: 'On s’est arrêté sur le pressé : il manque un pas !' }),
    ], retenir: 'La maison repose, le pressé veut y rentrer.' },
    { id: 'humeurs', titre: 'Les accords racontent une humeur', exo: '#accords/humeur', orc: true, steps: [
      listen('Trois petites histoires.', '', [['Joyeux', 'n4', 'joie', [0, 3, 4, 0], 132], ['Triste', 'n9', 'triste', [5, 1, 2, 5], 108], ['Suspense', 'n0', 'presse', [0, 3, 1, 4], 132]].map(([label, c, f, l, bpm]) => ({ label, c, art: face(f), sound: () => progression(l, { bpm, tune: true }) })),
        'Et toi, qu’est-ce que tu ressens ? Chacun peut entendre une autre histoire.'),
      quiz('Joyeux ou triste ?', [C('j', 'Joyeux', 'n4'), C('t', 'Triste', 'n9')], (q) => { const ans = 'tjt'[q]; return { ans, sound: () => progression(ans === 'j' ? [0, 4, 3, 0] : [[5, 1, 2, 5], [], [5, 1, 7, 5]][q], { key: [0, 5, 2][q], bpm: 120, tune: true }) }; }, { j: 'Il y avait surtout des accords majeurs.', t: 'Il y avait surtout des accords mineurs.' }),
    ], retenir: 'L’ordre des accords raconte une histoire.' }]],
  ['Inventer', [
    { id: 'question-reponse', titre: 'La question et la réponse', exo: '#composer/nouveau', orc: true, steps: [
      listen('Une mélodie, c’est comme parler.', '', [['La question', 'n9', ['debut']], ['La réponse', 'n4', ['fin']], ['Les deux', 'n7', ['debut', 'fin']]].map(([label, c, l]) => ({ label, c, art: tune(AIR[l.at(-1)]), sound: () => songSound(l.map((id) => [id, AIR[id]])) })),
        'La question monte et attend. La réponse rentre à la maison.'),
      quiz('Question ou réponse ?', [C('q', 'Question, on attend', 'n9'), C('r', 'Réponse, c’est fini', 'n4')], (q) => { const ans = 'rqr'[q], p = STEPS.debut.opts({}, q)[[0, 1, 2][q]][1]; return { ans, sound: () => songSound([ans === 'r' ? ['fin', [...p.slice(0, 4), 4, null, 5, null]] : ['suite', [...p.slice(0, 4), 3, null, 4, null]]]) }; }, { q: 'La fin restait en l’air.', r: 'Elle est rentrée à la maison.' }),
    ], retenir: 'Une question, une réponse : voilà une mélodie !' },
    { id: 'meme-idee', titre: 'La même idée qui change', exo: '#composer/nouveau', orc: true, steps: [
      listen('Une petite idée peut revenir déguisée.', '', [{ label: 'L’idée', c: 'n4', art: tune(AIR.debut), sound: () => songSound([['debut', AIR.debut]]) }, ...STEPS.suite.opts(AIR).slice(1).map(([label, p], i) => ({ label, c: ['n7', 'n9'][i], art: tune(p), sound: () => songSound([['debut', AIR.debut], ['suite', p]]) }))],
        'On la reconnaît toujours, même plus haut ou à l’envers.'),
      quiz('La deuxième fois, c’est comment ?', [C('0', 'Pareil', 'n4'), C('2', 'Le contraire', 'n9')], (q) => { const ans = '020'[q], debut = STEPS.debut.opts({}, 0)[q][1]; return { ans, sound: () => songSound([['debut', debut], ['suite', STEPS.suite.opts({ debut })[ans][1]]]) }; }, { 0: 'C’était la même mélodie, deux fois.', 2: 'Ce qui montait est descendu.' }),
    ], retenir: 'Une petite idée suffit pour toute une chanson.' }]],
  ['Les tours de notes', [
    { id: 'etages', titre: 'Un accord est une tour', exo: '#enrichis/tour', orc: true, steps: [
      listen('On empile des notes.', '', [[3, 'n4', 'joie', 'Trois étages'], [4, 'n9', 'reve', 'Quatre étages'], [6, 'n7', 'magie', 'Six étages']].map(([n, c, f, label]) => ({ label, c, art: mood(f), sound: () => towerSound('joyeux', n) })),
        'Plus la tour est haute, plus l’accord est riche.'),
      quiz('Petite tour ou grande tour ?', [C('p', 'Petite, trois étages', 'n4'), C('g', 'Grande, six étages', 'n7')], (q) => { const ans = 'gpg'[q]; return { ans, sound: () => towerSound(q === 2 ? 'triste' : 'joyeux', ans === 'p' ? 3 : 6) }; }, { p: 'Trois notes, une par étage.', g: 'Six notes, une par étage.' }),
    ], retenir: 'Un étage de plus, une couleur de plus.' },
    { id: 'serrer-etirer', titre: 'Serrer, étirer', exo: '#enrichis/devine', orc: true, steps: [
      listen('Quatre tours, quatre humeurs.', '', [['joyeux', 'n4'], ['triste', 'n9'], ['serre', 'n0'], ['etire', 'n7']].map(([id, c]) => ({ label: SHAPES[id][0], c, art: mood(SHAPES[id][2][0][0]), sound: () => towerSound(id) })),
        'Les notes toutes serrées font peur. Les notes étirées font bizarre.'),
      quiz('Tour droite ou tour serrée ?', [C('joyeux', 'Droite et joyeuse', 'n4'), C('serre', 'Serrée, elle a peur', 'n0')], (q) => { const ans = ['serre', 'joyeux', 'serre'][q]; return { ans, sound: () => towerSound(ans, ans === 'serre' ? 4 : 3, [0, 5, 2][q], null, true) }; }, { joyeux: 'Les étages étaient bien espacés.', serre: 'Les étages étaient tout serrés.' }),
    ], retenir: 'Serré, ça fait peur. Étiré, c’est bizarre.' }]],
  ['Danser et inventer', [
    { id: 'trois-temps', titre: 'Un, deux, trois', exo: '#rythme/valse', steps: [
      listen('La marche, ou la danse qui tourne ?', '', [{ label: 'La marche', c: 'n4', sound: () => bars([null, null], { bpm: 104 }) }, { label: 'La danse', c: 'n9', sound: () => bars([null, null, null], { bpm: 116, beats: 3 }) }], 'La marche compte jusqu’à 4. La danse compte jusqu’à 3.'),
      tapAlong('Fais tourner la danse.', 'Un fort, deux doux.', 'q q q', 88),
      quiz('Marche, ou danse qui tourne ?', [C('4', 'La marche', 'n4'), C('3', 'La danse', 'n9')], (q) => { const ans = '343'[q]; return { ans, sound: () => bars(ans === '3' ? [null, null, null, null] : [null, null, null], { bpm: 112, beats: Number(ans) }) }; }, { 3: 'Un, deux, trois. Ça tourne !', 4: 'Un, deux, trois, quatre. On marche !' }),
    ], retenir: 'La valse se danse en comptant : un, deux, trois.' },
    { id: 'cinq-notes', titre: 'Cinq notes magiques', exo: '#improviser/libre', steps: [
      stairs('Do, ré, mi, sol, la.', 'Ces cinq notes sont toujours amies. Monte l’escalier !', [60, 62, 64, 67, 69, 72], 5),
      listen('Finir, ou rester en l’air ?', '', [{ label: 'Fini !', c: 'n0', sound: () => melody([64, 67, 64, 62, 60]) }, { label: 'En l’air…', c: 'n9', sound: () => melody([60, 64, 67, 64, 62]) }], 'Quand on finit sur do, on est rentré à la maison.'),
      quiz('Est-ce que c’est fini ?', [C('o', 'Oui, à la maison', 'n0'), C('n', 'Non, en l’air', 'n9')], (q) => { const ans = 'non'[q] === 'o' ? 'o' : 'n'; return { ans, sound: () => melody(ans === 'o' ? [67, 69, 67, 64, 62, 60] : [[60, 62, 64, 67, 62], [], [64, 62, 60, 64, 69]][q]) }; }, { o: 'On entend le do à la fin.', n: 'Il manque le retour au do.' }),
    ], retenir: 'Do, ré, mi, sol, la : invente ce que tu veux, et finis à la maison.' }]],
  ['Guitare et basse', [
    { id: 'manche', titre: 'Les cordes de la guitare', exo: '#guitare/libre', str: true, steps: [
      listen('Grosse corde, petite corde.', '', [{ label: 'La grosse', c: 'n9', sound: () => [pince(40)] }, { label: 'La petite', c: 'n4', sound: () => [pince(64)] }], 'La grosse corde est grave. La petite est aiguë.'),
      listen('Une case, et ça monte.', 'La même corde, avec le doigt de plus en plus près du corps.', [{ label: 'Écoute', c: 'n7', sound: () => [64, 65, 66, 67].map((m, i) => pince(m, i * 0.6)) }], 'Plus la corde est courte, plus le son est aigu.'),
      quiz('Grosse ou petite corde ?', [C('g', 'Grosse', 'n9'), C('p', 'Petite', 'n4')], (q) => { const ans = 'pgp'[q]; return { ans, sound: () => [pince(ans === 'g' ? [45, 40, 45][q] : [64, 59, 67][q])] }; }, { g: 'Grave, comme un ours.', p: 'Aiguë, comme un oiseau.' }),
    ], retenir: 'Grosse corde : grave. Petite corde : aiguë.' },
    { id: 'premiers-accords', titre: 'Un doigt, un accord', exo: '#guitare/accords', str: true, steps: [
      listen('Un accord, c’est plusieurs cordes ensemble.', '', [{ label: 'Do', c: 'n0', sound: () => [strumChord('do')] }, { label: 'Sol', c: 'n7', sound: () => [strumChord('sol')] }, { label: 'La', c: 'n9', sound: () => [strumChord('la')] }], 'Pose les doigts, puis gratte les trois petites cordes.'),
      quiz('Une corde, ou un accord ?', [C('u', 'Une corde', 'n4'), C('a', 'Un accord', 'n7')], (q) => { const ans = 'aua'[q]; return { ans, sound: () => [ans === 'a' ? strumChord(['do', 'sol', 'sol'][q]) : pince(64)] }; }, { u: 'Une seule note.', a: 'Plusieurs notes ensemble.' }),
    ], retenir: 'Un accord : plusieurs cordes qui chantent ensemble.' },
    { id: 'basse-batterie', titre: 'Les pas du géant', exo: '#basse/suite1', str: true, steps: [
      listen('La basse marche avec le tambour.', '', [{ label: 'Tambour', c: 'n0', sound: () => bars(['h h', 'h h'], { bpm: 76, sound: 'kick', click: false }) }, { label: 'Tambour et basse', c: 'n9', sound: () => [...bars(['h h', 'h h'], { bpm: 76, sound: 'kick', click: false }), ...[36, 36, 33, 33].map((m, i) => grave(m, (i * 120) / 76))] }], 'Ils posent leurs pieds en même temps.'),
      quiz('Est-ce que la basse joue ?', [C('o', 'Oui', 'n9'), C('n', 'Non', 'n4')], (q) => { const ans = 'ono'[q]; return { ans, sound: () => [...bars(['h h'], { bpm: 80, sound: 'kick' }), ...(ans === 'o' ? [grave(36), grave(31, 1.5)] : [])] }; }, { o: 'On entend un son grave et long.', n: 'Il n’y a que le tambour.' }),
    ], retenir: 'La basse et le tambour marchent ensemble.' }]],
];

const ADULT = [
  ['Rythme', [
    { id: 'pulsation', titre: 'Pulsation et mesure', exo: '#rythme/noires', steps: [
      listen('Écoutez où tombe l’appui', 'La pulsation est régulière. L’appui revient à intervalles fixes : c’est la mesure.', [
        { label: 'Mesure à 4 temps', c: 'n4', sound: () => bars([null, null], { bpm: 100 }) }, { label: 'Mesure à 3 temps', c: 'n9', sound: () => bars([null, null, null], { bpm: 100, beats: 3 }) }],
      'À 3 temps, on compte comme une valse : un, deux, trois.'),
      facts('Lire un chiffrage', 'Deux chiffres au début de la portée donnent la mesure.', [['Chiffre du haut', 'nombre de temps'], ['Chiffre du bas', 'durée d’un temps : 4 = noire, 8 = croche'], ['4/4', 'quatre noires'], ['3/4', 'trois noires']]),
      tapAlong('Frappez chaque temps', 'Le premier temps est plus aigu dans le clic.', 'q q q q', 90),
      quiz('Combien de temps par mesure ?', [C('4', '4 temps', 'n4'), C('3', '3 temps', 'n9')], (q) => { const ans = '343'[q]; return { ans, sound: () => bars(ans === '3' ? [null, null, null] : [null, null], { bpm: 104, beats: Number(ans) }) }; }, { 4: 'L’appui revient tous les 4 temps.', 3: 'L’appui revient tous les 3 temps.' }),
    ], retenir: 'La pulsation avance, la mesure la groupe.' },
    { id: 'figures', titre: 'Noires, croches et silences', exo: '#rythme/croches', steps: [
      listen('Trois figures à connaître', 'Touchez chaque mesure pour l’entendre.', [
        { label: 'Noires : 1 temps', score: 'q q q q', sound: () => bars(['q q q q']) }, { label: 'Croches : un demi-temps', score: 'ee ee ee ee', sound: () => bars(['ee ee ee ee']) }, { label: 'Soupirs : 1 temps de silence', score: 'q r q r', sound: () => bars(['q r q r']) }]),
      facts('Chaque figure a son silence', 'Le silence dure exactement comme la note qu’il remplace.', [['Blanche, 2 temps', 'demi-pause'], ['Noire, 1 temps', 'soupir'], ['Croche, un demi-temps', 'demi-soupir']]),
      tapAlong('Comptez le silence', 'Dites « un, deux, trois-et, quatre » et taisez-vous sur le deuxième temps.', 'q r ee q', 80),
      quiz('Quelle mesure entendez-vous ?', [{ id: 'a', score: 'q r ee q', aria: 'Noire, soupir, deux croches, noire' }, { id: 'b', score: 'ee q r q', aria: 'Deux croches, noire, soupir, noire' }], (q) => { const ans = 'bab'[q]; return { ans, sound: () => bars([ans === 'a' ? 'q r ee q' : 'ee q r q']) }; }, { a: 'Le silence est sur le deuxième temps.', b: 'Le silence est sur le troisième temps.' }),
    ], retenir: 'Un silence se compte aussi précisément qu’une note.' },
    { id: 'silences', titre: 'Lire les silences', exo: '#rythme/silences', steps: [
      listen('Quatre signes, quatre durées', 'Touchez chaque signe. Le clic continue pendant le silence.', [
        { label: 'Pause : 4 temps', art: restSign('w'), sound: () => bars(['q q q q', 'P', 'q'], { bpm: 108 }) }, { label: 'Demi-pause : 2 temps', art: restSign('h'), sound: () => bars(['q q R', 'q'], { bpm: 100 }) },
        { label: 'Soupir : 1 temps', art: restSign('q'), sound: () => bars(['q r q q']) }, { label: 'Demi-soupir : un demi-temps', art: restSign('e'), sound: () => bars(['re q re q']) }],
      'Chaque signe vaut la moitié du précédent.'),
      facts('Ne plus confondre pause et demi-pause', 'Les deux sont de petits rectangles. Seule leur place change.', [['Pause', 'suspendue sous la 4e ligne'], ['Demi-pause', 'posée sur la 3e ligne'], ['Pause, cas particulier', 'une mesure entière, même à 3 temps']]),
      tapAlong('Comptez pendant la demi-pause', 'Frappez sur « un » et « quatre ». Dites « deux, trois » sans frapper.', 'q R q', 84),
      quiz('Combien dure ce silence ?', [C('4', '4 temps'), C('2', '2 temps'), C('1', '1 temps'), C('d', 'Un demi-temps')], (q) => { const ans = ['2', 'd', '4'][q]; return { ans, view: rest({ 4: 'w', 2: 'h', d: 'e' }[ans]) }; }, { 4: 'Pause : elle pend sous la ligne.', 2: 'Demi-pause : elle est posée sur la ligne.', 1: '', d: 'Demi-soupir : un seul crochet.' }),
    ], retenir: 'Pause, demi-pause, soupir, demi-soupir : 4, 2, 1, un demi.' },
    { id: 'syncope', titre: 'La syncope', exo: '#rythme/syncopes', steps: [
      listen('Sur le temps, ou entre les temps', '', [{ label: 'Sur le temps', score: 'q q q q', sound: () => bars(['q q q q', 'q q q q']) }, { label: 'Syncope', score: 'eqe eqe', sound: () => bars(['eqe eqe', 'eqe eqe']) }],
        'La syncope commence sur une partie faible et se prolonge sur la partie forte. L’appui semble déplacé.'),
      facts('Syncope ou contretemps ?', 'Les deux jouent avec l’attente de l’auditeur.', [['Contretemps', 'on joue entre les temps, avec un silence sur le temps'], ['Syncope', 'la note tenue passe par-dessus le temps']], { label: 'Écouter un contretemps', sound: () => bars(['re re re re', 're re re q']) }),
      tapAlong('Croche, noire, croche', 'Comptez « un et deux et » : frappez sur « un », « et », puis le second « et ».', 'eqe q q', 72),
      quiz('Syncope, ou tout sur le temps ?', [C('s', 'Syncope', 'n4'), C('t', 'Sur le temps', 'n9')], (q) => { const ans = 'sts'[q]; return { ans, sound: () => bars(ans === 's' ? ['eqe q q', 'eqe q q'] : ['q ee q q', 'q q ee q']) }; }, { s: 'La noire part entre deux temps.', t: 'Chaque temps est frappé.' }),
    ], retenir: 'Gardez la pulsation dans le corps : la syncope s’appuie contre elle.' }]],
  ['Notes', [
    { id: 'cle-de-sol', titre: 'Lire la clé de sol', exo: '#lecture/cle', steps: [
      readStaff('La clé montre le sol', 'Sa boucle entoure la deuxième ligne : c’est le sol. On compte les autres notes à partir de lui.', [{ d: 4, dit: 'sol : deuxième ligne, le repère.' }, { d: 0, dit: 'do central : une ligne ajoutée sous la portée.' }, { d: 6, dit: 'si : la ligne du milieu.' }, { d: 10, dit: 'fa aigu : la ligne du haut.' }]),
      facts('Trois repères valent mieux que tout compter', 'Apprenez do, sol et si, puis lisez les voisines.', [['Sur les lignes', 'mi, sol, si, ré, fa'], ['Entre les lignes', 'fa, la, do, mi']]),
      quiz('Quelle est cette note ?', [C('do', 'do'), C('sol', 'sol'), C('la', 'la'), C('si', 'si')], (q) => ({ ans: ['sol', 'la', 'si'][q], view: staff([[{ d: 4 }, { d: 5 }, { d: 6 }][q]], { width: 220 }) }), { sol: 'Deuxième ligne.', la: 'Juste au-dessus du sol.', si: 'La ligne du milieu.', do: '' }),
    ], retenir: 'Partez toujours du sol de la clé.' },
    { id: 'alterations', titre: 'Dièses et bémols', exo: '#lecture/alterations', steps: [
      facts('Un demi-ton plus haut ou plus bas', 'Le demi-ton est le plus petit écart du piano : d’une touche à sa voisine immédiate, noire ou blanche.', [['♯ dièse', 'monte d’un demi-ton'], ['♭ bémol', 'descend d’un demi-ton'], ['♮ bécarre', 'annule l’altération']], { label: 'fa, puis fa♯', sound: () => melody([65, 66], 0.8) }),
      findKeys(60, 72, [
        { title: 'Jouez fa♯', text: 'Partez de fa, montez d’un demi-ton.', marks: [65], target: 66, ok: 'Oui, la touche noire à droite du fa.' },
        { title: 'Jouez si♭', text: 'Partez de si, descendez d’un demi-ton.', marks: [71], target: 70, ok: 'Oui, la touche noire à gauche du si.' },
        { title: 'Jouez sol♭', text: 'Partez de sol, descendez d’un demi-ton.', marks: [67], target: 66, ok: 'C’est la même touche que fa♯ : deux noms, un seul son au piano.' }]),
      quiz('Combien de demi-tons ?', [C('1', '1'), C('2', '2')], (q) => ({ ans: ['1', '2', '1'][q], view: h('p', { class: 'big' }, ['de mi à fa', 'de fa à sol', 'de si à do'][q]), sound: () => melody([[64, 65], [65, 67], [71, 72]][q], 0.7) }), (a, q) => ['Aucune touche noire entre mi et fa.', 'fa♯ se trouve entre les deux.', 'Aucune touche noire entre si et do.'][q]),
    ], retenir: 'mi-fa et si-do sont les deux demi-tons naturels.' },
    { id: 'partition', titre: 'Lire une partition', exo: '#lecture/partition', steps: [
      explore('Avant de jouer, parcourez la page', 'Ces repères se lisent toujours dans le même ordre.', () => sheet('2q 2q 3q 4q | 4q 3q 2h', { nuance: 'mf', repeat: true }), [
        ['cle', 'Clé', 'Clé de sol : la deuxième ligne est un sol.'], ['chiffrage', 'Chiffrage', '4/4 : quatre noires par mesure.'], ['nuance', 'Nuance', 'mf, mezzo forte : moyennement fort. p est doux, f est fort.'], ['barre', 'Barre de mesure', 'Elle sépare deux mesures. Le temps qui la suit est le plus appuyé.'], ['notes', 'Notes', 'Lisez d’abord le rythme, puis les hauteurs. Une tête vide avec une queue est une blanche : 2 temps.'], ['fin', 'Reprise', 'Deux points avant la double barre : on rejoue depuis le début.']]),
      follow('Suivez des yeux', 'La note jouée s’allume. Essayez de regarder une note en avance.', () => sheet('2q 2q 3q 4q | 4q 3q 2h', { nuance: 'mf' }), 92),
      follow('Avec des croches et un silence', 'Deux croches reliées par une barre tiennent dans un temps.', () => sheet('0q 2e 4e 7q rq | 5q 4e 3e 0h', {}), 80),
      quiz('Quelle partition entendez-vous ?', [{ id: 'a', aria: 'Première partition', draw: () => sheet('0q 2q 4h', { small: true }) }, { id: 'b', aria: 'Deuxième partition', draw: () => sheet('0q 2e 4e 4h', { small: true }) }], (q) => { const ans = 'bab'[q]; return { ans, sound: () => sheet(ans === 'a' ? '0q 2q 4h' : '0q 2e 4e 4h', { small: true }).sounds(88) }; }, { a: 'Deux noires, puis une blanche.', b: 'Le deuxième temps contient deux croches.' }),
    ], retenir: 'Clé, chiffrage, nuance, rythme, puis hauteurs.' }]],
  ['Au piano', [
    { id: 'main-droite', titre: 'Placer sa main', exo: '#piano/largo', steps: [
      show('Un numéro par doigt', 'De 1 pour le pouce à 5 pour l’auriculaire, aux deux mains. Les chiffres au-dessus des notes sont des doigtés.', () => main()),
      facts('La position de do', 'Cinq doigts sur cinq touches voisines : la main ne bouge plus, seuls les doigts jouent.', [['Poignet', 'souple, à la hauteur des touches'], ['Doigts', 'arrondis, comme sur une balle'], ['do ré mi fa sol', '1 2 3 4 5']], { label: 'Écouter la position', sound: () => jeu(CINQ, 1.1, 0.4) }),
      findKeys(60, 72, [{ title: 'Pouce sur do : jouez le doigt 3', marks: [60], target: 64, ok: 'Oui, mi.' }, { title: 'Le doigt 5', marks: [60], target: 67, ok: 'Oui, sol.' }, { title: 'Le doigt 4', marks: [60], target: 65, ok: 'Oui, fa.' }]),
      quiz('Quel doigt est en couleur ?', [C('2', '2'), C('4', '4'), C('5', '5')], (q) => { const ans = '425'[q]; return { ans, view: main(Number(ans)) }; }, { 2: 'L’index.', 4: 'L’annulaire.', 5: 'L’auriculaire.' }),
    ], retenir: 'Pouce 1, auriculaire 5. En position de do, chaque doigt garde sa touche.' },
    { id: 'passage-pouce', titre: 'Passer le pouce', exo: '#piano/menuet', steps: [
      facts('Huit notes pour cinq doigts', 'En montant, le pouce passe sous la main. En descendant, le doigt 3 passe par-dessus le pouce.', [['do ré mi', '1 2 3'], ['fa sol la si do', '1 2 3 4 5'], ['En descendant', '5 4 3 2 1, puis 3 2 1']], { label: 'Écouter la gamme', sound: () => jeu([...GAMME, ...GAMME.slice(0, 7).reverse()], 1.1, 0.28) }),
      findKeys(60, 72, [{ title: 'Le pouce vient de passer : quelle touche ?', text: 'Vous avez joué do ré mi avec 1 2 3.', marks: [60, 62, 64], target: 65, ok: 'Oui, fa, avec le pouce.' }, { title: 'Où finit le doigt 5 ?', text: 'Le pouce est sur fa.', marks: [65], target: 72, ok: 'Oui, do : la gamme est complète.', then: () => jeu(GAMME, 1.1, 0.25) }]),
      quiz('Gamme de do, main droite : quel doigt ?', [C('1', '1'), C('3', '3'), C('5', '5')], from([{ ans: '1', view: h('p', { class: 'big' }, 'le fa, en montant') }, { ans: '5', view: h('p', { class: 'big' }, 'le dernier do') }, { ans: '3', view: h('p', { class: 'big' }, 'le mi, en descendant') }]), { 1: 'Le pouce passe dessous.', 3: 'Il passe par-dessus le pouce.', 5: 'Il reste le dernier doigt.' }),
    ], retenir: 'En montant, le pouce passe dessous après 3. En descendant, 3 passe dessus.' },
    { id: 'nuances', titre: 'Les nuances', exo: '#piano/brahms', steps: [
      listen('La même phrase, trois nuances', '', [{ label: 'p, piano', c: 'n9', sound: () => jeu([64, 67, 72, 71, 69, 67], 1.1, 0.4, () => 0.2) }, { label: 'mf, mezzo forte', c: 'n7', sound: () => jeu([64, 67, 72, 71, 69, 67], 1.1, 0.4, () => 0.5) }, { label: 'f, forte', c: 'n0', sound: () => jeu([64, 67, 72, 71, 69, 67], 1.1, 0.4, () => 1) }], 'Au piano, c’est la vitesse d’enfoncement de la touche qui fait la nuance, pas la pression.'),
      facts('Les signes', 'Un écran ne mesure pas la force du doigt : travaillez les nuances sur un vrai clavier.', [['pp, p, mp', 'très doux, doux, assez doux'], ['mf, f, ff', 'assez fort, fort, très fort'], ['crescendo, <', 'de plus en plus fort'], ['decrescendo, >', 'de moins en moins fort']]),
      quiz('Qu’entendez-vous ?', [C('c', 'Crescendo'), C('d', 'Decrescendo'), C('s', 'Nuance stable')], (q) => { const ans = 'dcs'[q]; return { ans, sound: () => jeu([60, 64, 67, 72, 67, 64], 1.1, 0.38, (i) => ({ c: 0.12 + i * 0.17, d: 1 - i * 0.17, s: 0.5 })[ans]) }; }, { c: 'Le son grandit.', d: 'Le son diminue.', s: 'La force ne change pas.' }),
    ], retenir: 'p doux, f fort, crescendo pour grandir. C’est la vitesse de la touche qui compte.' },
    { id: 'legato', titre: 'Lier ou détacher', exo: '#piano/jacques', steps: [
      listen('Les mêmes notes, deux articulations', '', [{ label: 'Legato', c: 'n7', sound: () => jeu(CINQ, 1.15) }, { label: 'Staccato', c: 'n2', sound: () => jeu(CINQ, 0.22) }], 'Seule la durée tenue change. La pulsation reste la même.'),
      facts('Ce que fait la main', '', [['Legato, une courbe au-dessus des notes', 'on relâche une touche quand la suivante est enfoncée'], ['Staccato, un point sur la note', 'on relâche tout de suite, en gardant le tempo']]),
      quiz('Legato ou staccato ?', [C('l', 'Legato', 'n7'), C('s', 'Staccato', 'n2')], (q) => { const ans = 'lsl'[q]; return { ans, sound: () => jeu([[72, 71, 69, 67, 65], [60, 64, 67, 72, 67], [67, 69, 67, 65, 64]][q], ans === 'l' ? 1.15 : 0.22, 0.4) }; }, { l: 'Aucun silence entre les notes.', s: 'Un silence suit chaque note.' }),
    ], retenir: 'Legato : une touche relève l’autre. Staccato : on relâche aussitôt.' }]],
  ['Chant', [
    { id: 'attaquer-juste', titre: 'Respirer et attaquer juste', exo: '#chant/tenue', steps: [
      breathe('Le souffle porte la note', 'Une main sur le ventre : il se gonfle à l’inspiration, les épaules restent basses. Puis soufflez lentement, d’un débit égal.', 3, 6),
      listen('Trois façons d’attaquer', 'Chaque exemple donne la note, puis une voix qui la reprend.', [
        { label: 'Attaque juste', c: 'n7', sound: () => sung(57) }, { label: 'Attaque par-dessous', c: 'n2', sound: () => [T(57, 0, 1), T(54, 1.3, 0.5, 57), T(57, 1.8, 0.9)] }, { label: 'Note qui baisse', c: 'n0', sound: () => [T(57, 0, 1), T(57, 1.3, 0.5), T(57, 1.8, 1.6, 56)] }],
      'La voix qui baisse à la fin manque souvent de souffle.'),
      facts('Entendre avant de chanter', 'Avant de chanter, rejouez la note dans votre tête. La voix suit ce que l’oreille a préparé.', [['1', 'écouter la note'], ['2', 'l’imaginer en inspirant'], ['3', 'attaquer directement dessus'], ['Justesse', 'se mesure en cents, 100 par demi-ton']]),
      quiz('La voix est-elle juste ?', [C('b', 'Trop basse'), C('j', 'Juste'), C('h', 'Trop haute')], (q) => { const ans = 'bjh'[q]; return { ans, sound: () => sung([55, 58, 53][q], { b: -0.7, j: 0, h: 0.7 }[ans]) }; }, { b: 'Elle est 70 cents sous la note.', j: 'Les deux hauteurs coïncident.', h: 'Elle est 70 cents au-dessus.' }),
    ], retenir: 'Écouter, imaginer, inspirer, chanter.' }]],
  ['Gammes et intervalles', [
    { id: 'gamme-majeure', titre: 'Construire une gamme majeure', exo: '#oreille/gammes', steps: [
      facts('Une suite d’écarts, toujours la même', 'ton, ton, demi-ton, ton, ton, ton, demi-ton. C’est ce patron qui fait la gamme majeure, quelle que soit la note de départ.', null, { label: 'Écouter do majeur', sound: () => melody([60, 62, 64, 65, 67, 69, 71, 72], 0.32) }),
      findKeys(65, 77, [
        { title: 'Construisez fa majeur : un ton', text: 'fa → deux demi-tons plus haut.', marks: [65], target: 67, ok: 'sol' }, { title: 'Encore un ton', marks: [65, 67], target: 69, ok: 'la' },
        { title: 'Un demi-ton', marks: [65, 67, 69], target: 70, ok: 'si♭ : le patron impose le bémol.' }, { title: 'Un ton', marks: [65, 67, 69, 70], target: 72, ok: 'do' },
        { title: 'Un ton', marks: [65, 67, 69, 70, 72], target: 74, ok: 'ré' }, { title: 'Un ton', marks: [65, 67, 69, 70, 72, 74], target: 76, ok: 'mi' },
        { title: 'Un demi-ton pour finir', marks: [65, 67, 69, 70, 72, 74, 76], target: 77, ok: 'fa : la gamme est complète.', then: () => melody([65, 67, 69, 70, 72, 74, 76, 77], 0.2) }], (m, a) => { const d = m - Math.max(...a.marks); return d > 0 ? `${demi(d)} plus haut. Relisez l’écart demandé.` : 'On monte toujours.'; }),
      quiz('Gamme majeure ou mineure ?', [C('M', 'Majeure', 'n4'), C('m', 'Mineure', 'n9')], (q) => { const ans = 'mMm'[q]; const r = [57, 62, 60][q]; return { ans, sound: () => melody(on(r, ans === 'M' ? [0, 2, 4, 5, 7, 9, 11, 12] : [0, 2, 3, 5, 7, 8, 10, 12]), 0.3) }; }, { M: 'La troisième note est à 4 demi-tons.', m: 'La troisième note est à 3 demi-tons.' }),
    ], retenir: 'ton, ton, demi-ton, ton, ton, ton, demi-ton.' },
    { id: 'intervalle', titre: 'Mesurer un intervalle', exo: '#oreille/int1', steps: [
      facts('Comptez les noms, puis les demi-tons', 'De do à sol, on nomme do, ré, mi, fa, sol : cinq noms, donc une quinte.', [['Tierce majeure', '4 demi-tons'], ['Quinte juste', '7 demi-tons'], ['Octave', '12 demi-tons']], { label: 'Tierce, quinte, octave', sound: () => melody([60, 64, 60, 67, 60, 72], 0.6) }),
      findKeys(60, 72, [
        { title: 'La quinte au-dessus de do', text: '7 demi-tons.', marks: [60], target: 67, ok: 'Oui, sol.' }, { title: 'La tierce majeure au-dessus de fa', text: '4 demi-tons.', marks: [65], target: 69, ok: 'Oui, la.' }, { title: 'La quinte au-dessus de ré', text: '7 demi-tons.', marks: [62], target: 69, ok: 'Oui, encore la.' }],
      (m, a) => `${demi(Math.abs(m - a.marks[0]))}. Cherchez encore.`),
      quiz('Quel intervalle entendez-vous ?', [C('t', 'Tierce majeure'), C('q', 'Quinte juste'), C('o', 'Octave')], (q) => { const ans = 'qot'[q]; const r = [60, 57, 62][q]; return { ans, sound: () => melody([r, r + { t: 4, q: 7, o: 12 }[ans]], 0.8) }; }, { t: '4 demi-tons.', q: '7 demi-tons.', o: '12 demi-tons, la même note plus haut.' }),
    ], retenir: 'Le nom vient des notes comptées, la qualité vient des demi-tons.' },
    { id: 'intervalles-noms', titre: 'Nommer tous les intervalles', exo: '#oreille/int2', steps: [
      facts('Deux familles', 'Le nombre vient des notes comptées. Le qualificatif dépend de la famille.', [['Quarte, quinte, octave', 'justes : 5, 7 et 12 demi-tons'], ['Seconde', 'mineure 1, majeure 2'], ['Tierce', 'mineure 3, majeure 4'], ['Sixte', 'mineure 8, majeure 9'], ['Septième', 'mineure 10, majeure 11']], { label: 'De la seconde mineure à l’octave', sound: () => [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12].flatMap((n, i) => [N(60, i * 1.1, 0.5), N(60 + n, i * 1.1 + 0.45, 0.6)]) }),
      listen('Retenez-les par une mélodie', 'Le début d’un air connu donne l’intervalle.', [
        { label: 'Seconde majeure : Frère Jacques', c: 'n5', sound: () => melody([60, 62, 64, 60], 0.5) }, { label: 'Quarte juste : La Marseillaise', c: 'n9', sound: () => [N(67, 0, 0.3), N(67, 0.4, 0.15), N(67, 0.6, 0.35), N(72, 1, 0.5), N(72, 1.5, 0.5), N(74, 2, 0.5), N(74, 2.5, 0.5), N(79, 3, 0.9)] },
        { label: 'Quinte juste : Ah ! vous dirai-je, maman', c: 'n7', sound: () => melody([60, 60, 67, 67, 69, 69, 67], 0.45) }, { label: 'Sixte majeure : My Bonnie', c: 'n2', sound: () => [N(60, 0, 0.45), N(69, 0.5, 0.7), N(67, 1.25, 0.25), N(65, 1.5, 0.5), N(67, 2, 0.5), N(65, 2.5, 0.5), N(62, 3, 0.5), N(60, 3.5, 0.8)] }],
      'Dans La Marseillaise, la quarte est le saut vers « enfants ».'),
      findKeys(60, 74, [
        { title: 'La quarte juste au-dessus de ré', text: '5 demi-tons.', marks: [62], target: 67, ok: 'Oui, sol.' }, { title: 'La sixte majeure au-dessus de do', text: '9 demi-tons.', marks: [60], target: 69, ok: 'Oui, la.' }, { title: 'La septième mineure au-dessus de do', text: '10 demi-tons.', marks: [60], target: 70, ok: 'Oui, si♭ : do à si compte sept noms.' }],
      (m, a) => `${demi(Math.abs(m - a.marks[0]))}. Cherchez encore.`),
      quiz('Quel intervalle entendez-vous ?', [C('2', 'Seconde majeure'), C('4', 'Quarte juste'), C('5', 'Quinte juste'), C('6', 'Sixte majeure')], (q) => { const ans = ['4', '2', '6'][q]; const r = [60, 65, 58][q]; return { ans, sound: () => melody([r, r + { 2: 2, 4: 5, 5: 7, 6: 9 }[ans]], 0.8) }; }, { 2: '2 demi-tons, comme Frère Jacques.', 4: '5 demi-tons, comme La Marseillaise.', 5: '7 demi-tons.', 6: '9 demi-tons, comme My Bonnie.' }),
    ], retenir: 'Quarte, quinte et octave sont justes. Les autres sont majeures ou mineures.' },
    { id: 'intervalle-portee', titre: 'Voir un intervalle sur la portée', exo: '#lecture/intervalles', steps: [
      readStaff('Comptez les places', 'On compte les lignes et les interlignes, note de départ comprise.', [{ d: 2, dit: 'mi : première ligne, on part d’ici. C’est 1.' }, { d: 3, dit: 'fa : l’interligne juste au-dessus. Une seconde.' }, { d: 4, dit: 'sol : la ligne suivante. Une tierce.' }, { d: 6, dit: 'si : deux lignes plus haut. Une quinte.' }]),
      facts('Le coup d’œil qui évite de compter', 'Regardez si les deux notes sont de même nature.', [['Ligne et ligne, ou interligne et interligne', 'tierce, quinte, septième'], ['Ligne et interligne', 'seconde, quarte, sixte, octave']]),
      quiz('Quel intervalle voyez-vous ?', [C('2', 'Seconde'), C('3', 'Tierce'), C('4', 'Quarte'), C('5', 'Quinte')], (q) => { const ans = ['3', '5', '4'][q]; const lo = [4, 2, 3][q]; return { ans, view: staff([{ d: lo }, { d: lo + Number(ans) - 1 }], { width: 220 }), sound: () => melody([midiOf({ d: lo }), midiOf({ d: lo + Number(ans) - 1 })], 0.7) }; }, { 2: '', 3: 'Deux lignes voisines.', 4: 'Un interligne, puis une ligne : intervalle pair.', 5: 'Deux lignes, avec une ligne entre elles.' }),
    ], retenir: 'Même nature : 3, 5, 7. Nature différente : 2, 4, 6, 8.' }]],
  ['Accords', [
    { id: 'majeur-mineur', titre: 'Majeur ou mineur', exo: '#oreille/acc1', steps: [
      listen('Écoutez ces deux accords', 'Une seule note les sépare.', [{ label: 'Do majeur', c: 'n4', sound: () => chordAt(on(60, MAJ)) }, { label: 'Do mineur', c: 'n9', sound: () => chordAt(on(60, MIN)) }],
        'On décrit souvent le majeur comme lumineux et le mineur comme sombre. C’est une habitude d’écoute, pas une règle.'),
      chordShapes('Tout se joue sur la tierce', 'La fondamentale et la quinte ne bougent pas.', [
        { label: 'Majeur', midis: [60, 64, 67], facts: [['do → mi', '4 demi-tons, tierce majeure'], ['mi → sol', '3 demi-tons']] }, { label: 'Mineur', midis: [60, 63, 67], facts: [['do → mi♭', '3 demi-tons, tierce mineure'], ['mi♭ → sol', '4 demi-tons']] }]),
      findKeys(65, 76, [
        { title: 'Trouvez la tierce de sol majeur', text: '4 demi-tons au-dessus de sol.', marks: [67, 74], target: 71, ok: 'Oui, si.', then: () => chordAt([67, 71, 74]) }, { title: 'Et celle de sol mineur ?', text: 'Un demi-ton plus bas.', marks: [67, 74], target: 70, ok: 'Oui, si♭.', then: () => chordAt([67, 70, 74]) }],
      (m) => `${demi(Math.abs(m - 67))} ${m > 67 ? 'au-dessus' : 'au-dessous'} de sol. Cherchez encore.`),
      quiz('Majeur ou mineur ?', [C('M', 'Majeur', 'n4'), C('m', 'Mineur', 'n9')], (q) => { const ans = 'mMm'[q]; const c = on([57, 62, 65][q], ans === 'M' ? MAJ : MIN); return { ans, sound: () => [...chordAt(c), ...c.map((m, i) => N(m, 1.9 + i * 0.32, 0.5))] }; }, { M: 'La tierce fait 4 demi-tons.', m: 'La tierce fait 3 demi-tons.' }),
    ], retenir: 'Majeur : 4 demi-tons, puis 3. Mineur : 3, puis 4.' },
    { id: 'renversements', titre: 'Les renversements', exo: '#oreille/renv', steps: [
      chordShapes('Mêmes notes, autre basse', 'Renverser un accord, c’est changer la note la plus grave. L’accord garde son nom.', [
        { label: 'Fondamental', midis: [60, 64, 67], facts: [['Basse', 'do, la fondamentale'], ['Impression', 'stable']] }, { label: '1er renversement', midis: [64, 67, 72], facts: [['Basse', 'mi, la tierce'], ['Impression', 'plus légère, en mouvement']] }, { label: '2e renversement', midis: [67, 72, 76], facts: [['Basse', 'sol, la quinte'], ['Impression', 'en attente d’une suite']] }]),
      facts('À quoi cela sert', 'Les renversements rapprochent les accords : la main bouge peu et les voix s’enchaînent.', [['do majeur', 'do, mi, sol'], ['puis fa majeur, 2e renversement', 'do, fa, la'], ['Note commune', 'do ne bouge pas']], { label: 'Écouter l’enchaînement', sound: () => [...chordAt([60, 64, 67], 0, 1), ...chordAt([60, 65, 69], 1.1, 1), ...chordAt([60, 64, 67], 2.2, 1.6)] }),
      quiz('Quelle position voyez-vous ?', [C('fond', 'Fondamentale'), C('r1', '1er renversement'), C('r2', '2e renversement')], (q) => { const ans = ['r1', 'r2', 'fond'][q]; const midis = [[64, 67, 72], [67, 72, 76], [60, 64, 67]][q]; const b = miniKeyboard(60, 77); b.mark(midis); return { ans, view: h('div', { class: 'step' }, h('p', { class: 'note' }, 'Accord de do majeur'), b), sound: () => chordAt(midis) }; }, position),
    ], retenir: 'Regardez la basse : fondamentale, tierce ou quinte.' },
    { id: 'cadence', titre: 'La cadence', exo: '#oreille/cadences', steps: [
      listen('Comment la phrase se termine', 'Une cadence ponctue la musique, comme un signe de ponctuation.', [
        { label: 'Parfaite', c: 'n7', sound: () => cadence('parfaite') }, { label: 'Demi-cadence', c: 'n4', sound: () => cadence('demi') }, { label: 'Rompue', c: 'n9', sound: () => cadence('rompue') }],
      'La parfaite conclut. La demi-cadence reste ouverte. La rompue surprend.'),
      facts('Les degrés en jeu', 'On numérote les accords selon leur note de départ dans la gamme. En do majeur :', [['Parfaite', 'V → I, sol puis do'], ['Demi-cadence', 'arrêt sur V, sol'], ['Rompue', 'V → VI, sol puis la mineur']]),
      quiz('Quelle cadence ?', [C('parfaite', 'Parfaite', 'n7'), C('demi', 'Demi-cadence', 'n4'), C('rompue', 'Rompue', 'n9')], (q) => { const ans = ['demi', 'parfaite', 'rompue'][q]; return { ans, sound: () => cadence(ans, [0, -2, 1][q]) }; }, { parfaite: 'V puis I : point final.', demi: 'Arrêt sur V : une virgule.', rompue: 'VI remplace I : une surprise.' }),
    ], retenir: 'Point final, virgule ou surprise : écoutez le dernier accord.' }]],
  ['Sound design', [
    { id: 'formes-onde', titre: 'Les formes d’onde', exo: '#son/modele', steps: [
      listen('Une même note, quatre timbres', 'Un synthétiseur part d’une onde simple.', [['Sinus', 'n9'], ['Triangle', 'n7'], ['Scie', 'n0'], ['Carré', 'n4']].map(([label, c], onde) => ({ label, c, sound: () => [P(A({ onde, filtre: 1, reso: 0 }))] })),
        'Du plus lisse au plus riche : ce qui change, ce sont les harmoniques.'),
      facts('Les harmoniques', 'Un son contient sa note, plus des notes plus aiguës et plus faibles, à 2, 3, 4 fois sa fréquence.', [['Sinus', 'aucune harmonique'], ['Triangle', 'les impaires, très faibles'], ['Scie', 'toutes'], ['Carré', 'les impaires, fortes']]),
      tweak('Voyez les harmoniques', 'Changez d’onde. En rouge, la note ; en bleu, ses harmoniques.', { onde: 0, filtre: 1, reso: 0 }, ['onde'], 'son'),
      quiz('Quelle onde entendez-vous ?', [C('0', 'Sinus', 'n9'), C('2', 'Scie', 'n0'), C('3', 'Carré', 'n4')], (q) => { const ans = '203'[q]; return { ans, sound: () => [P(A({ onde: Number(ans), filtre: 1, reso: 0 }), [48, 55, 50][q])] }; }, { 0: 'Lisse et sans brillance : aucune harmonique.', 2: 'Brillante et pleine : toutes les harmoniques.', 3: 'Creuse, comme un vieux jeu vidéo : seulement les impaires.' }),
    ], retenir: 'Le timbre vient des harmoniques.' },
    { id: 'filtre', titre: 'Le filtre', exo: '#son/modele', steps: [
      listen('Retirer plutôt qu’ajouter', 'Un filtre passe-bas laisse passer le grave et coupe l’aigu.', [{ label: 'Filtre ouvert', c: 'n4', sound: () => [P(A({ filtre: 0.95 }))] }, { label: 'Filtre fermé', c: 'n9', sound: () => [P(A({ filtre: 0.25 }))] }],
        'Fermé, le son paraît sourd, comme derrière une porte.'),
      tweak('Fermez et ouvrez', 'La résonance renforce les harmoniques juste au bord de la coupure.', { filtre: 0.9 }, ['filtre', 'reso'], 'son'),
      quiz('Le filtre est-il ouvert ou fermé ?', [C('o', 'Ouvert', 'n4'), C('f', 'Fermé', 'n9')], (q) => { const ans = 'fof'[q]; return { ans, sound: () => [P(A({ onde: q === 2 ? 3 : 2, filtre: ans === 'o' ? 0.9 : 0.25 }), [50, 48, 55][q])] }; }, { o: 'Les aigus passaient.', f: 'Les aigus manquaient.' }),
    ], retenir: 'Filtre fermé : sourd. Filtre ouvert : brillant.' },
    { id: 'enveloppe', titre: 'L’enveloppe', exo: '#son/modele2', steps: [
      listen('La forme du volume', 'La même onde peut évoquer une corde pincée ou une nappe.', [{ label: 'Attaque rapide', c: 'n0', sound: () => [P(A({ att: 0, main: 0.1, rel: 0.2 }), 48, 0, 1)] }, { label: 'Attaque lente', c: 'n9', sound: () => [P(A({ att: 0.75, main: 0.9, rel: 0.7 }), 48, 0, 1.6)] }],
        'L’enveloppe décrit le volume, du début à la fin de la note.'),
      facts('Trois réglages', '', [['Attaque', 'temps pour monter'], ['Maintien', 'volume tant que la touche est tenue'], ['Relâche', 'temps pour s’éteindre']]),
      tweak('Dessinez l’enveloppe', 'Bougez les trois réglages, puis écoutez.', { att: 0.3 }, ['att', 'main', 'rel'], 'env'),
      quiz('Quel réglage a changé ?', [C('att', 'Attaque', 'n0'), C('rel', 'Relâche', 'n9')], (q) => { const ans = ['rel', 'att', 'rel'][q]; return { ans, sound: () => [P(A({ att: 0, rel: 0.15 }), 48, 0, 0.8), P(A({ att: ans === 'att' ? 0.75 : 0, rel: ans === 'rel' ? 0.85 : 0.15 }), 48, 1.5, 0.8)] }; }, { att: 'Le second son arrivait progressivement.', rel: 'Le second son s’éteignait lentement.' }),
    ], retenir: 'Attaque, maintien, relâche : la vie de la note.' },
    { id: 'mouvement', titre: 'Vibrato et écho', exo: '#son/modele2', steps: [
      listen('Donner du mouvement', 'Un son immobile lasse vite.', [{ label: 'Sans mouvement', c: 'n9', sound: () => [P(A({}), 60, 0, 1.4)] }, { label: 'Vibrato', c: 'n4', sound: () => [P(A({ vib: 0.6 }), 60, 0, 1.4)] }, { label: 'Écho', c: 'n7', sound: () => [P(A({ echo: 0.7, main: 0.3 }), 60, 0, 0.25)] }],
        'Le vibrato fait osciller la hauteur. L’écho répète le son.'),
      tweak('Réglez le vibrato et l’écho', 'Un peu suffit souvent.', { rel: 0.15 }, ['vib', 'echo'], 'mov', 60),
      quiz('Quel effet entendez-vous ?', [C('vib', 'Vibrato', 'n4'), C('echo', 'Écho', 'n7')], (q) => { const ans = ['echo', 'vib', 'echo'][q]; return { ans, sound: () => [P(A(ans === 'vib' ? { vib: 0.7 } : { echo: 0.8, rel: 0.1 }), [55, 60, 62][q], 0, ans === 'vib' ? 1.4 : 0.25)] }; }, { vib: 'La hauteur oscillait.', echo: 'Le son revenait, plus faible.' }),
    ], retenir: 'Vibrato : la hauteur bouge. Écho : le son revient.' }]],
  ['Orchestration', [
    { id: 'timbres', titre: 'Familles et timbres', exo: '#orchestre/porte', orc: true, steps: [
      listen('La même note, quatre couleurs', 'Écoutez surtout le début de chaque note.', [['Violon', 'n2', 'violon'], ['Clarinette', 'n7', 'clar'], ['Trompette', 'n4', 'trompette'], ['Xylophone', 'n11', 'xylo']].map(([label, c, k]) => ({ label, c, art: picture(k), sound: () => [tone(k, 72, 0, 1.6)] })),
        'L’attaque et la richesse en harmoniques trahissent l’instrument.'),
      facts('Quatre familles', '', [['Cordes', 'un archet frotte la corde, le son dure à volonté'], ['Bois', 'l’air vibre dans un tube : souffle pour la flûte, anche pour la clarinette'], ['Cuivres', 'les lèvres vibrent, le son porte loin'], ['Percussions', 'un choc net, puis le son s’éteint']]),
      quiz('Quelle famille entendez-vous ?', [C('cordes', 'Cordes', 'n2'), C('bois', 'Bois', 'n7'), C('cuivres', 'Cuivres', 'n4'), C('percu', 'Percussions', 'n11')], (q) => { const [ans, k, up] = [['cuivres', 'cor', -12], ['cordes', 'violon', 0], ['bois', 'clar', -12]][q]; return { ans, sound: () => solo(k, 'mel', { beats: 8, up, beat: 0.42 }) }; }, { cuivres: 'C’était le cor, le plus doux des cuivres.', cordes: 'C’était le violon.', bois: 'C’était la clarinette.' }),
    ], retenir: 'Le timbre s’entend d’abord dans l’attaque.' },
    { id: 'tessiture', titre: 'La tessiture', exo: '#orchestre/melodie', orc: true, steps: [
      listen('Chaque instrument a son étendue', 'La même mélodie, à trois hauteurs.', [{ label: 'Violoncelle, grave', c: 'n9', sound: () => solo('cello', 'mel', { beats: 8, up: -36 }) }, { label: 'Cor, médium', c: 'n4', sound: () => solo('cor', 'mel', { beats: 8, up: -12 }) }, { label: 'Flûte, aigu', c: 'n7', sound: () => solo('flute', 'mel', { beats: 8, up: 12 }) }],
        'La tessiture est la zone où un instrument joue à l’aise.'),
      facts('La note la plus grave', 'En dessous, l’instrument ne peut pas jouer. Le do3 est le do du milieu du piano.', [['Violoncelle', 'do1'], ['Clarinette', 'ré2'], ['Violon', 'sol2, sa corde à vide la plus grave'], ['Flûte', 'do3']]),
      quiz('Cette ligne est-elle jouable ?', [C('o', 'Oui', 'n7'), C('n', 'Non', 'n0')], from([{ ans: 'n', view: h('p', { class: 'big' }, 'Flûte, de sol2 à do3') }, { ans: 'o', view: h('p', { class: 'big' }, 'Violon, de sol2 à ré4') }, { ans: 'n', view: h('p', { class: 'big' }, 'Clarinette, de do1 à sol1') }]), (ans, q) => ['La flûte s’arrête au do3 : il faut monter d’une octave.', 'Elle part de la corde à vide la plus grave.', 'La clarinette s’arrête au ré2. Le violoncelle conviendrait.'][q]),
    ], retenir: 'Avant de confier une ligne, vérifiez ses notes extrêmes.' },
    { id: 'roles', titre: 'Les quatre rôles', exo: '#orchestre/melodie', orc: true, steps: [
      listen('Une musique, quatre rôles', 'L’Ode à la joie de Beethoven, couche par couche.', [['Mélodie', 'n4', 'violon', 'mel'], ['Contre-chant', 'n7', 'clar', 'con'], ['Harmonie', 'n2', 'cor', 'har'], ['Basse', 'n9', 'cello', 'bas']].map(([label, c, k, r]) => ({ label, c, art: picture(k), sound: () => solo(k, r, { beats: 16 }) })),
        'La mélodie passe devant. Les autres rôles la mettent en valeur.'),
      facts('Équilibrer', '', [['Mélodie', 'l’instrument le plus présent, au-dessus des autres'], ['Contre-chant', 'une ligne discrète, qui bouge quand la mélodie se pose'], ['Harmonie', 'des notes tenues, sans éclat'], ['Basse', 'un instrument grave, seul en bas'], ['Doublure', 'deux instruments sur la même ligne, pour une couleur nouvelle']]),
      quiz('Quel rôle manque ?', [C('mel', 'Mélodie', 'n4'), C('har', 'Harmonie', 'n2'), C('bas', 'Basse', 'n9')], (q) => { const ans = ['bas', 'mel', 'har'][q]; return { ans, sound: () => [['violon', 'mel'], ['cor', 'har'], ['cello', 'bas']].filter(([, r]) => r !== ans).flatMap(([k, r]) => solo(k, r, { beats: 8 })) }; }, { bas: 'Sans basse, l’ensemble flotte.', mel: 'Il ne restait que l’accompagnement.', har: 'Il y avait un vide entre la mélodie et la basse.' }),
    ], retenir: 'Mélodie devant, basse en bas, harmonie au milieu, contre-chant entre les phrases.' }]],
  ['Arrangement', [
    { id: 'forme', titre: 'La forme d’une chanson', exo: '#arrangement/chanson', orc: true, steps: [
      listen('Repérez les deux airs', 'Au clair de la lune tient en deux phrases de quatre mesures.', [{ label: 'A', c: 'n4', sound: () => excerpt({ air: 'A', on: ['mel', 'basse'] }, 16) }, { label: 'B', c: 'n9', sound: () => excerpt({ air: 'B', on: ['mel', 'basse'] }, 16) }],
        'La chanson enchaîne A, A, B, A : on présente, on répète, on s’éloigne, on revient.'),
      facts('Le vocabulaire', '', [['Intro', 'installe le tempo et la couleur'], ['Couplet', 'même air, paroles différentes'], ['Refrain', 'revient à l’identique, souvent plus intense'], ['Pont', 'le contraste, comme le B ici'], ['Fin', 'fait sentir l’arrivée']]),
      quiz('A ou B ?', [C('A', 'A', 'n4'), C('B', 'B', 'n9')], (q) => { const ans = 'BAB'[q]; return { ans, sound: () => excerpt({ air: ans, on: ['mel', 'piano', 'bat'], style: ['pop', 'bossa', 'ballade'][q] }) }; }, { A: 'L’air part du do et y revient.', B: 'L’air part du ré et descend jusqu’au sol.' }),
    ], retenir: 'A présente, B contraste, A revient.' },
    { id: 'couches', titre: 'Doser les couches', exo: '#arrangement/chanson', orc: true, steps: [
      listen('Le même air, de plus en plus plein', 'Écoutez l’espace que prend chaque couche.', [{ label: '1 piste', c: 'n7', sound: () => excerpt({}) }, { label: '3 pistes', c: 'n4', sound: () => excerpt({ on: ['mel', 'piano', 'basse'] }) }, { label: '6 pistes', c: 'n0', sound: () => excerpt({ on: ['mel', 'voix', 'nappe', 'piano', 'basse', 'bat'] }) }],
        'L’intensité vient du nombre de couches, pas seulement du volume.'),
      facts('Construire une courbe', '', [['Au début', 'gardez des pistes en réserve'], ['À chaque reprise', 'ajoutez ou retirez quelque chose'], ['Au B', 'changez de couleur'], ['Au dernier A', 'le moment le plus plein'], ['À la fin', 'allégez']]),
      quiz('Quelle piste a disparu ?', [C('basse', 'La basse', 'n9'), C('bat', 'La batterie', 'n0'), C('mel', 'La mélodie', 'n4')], (q) => { const ans = ['bat', 'mel', 'basse'][q]; return { ans, sound: () => excerpt({ on: ['mel', 'piano', 'basse', 'bat'].filter((k) => k !== ans) }) }; }, { basse: 'Le grave était vide.', bat: 'Plus rien ne marquait les temps.', mel: 'Il ne restait que l’accompagnement.' }),
    ], retenir: 'Arranger, c’est surtout choisir qui se tait.' },
    { id: 'reharmoniser', titre: 'Style et harmonie', exo: '#arrangement/change', orc: true, steps: [
      listen('La même mélodie, trois habits', '', [{ label: 'Pop', c: 'n4', sound: () => excerpt({ on: ['mel', 'piano', 'basse', 'bat'] }) }, { label: 'Bossa', c: 'n7', sound: () => excerpt({ on: ['mel', 'piano', 'basse', 'bat'], style: 'bossa' }) }, { label: 'Pop, accords enrichis', c: 'n11', sound: () => excerpt({ on: ['mel', 'piano', 'basse', 'bat'], harm: 'riche' }) }],
        'Le style vient du rythme de l’accompagnement. L’harmonie change la couleur sans toucher à la mélodie.'),
      facts('Réharmoniser', 'Un autre accord convient s’il contient la note de la mélodie.', [['Sur do', 'do majeur, ou la mineur'], ['Sur mi', 'do majeur, ou fa majeur 7'], ['Sur ré', 'sol majeur, ou ré mineur']]),
      quiz('Accords simples ou enrichis ?', [C('simple', 'Simples', 'n4'), C('riche', 'Enrichis', 'n11')], (q) => { const ans = ['riche', 'simple', 'riche'][q]; return { ans, sound: () => excerpt({ on: ['mel', 'piano', 'basse'], harm: ans, style: ['pop', 'pop', 'ballade'][q] }) }; }, { simple: 'Do restait en place, puis sol.', riche: 'La mineur et fa majeur 7 coloraient la mélodie.' }),
    ], retenir: 'Même mélodie, autres accords : une autre émotion.' }]],
  ['Enchaîner les accords', [
    { id: 'fonctions', titre: 'Repos, départ, tension', exo: '#accords/suite', orc: true, steps: [
      listen('Trois fonctions', 'En do majeur, chaque accord a un rôle dans la phrase.', [{ label: 'Repos : I', c: 'n4', sound: () => progression([0], { bpm: 80 }) }, { label: 'Départ : I puis IV', c: 'n7', sound: () => progression([0, 3]) }, { label: 'Tension : IV puis V', c: 'n0', sound: () => progression([3, 4]) }, { label: 'Retour : V puis I', c: 'n9', sound: () => progression([4, 0]) }],
        'Une phrase part du repos, s’éloigne, se tend, puis revient.'),
      facts('Qui joue quel rôle', 'Les accords d’une même famille peuvent souvent se remplacer.', [['Repos', 'I, vi et iii : do, la mineur, mi mineur'], ['Départ', 'IV et ii : fa, ré mineur'], ['Tension', 'V : sol'], ['Minuscule', 'accord mineur'], ['Majuscule', 'accord majeur']]),
      quiz('Comment finit la phrase ?', [C('I', 'Au repos', 'n4'), C('V', 'En tension', 'n0')], (q) => { const ans = 'VIV'[q]; return { ans, sound: () => progression([[0, 5, 1, 4], [0, 3, 4, 0], [0, 3, 0, 4]][q], { key: [0, 5, 2][q], bpm: 126 }) }; }, { I: 'Elle est revenue sur I.', V: 'Elle s’est arrêtée sur V : on attend la suite.' }),
    ], retenir: 'Partir, tendre, revenir.' },
    { id: 'voisins', titre: 'Pourquoi deux accords vont ensemble', exo: '#accords/suite', orc: true, steps: [
      chordShapes('Les notes communes', 'Plus deux accords partagent de notes, plus le passage est doux.', [
        { label: 'Do', midis: [60, 64, 67], facts: [['Notes', 'do, mi, sol']] }, { label: 'La m', midis: [60, 64, 69], facts: [['En commun avec do', 'do et mi'], ['Effet', 'très doux']] }, { label: 'Fa', midis: [60, 65, 69], facts: [['En commun avec do', 'do'], ['Effet', 'souple, on s’éloigne']] }, { label: 'Ré m', midis: [62, 65, 69], facts: [['En commun avec do', 'aucune'], ['Effet', 'net, toutes les voix bougent']] }]),
      listen('La basse qui monte d’une quarte', 'C’est l’autre lien fort : ré, sol, do.', [{ label: 'Ré m, sol, do', c: 'n2', sound: () => progression([1, 4, 0]) }, { label: 'Sol, puis la m', c: 'n9', sound: () => progression([0, 4, 5]) }],
        'Dans le second exemple, on attend do et on entend la mineur : c’est une surprise, douce car do et la mineur se ressemblent.'),
      quiz('Combien de notes en commun ?', [C('2', '2 notes', 'n7'), C('1', '1 note', 'n4'), C('0', 'Aucune', 'n0')], from([{ ans: '2', view: h('p', { class: 'big' }, 'Fa (fa, la, do) et ré m (ré, fa, la)') }, { ans: '0', view: h('p', { class: 'big' }, 'Fa (fa, la, do) et sol (sol, si, ré)') }, { ans: '1', view: h('p', { class: 'big' }, 'Sol (sol, si, ré) et do (do, mi, sol)') }]), { 2: 'fa et la : passage doux.', 0: 'Toutes les voix bougent.', 1: 'Le sol fait le lien.' }),
    ], retenir: 'Notes communes ou basse en quarte : deux bonnes raisons.' },
    { id: 'emotions', titre: 'Suites et émotions', exo: '#accords/reconnaitre', orc: true, steps: [
      listen('Quatre suites, quatre climats', '', [['lumineux', 'n4'], ['nostalgique', 'n9'], ['tendre', 'n11'], ['suspense', 'n0']].map(([id, c]) => ({ label: MOODS[id][0], c, sound: () => progression(MOODS[id][1]) })),
        '« Lumineux » et « Nostalgique » ont les mêmes accords, dans un autre ordre.'),
      facts('Ce qui joue sur l’émotion', 'Ce sont des habitudes d’écoute, pas des règles. Le tempo, le registre et la mélodie comptent autant.', [['Premier accord', 'majeur ou mineur, il donne le climat'], ['Dernier accord', 'I repose, V laisse en attente'], ['Accord emprunté', 'une couleur inattendue'], ['Tempo', 'la même suite, lente, paraît plus grave']]),
      quiz('Lumineux ou nostalgique ?', [C('l', 'Lumineux', 'n4'), C('n', 'Nostalgique', 'n9')], (q) => { const ans = 'nln'[q]; return { ans, sound: () => progression(MOODS[ans === 'l' ? 'lumineux' : 'nostalgique'][1], { key: [0, 5, 2][q] }) }; }, { l: 'Elle commence sur I, majeur.', n: 'Elle commence sur vi, mineur.' }),
    ], retenir: 'Écoutez où la suite commence et où elle finit.' }]],
  ['Composer', [
    { id: 'motif', titre: 'Du motif au thème', exo: '#composer/nouveau', orc: true, steps: [
      listen('Un motif, trois façons de continuer', 'Un motif est une petite cellule qu’on reconnaît, surtout par son rythme.', [{ label: 'Le motif', c: 'n4', sound: () => themeSound([MOTIF.idee]) }, { label: 'Répété', c: 'n7', sound: () => themeSound([MOTIF.idee, MOTIF.idee]) }, { label: 'Plus haut', c: 'n9', sound: () => themeSound([MOTIF.idee, MOTIF.haut]) }, { label: 'En miroir', c: 'n0', sound: () => themeSound([MOTIF.idee, MOTIF.miroir]) }],
        'Le rythme reste le même : c’est lui qui rend le motif reconnaissable.'),
      facts('Construire huit mesures', 'Un plan simple qui fonctionne presque toujours :', [['Mesures 1 et 2', 'le motif'], ['Mesures 3 et 4', 'le motif, varié ou déplacé'], ['Mesures 5 et 6', 'on s’éloigne, on change de registre'], ['Mesures 7 et 8', 'retour du motif et conclusion']]),
      quiz('Que devient le motif ?', [C('idee', 'Répété', 'n7'), C('haut', 'Plus haut', 'n9'), C('miroir', 'En miroir', 'n0')], (q) => { const ans = ['haut', 'idee', 'miroir'][q]; return { ans, sound: () => themeSound([MOTIF.idee, MOTIF[ans]]) }; }, { idee: 'Deux fois la même chose.', haut: 'Le même dessin, transposé vers l’aigu.', miroir: 'Les mouvements sont inversés.' }),
    ], retenir: 'Peu d’idées, bien réutilisées.' },
    { id: 'notes-accord', titre: 'Notes de l’accord, notes de passage', exo: '#composer/nouveau', orc: true, steps: [
      listen('Sur un accord de do', 'Les notes de l’accord sont stables. Les autres créent un frottement, qui se résout sur une voisine.', [{ label: 'Notes de l’accord', c: 'n7', sound: () => themeSound([bar(0, '4:2 4:4 8:7')]) }, { label: 'Avec des notes de passage', c: 'n4', sound: () => themeSound([bar(0, '2:2 2:3 4:4 2:5 2:6 4:7')]) }, { label: 'Frottement tenu', c: 'n0', sound: () => themeSound([bar(0, '16:3')]) }, { label: 'Frottement résolu', c: 'n9', sound: () => themeSound([bar(0, '8:3 8:2')]) }],
        'Le frottement n’est pas une faute : c’est ce qui donne envie d’entendre la suite.'),
      facts('Où placer quoi', '', [['Premier temps', 'plutôt une note de l’accord'], ['Entre deux temps', 'une note de passage, par degré voisin'], ['Note longue', 'une note de l’accord, sauf effet voulu'], ['Dernière note', 'la tonique pour conclure']]),
      quiz('La note longue est-elle dans l’accord ?', [C('o', 'Oui, stable', 'n7'), C('n', 'Non, elle frotte', 'n0')], (q) => { const ans = 'non'[q]; return { ans, sound: () => themeSound([bar(0, ['16:3', '16:4', '16:6'][q])]) }; }, { o: 'La note appartient à l’accord de do.', n: 'Elle est à côté d’une note de l’accord : elle demande à bouger.' }),
    ], retenir: 'Appui sur l’accord, mouvement entre les appuis.' },
    { id: 'rythme-melodie', titre: 'Le rythme d’une mélodie', exo: '#composer/nouveau', orc: true, steps: [
      listen('Les mêmes notes, trois rythmes', 'Mi, fa, sol, mi : seul le rythme change.', [{ label: 'Quatre noires', c: 'n4', sound: () => themeSound([bar(0, '4:2 4:3 4:4 4:2')]) }, { label: 'Pointé', c: 'n7', sound: () => themeSound([bar(0, '6:2 2:3 6:4 2:2')]) }, { label: 'Avec un silence', c: 'n9', sound: () => themeSound([bar(0, '4:r 2:2 2:3 4:4 4:2')]) }],
        'Le rythme pointé avance, le silence fait respirer.'),
      facts('Combien durent les notes ?', 'Le point ajoute la moitié de la durée.', [['Blanche pointée', '3 temps'], ['Noire pointée', '1 temps et demi'], ['Croche', 'un demi-temps'], ['Double croche', 'un quart de temps']]),
      quiz('Régulier ou pointé ?', [C('r', 'Régulier', 'n4'), C('p', 'Pointé', 'n7')], (q) => { const ans = 'prp'[q]; return { ans, sound: () => themeSound([bar([0, 4, 5][q], [['6:4 2:3 8:2'], ['4:1 4:3 8:4'], ['6:5 2:4 6:5 2:7']][q][0])]) }; }, { r: 'Les notes avançaient d’un pas égal.', p: 'Une longue, puis une brève : le rythme boite et avance.' }),
    ], retenir: 'Changez le rythme avant de changer les notes.' }]],
  ['Accords enrichis', [
    { id: 'diminue-augmente', titre: 'Diminué et augmenté', exo: '#enrichis/oreille3', orc: true, steps: [
      chordShapes('La quinte bouge', 'Partez de do majeur. Déplacer une seule note change tout.', [
        { label: 'Do', midis: [60, 64, 67], facts: [['Quinte', 'sol, juste']] }, { label: 'Do+', midis: [60, 64, 68], facts: [['Quinte', 'sol♯, augmentée'], ['Effet', 'suspendu, étrange']] }, { label: 'Do m', midis: [60, 63, 67], facts: [['Tierce', 'mi♭, mineure'], ['Quinte', 'sol, juste']] }, { label: 'Do°', midis: [60, 63, 66], facts: [['Tierce', 'mi♭, mineure'], ['Quinte', 'sol♭, diminuée'], ['Effet', 'inquiet, tendu']] }]),
      listen('À quoi ils servent', 'Ce sont des accords de passage : ils poussent vers le suivant.', [{ label: 'Do, do+, fa', c: 'n7', sound: () => phraseSound('aug') }, { label: 'Do♯° vers ré', c: 'n0', sound: () => phraseSound('dim', 1) }], 'La quinte augmentée monte. Le diminué se résout un demi-ton plus haut.'),
      quiz('Diminué ou augmenté ?', [C('dim', 'Diminué', 'n0'), C('aug', 'Augmenté', 'n7')], (q) => { const ans = ['aug', 'dim', 'aug'][q]; return { ans, sound: () => chordSound(ans, [0, 2, 5][q], { first: true }) }; }, { dim: 'Deux tierces mineures : tout est resserré.', aug: 'Deux tierces majeures : tout est élargi.' }),
    ], retenir: 'Diminué : quinte serrée. Augmenté : quinte élargie.' },
    { id: 'septiemes', titre: 'Les accords de septième', exo: '#enrichis/oreille7', orc: true, steps: [
      listen('Une quatrième note', 'On ajoute une tierce au-dessus de la quinte. Selon sa taille, la couleur change.', [['7', 'n0'], ['maj7', 'n4'], ['m7', 'n9'], ['dim7', 'n11']].map(([k, c]) => ({ label: cap(KINDS[k][1]), c, sound: () => chordSound(k) })),
        'Tendue, rêveuse, feutrée ou inquiétante : la septième donne le caractère.'),
      facts('Lire un symbole', 'Le même chiffre 7, trois septièmes différentes.', [['Do 7', 'do mi sol si♭ : 7e mineure'], ['Do maj7', 'do mi sol si : 7e majeure'], ['Do m7', 'do mi♭ sol si♭ : tierce et 7e mineures'], ['Do°7', 'do mi♭ sol♭ si♭♭ : tout est diminué']]),
      quiz('Septième ou septième majeure ?', [C('7', 'Septième', 'n0'), C('maj7', 'Septième majeure', 'n4')], (q) => { const ans = ['maj7', '7', 'maj7'][q]; return { ans, sound: () => chordSound(ans, [0, 5, 2][q], { first: true }) }; }, { 7: 'Tendue, elle appelle une suite.', maj7: 'Rêveuse, elle peut rester en place.' }),
    ], retenir: '7 appelle la suite, maj7 peut rester.' },
    { id: 'neuviemes', titre: '9e, 11e, 13e', exo: '#enrichis/suite', orc: true, steps: [
      listen('On continue d’empiler', 'Après la septième viennent la neuvième, la onzième, puis la treizième.', [['7', 'n0'], ['9', 'n2'], ['11', 'n7'], ['13', 'n9']].map(([k, c]) => ({ label: cap(KINDS[k][1]), c, sound: () => chordSound(k) })),
        'La tension de base ne change pas. C’est la couleur qui s’enrichit.'),
      facts('D’où viennent ces chiffres', 'On compte les notes depuis la fondamentale, au-delà de l’octave.', [['9', 'la seconde, une octave plus haut : ré sur do'], ['11', 'la quarte : fa sur do'], ['13', 'la sixte : la sur do'], ['À retirer', 'la tierce sous une 11e, la 11e sous une 13e']]),
      quiz('Simple ou enrichi ?', [C('maj', 'Simple, 3 notes', 'n4'), C('maj9', 'Neuvième, 5 notes', 'n2')], (q) => { const ans = ['maj9', 'maj', 'maj9'][q]; return { ans, sound: () => chordSound(ans, [0, 5, 2][q], { first: true }) }; }, { maj: 'Trois notes, un son net.', maj9: 'Cinq notes, un son large et aérien.' }),
    ], retenir: 'Même rôle, plus de couleur.' }]],
  ['Mesures, tonalités, improvisation', [
    { id: 'trois-temps', titre: 'La mesure à trois temps', exo: '#rythme/valse', steps: [
      facts('3/4 : trois noires par mesure', 'Le premier temps est appuyé, les deux autres sont légers. C’est la mesure de la valse et de nombreuses berceuses.', [['3', 'trois temps par mesure'], ['4', 'le temps est une noire'], ['Blanche pointée', 'elle remplit la mesure']], { label: 'Écouter deux mesures', sound: () => bars(['q q q', 'h q'], { bpm: 100, beats: 3 }) }),
      tapAlong('Tenez trois temps', 'Appuyez le premier, allégez les suivants.', 'q ee q', 96),
      quiz('Trois ou quatre temps ?', [C('3', '3/4', 'n9'), C('4', '4/4', 'n4')], (q) => { const ans = '433'[q]; return { ans, sound: () => bars(ans === '3' ? [null, null, null, null] : [null, null, null], { bpm: 120, beats: Number(ans) }) }; }, { 3: 'Le temps fort revient tous les trois temps.', 4: 'Le temps fort revient tous les quatre temps.' }),
    ], retenir: '3/4 : un temps fort, deux temps légers. La blanche pointée dure trois temps.' },
    { id: 'triolets', titre: 'Les triolets', exo: '#rythme/triolets', steps: [
      listen('Deux ou trois par temps', '', [{ label: 'Croches', score: 'ee ee ee q', sound: () => bars(['ee ee ee q'], { bpm: 66 }) }, { label: 'Triolets', score: 'ttt ttt ttt q', sound: () => bars(['ttt ttt ttt q'], { bpm: 66 }) }], 'Même pulsation. Le chiffre 3 indique trois notes égales à la place de deux.'),
      tapAlong('Un temps, puis trois', 'Dites « tri-o-let » sur chaque groupe, sans presser.', 'q ttt q ttt', 63),
      quiz('Croches ou triolets ?', [C('e', 'Croches'), C('t', 'Triolets')], (q) => { const ans = 'tet'[q]; return { ans, sound: () => bars([['q ttt ttt q', 'ee q ee q', 'ttt q ttt q'][q]], { bpm: 69 }) }; }, { e: 'Deux frappes égales par temps.', t: 'Trois frappes égales par temps.' }),
    ], retenir: 'Triolet : trois notes égales dans la durée de deux.' },
    { id: 'six-huit', titre: 'La mesure à 6/8', exo: '#rythme/sixhuit', steps: [
      facts('Deux temps qui se divisent en trois', '6/8 compte six croches, groupées par trois : on ressent deux grands balancements.', [['Le temps', 'une noire pointée'], ['Sa division', 'trois croches'], ['3/4 ou 6/8 ?', 'six croches dans les deux cas, mais 3 × 2 ou 2 × 3']], { label: 'Écouter', sound: () => bars(['eee eee', 'eee Q'], { bpm: 58, beats: 2 }) }),
      tapAlong('Balancez en deux', 'Une noire et une croche, comme une berceuse.', 'qe qe', 54),
      quiz('Comment les croches sont-elles groupées ?', [C('3', 'Par trois, 6/8'), C('2', 'Par deux, 3/4')], (q) => { const ans = '323'[q]; return { ans, sound: () => (ans === '3' ? bars(['eee eee', 'eee eee'], { bpm: 60, beats: 2 }) : bars(['ee ee ee', 'ee ee ee'], { bpm: 90, beats: 3 })) }; }, { 3: 'Deux appuis par mesure.', 2: 'Trois appuis par mesure.' }),
    ], retenir: '6/8 : deux temps, chacun fait de trois croches.' },
    { id: 'cle-de-fa', titre: 'Lire la clé de fa', exo: '#lecture/fa', steps: [
      show('La clé des graves', 'Les deux points entourent la ligne du fa. Main gauche du piano, basse, violoncelle, voix d’homme grave.', () => staff([{ d: -4 }], { width: 220, clef: 'fa' })),
      facts('Trois repères', '', [['Entre les deux points', 'le fa sous le do central'], ['Au-dessus, première ligne ajoutée', 'le do central, le même qu’en clé de sol'], ['Ligne du bas', 'le sol grave']], { label: 'Écouter fa, do, sol', sound: () => melody([53, 60, 43], 0.7) }),
      quiz('Quelle est cette note ?', [C('fa', 'fa'), C('do', 'do'), C('sol', 'sol'), C('la', 'la')], (q) => ({ ans: ['do', 'sol', 'la'][q], view: staff([[{ d: 0 }, { d: -10 }, { d: -2 }][q]], { width: 220, clef: 'fa' }) }), { do: 'Une ligne ajoutée au-dessus : le do central.', sol: 'La ligne du bas.', la: 'La ligne du haut.', fa: 'La ligne entre les deux points.' }),
    ], retenir: 'Les deux points de la clé montrent le fa. Le do central est juste au-dessus de la portée.' },
    { id: 'armures', titre: 'Les armures', exo: '#lecture/armures', steps: [
      facts('Les altérations écrites une fois pour toutes', 'Placés après la clé, les dièses ou les bémols valent pour toute la portée. Ils arrivent toujours dans le même ordre.', [['Dièses', 'fa do sol ré la mi si'], ['Bémols', 'si mi la ré sol do fa']]),
      show('Avec des dièses', 'La tonique est un demi-ton au-dessus du dernier dièse. Ici fa et do dièse : le dernier est do, la tonalité est ré majeur.', () => staff([], { width: 220, key: 2 })),
      show('Avec des bémols', 'L’avant-dernier bémol donne le nom. Ici si et mi bémol : si bémol majeur. Un seul bémol : fa majeur.', () => staff([], { width: 220, key: -2 })),
      quiz('Quelle tonalité majeure ?', [C('sol', 'sol'), C('fa', 'fa'), C('la', 'la'), C('mib', 'mi♭')], (q) => ({ ans: ['sol', 'mib', 'la'][q], view: staff([], { width: 220, key: [1, -3, 3][q] }) }), { sol: 'Fa dièse, puis un demi-ton : sol.', mib: 'Si, mi, la bémol : l’avant-dernier est mi.', la: 'Le dernier dièse est sol : on monte à la.' }),
    ], retenir: 'Dièses : un demi-ton au-dessus du dernier. Bémols : l’avant-dernier.' },
    { id: 'gammes-mineures', titre: 'Les gammes mineures', exo: '#oreille/gammes2', steps: [
      listen('Trois couleurs à partir de la', '', [{ label: 'Mineure naturelle', c: 'n9', sound: () => melody([57, 59, 60, 62, 64, 65, 67, 69], 0.32) }, { label: 'Mineure harmonique', c: 'n11', sound: () => melody([57, 59, 60, 62, 64, 65, 68, 69], 0.32) }, { label: 'La majeur', c: 'n4', sound: () => melody([57, 59, 61, 62, 64, 66, 68, 69], 0.32) }], 'L’harmonique monte le septième degré : il attire vers la tonique.'),
      findKeys(57, 69, [{ title: 'La mineur naturel n’a que des touches blanches. Jouez son troisième degré', marks: [57, 59], target: 60, ok: 'Oui, do : la tierce mineure.' }, { title: 'Jouez le septième degré de la mineure harmonique', text: 'Un demi-ton sous le la du haut.', marks: [57, 59, 60, 62, 64, 65], target: 68, ok: 'Oui, sol dièse, la note sensible.', then: () => melody([57, 59, 60, 62, 64, 65, 68, 69], 0.26) }]),
      quiz('Naturelle ou harmonique ?', [C('n', 'Naturelle', 'n9'), C('h', 'Harmonique', 'n11')], (q) => { const ans = 'hnh'[q], r = [57, 60, 55][q]; return { ans, sound: () => melody([0, 2, 3, 5, 7, 8, ans === 'h' ? 11 : 10, 12].map((s) => r + s), 0.34) }; }, { n: 'Un ton entier avant la dernière note.', h: 'Un grand écart, puis un demi-ton qui attire vers la fin.' }),
    ], retenir: 'Relative mineure : les mêmes notes, à partir du sixième degré. L’harmonique monte la septième.' },
    { id: 'cinq-notes', titre: 'La gamme pentatonique', exo: '#improviser/libre', steps: [
      facts('Cinq notes sans demi-ton', 'On retire de la gamme les notes qui frottent. Ce qui reste convient à presque tous les accords de la tonalité.', [['La mineur', 'la do ré mi sol'], ['Do majeur', 'do ré mi sol la, les mêmes notes']], { label: 'Écouter', sound: () => melody([57, 60, 62, 64, 67, 69], 0.32) }),
      findKeys(57, 69, [{ title: 'La, do… jouez la troisième note', marks: [57, 60], target: 62, ok: 'Oui, ré.' }, { title: 'La quatrième', marks: [57, 60, 62], target: 64, ok: 'Oui, mi.' }, { title: 'La cinquième', text: 'Le fa est retiré.', marks: [57, 60, 62, 64], target: 67, ok: 'Oui, sol.', then: () => melody([57, 60, 62, 64, 67, 69, 67, 64, 62, 60, 57], 0.22) }]),
      quiz('Pentatonique ou gamme mineure entière ?', [C('p', 'Pentatonique'), C('m', 'Mineure')], (q) => { const ans = 'pmp'[q], r = [57, 59, 62][q]; return { ans, sound: () => melody((ans === 'p' ? [0, 3, 5, 7, 10, 12] : [0, 2, 3, 5, 7, 8, 10, 12]).map((s) => r + s), 0.32) }; }, { p: 'Des pas plus grands, aucun demi-ton.', m: 'On entend passer les demi-tons.' }),
    ], retenir: 'La do ré mi sol : cinq notes pour improviser sans fausse note.' },
    { id: 'phrases', titre: 'Construire une phrase improvisée', exo: '#improviser/question', steps: [
      listen('Bavarder ou parler', 'Les mêmes notes, avec ou sans silences.', [{ label: 'Sans respirer', c: 'n0', sound: () => melody([57, 60, 62, 64, 67, 64, 62, 60, 62, 64, 67, 69, 67, 64, 62, 60], 0.2) }, { label: 'En phrases', c: 'n7', sound: () => [[57, 0], [60, 0.3], [62, 0.6], [64, 0.9], [67, 2.4], [64, 2.7], [62, 3], [57, 3.3]].map(([m, d]) => N(m, d, 0.6)) }], 'Le silence donne sa forme à la phrase.'),
      facts('Trois gestes', '', [['Répéter', 'reprendre une idée courte, en changer la fin'], ['Respirer', 'laisser au moins deux temps entre deux phrases'], ['Se poser', 'finir sur la tonique, ici la']], { label: 'Une question, une réponse', sound: () => [[57, 0], [60, 0.4], [62, 0.8], [64, 1.2], [57, 2.8], [60, 3.2], [62, 3.6], [57, 4]].map(([m, d]) => N(m, d, 0.7)) }),
      quiz('Question ou réponse ?', [C('q', 'Question, en suspens'), C('r', 'Réponse, posée')], (q) => { const ans = 'rqr'[q]; return { ans, sound: () => melody([[64, 67, 64, 62, 60, 57], [57, 60, 62, 60, 64], [69, 67, 64, 60, 57]][q], 0.42) }; }, { q: 'Elle ne finit pas sur la tonique.', r: 'Elle finit sur la, la tonique.' }),
    ], retenir: 'Une idée courte, un silence, puis sa réponse posée sur la tonique.' }]],
  ['Guitare et basse', [
    { id: 'manche', titre: 'Le manche et l’accordage', exo: '#guitare/libre', str: true, steps: [
      facts('Six cordes, du grave à l’aigu', 'La corde la plus grosse, en haut quand on joue, est la plus grave. Ici, elle est à gauche.', [['Guitare', 'mi la ré sol si mi'], ['Basse', 'mi la ré sol, une octave plus bas'], ['Une case', 'un demi-ton']], { label: 'Écouter les cordes à vide', sound: () => [40, 45, 50, 55, 59, 64].map((m, i) => pince(m, i * 0.5)) }),
      listen('La même note à deux endroits', '', [{ label: 'Corde de la, à vide', c: 'n9', sound: () => [pince(45)] }, { label: 'Corde de mi, case 5', c: 'n9', sound: () => [pince(40), pince(45, 0.7)] }], 'La case 5 donne la corde suivante : c’est ainsi qu’on s’accorde à l’oreille. Une exception : entre sol et si, la case 4.'),
      quiz('Combien de demi-tons plus haut ?', [C('0', 'Même note'), C('1', 'Une case'), C('2', 'Deux cases')], (q) => { const ans = '201'[q]; return { ans, sound: () => [pince([45, 50, 55][q]), pince([45, 50, 55][q] + Number(ans), 0.8)] }; }, { 0: 'Les deux notes se confondent.', 1: 'Un demi-ton, très serré.', 2: 'Un ton.' }),
    ], retenir: 'Mi la ré sol si mi. Une case, un demi-ton.' },
    { id: 'premiers-accords', titre: 'Les accords ouverts', exo: '#guitare/accords', str: true, steps: [
      facts('Lire une grille', 'Les cordes sont les colonnes, la grave à gauche. Les chiffres sont les doigts : 1 pour l’index, 4 pour l’auriculaire.', [['○', 'corde à vide, qui sonne'], ['×', 'corde muette'], ['Pouce', 'derrière le manche, doigts arrondis près de la barrette']], { label: 'Écouter mi mineur', sound: () => [strumChord('Em')] }),
      listen('Une case change tout', '', [{ label: 'Mi mineur', c: 'n9', sound: () => [strumChord('Em')] }, { label: 'Mi majeur', c: 'n4', sound: () => [strumChord('E')] }], 'L’index sur la corde de sol, première case : la tierce monte d’un demi-ton.'),
      quiz('Majeur ou mineur ?', [C('M', 'Majeur', 'n4'), C('m', 'Mineur', 'n9')], (q) => { const ans = 'mMm'[q]; return { ans, sound: () => [strumChord(['Am', 'D', 'Dm'][q])] }; }, { M: 'Tierce majeure.', m: 'Tierce mineure.' }),
    ], retenir: '○ sonne, × se tait. Les chiffres sont les doigts.' },
    { id: 'changer-accord', titre: 'Changer d’accord à temps', exo: '#guitare/suite1', str: true, steps: [
      facts('Préparer avant le temps', 'La main gauche quitte l’accord un peu avant la fin de la mesure, pour que la droite tombe sur le premier temps.', [['Doigt pivot', 'un doigt commun aux deux accords ne bouge pas'], ['Doigt guide', 'un doigt glisse sur la même corde'], ['Lentement', 'un tempo où aucun changement ne fait de trou']], { label: 'Écouter sol, ré, mi mineur, do', sound: () => ['G', 'D', 'Em', 'C'].map((c, i) => strumChord(c, i * 1.4)) }),
      tapAlong('La main droite d’abord', 'Frappez la ronde et les noires, sans vous arrêter.', 'q q q q', 72),
      quiz('À l’heure, ou en retard ?', [C('o', 'À l’heure'), C('r', 'En retard')], (q) => { const ans = 'ror'[q], b = 60 / 84, late = ans === 'r' ? 0.3 : 0; return { ans, sound: () => [...bars([null, null], { bpm: 84 }), strumChord('G'), strumChord('C', 4 * b + late)] }; }, { o: 'L’accord tombe avec le temps fort.', r: 'L’accord arrive après le temps fort.' }),
    ], retenir: 'On lâche l’accord avant la barre, on joue sur le temps.' },
    { id: 'basse-batterie', titre: 'La basse et la grosse caisse', exo: '#basse/suite1', str: true, steps: [
      listen('Un seul instrument à deux', '', [{ label: 'Grosse caisse', c: 'n0', sound: () => bars(['h h', 'h h'], { bpm: 88, sound: 'kick', click: false }) }, { label: 'Avec la basse', c: 'n9', sound: () => [...bars(['h h', 'h h'], { bpm: 88, sound: 'kick', click: false }), ...[31, 31, 38, 38].map((m, i) => grave(m, (i * 120) / 88))] }], 'La basse donne une hauteur à la grosse caisse.'),
      facts('Que jouer ?', '', [['La fondamentale', 'la note qui nomme l’accord, sur le premier temps'], ['La quinte', 'deux cases plus haut, sur la corde suivante'], ['Basse marchante', 'une note par temps qui conduit à l’accord suivant']], { label: 'Écouter une basse marchante', sound: () => [33, 37, 40, 42, 38, 42, 45, 47, 33].map((m, i) => grave(m, i * 0.6)) }),
      quiz('La basse est-elle sur la grosse caisse ?', [C('o', 'Oui'), C('n', 'Non')], (q) => { const ans = 'ono'[q], b = 60 / 84; return { ans, sound: () => [...bars(['h h', 'h h'], { bpm: 84, sound: 'kick', click: false }), ...[0, 2, 4, 6].map((x) => grave([33, 31, 36][q], (x + (ans === 'n' ? 0.5 : 0)) * b))] }; }, { o: 'Les deux attaques n’en font qu’une.', n: 'La basse tombe entre les coups.' }),
    ], retenir: 'Fondamentale sur le premier temps, avec la grosse caisse.' }]],
];

const program = () => (kid() ? KID : ADULT);
const all = () => program().flatMap(([, ls]) => ls);
export function lessonProgress() {
  const ls = all();
  const done = ls.filter((l) => starsFor(`lecons/${l.id}`)).length;
  return { done, total: ls.length, next: ls.find((l) => !starsFor(`lecons/${l.id}`) && !state.niveau?.includes(l.id)) };
}

export function lessonsScreen(root, arg) {
  loadPiano();
  const lesson = all().find((l) => l.id === arg);
  if (lesson?.orc) loadOrchestra();
  if (lesson?.str) loadStrings();
  if (lesson) open(root, lesson); else list(root);
  return () => { silence(); stopBand(); };
}

function list(root) {
  const { next, done } = lessonProgress();
  root.append(header('Leçons', null), h('div', { class: 'game' },
    h('p', { class: 'lead' }, kid() ? 'Une petite leçon, puis on joue !' : 'Deux minutes de théorie, puis un exercice.'),
    !kid() && !state.niveau && done < 6 && h('a', { class: 'btn quiet', href: '#niveau', style: 'text-decoration:none' }, 'Passer le test de niveau'),
    h('div', { class: 'levels' }, program().flatMap(([m, ls]) => [h('div', { class: 'mod' }, m), ...ls.map((l) => {
      const n = starsFor(`lecons/${l.id}`);
      return h('a', { class: 'level', href: `#lecons/${l.id}`, style: 'text-decoration:none' }, h('strong', {}, l.titre), h('span', {}, n ? 'Terminée' : state.niveau?.includes(l.id) ? 'Déjà acquise' : 'Leçon et exercice'), l === next ? h('em', {}, 'À suivre') : stars(n));
    })]))), tabs('lecons'));
}

// Une révision : les questions de la leçon, sans les explications. fini(étoiles) renvoie la phrase de fin.
export function reviewLesson(root, lesson, fini) {
  loadPiano();
  if (lesson.orc) loadOrchestra();
  if (lesson.str) loadStrings();
  const steps = lesson.steps.filter((s) => s.quiz);
  open(root, { ...lesson, steps: steps.length ? steps : lesson.steps }, fini);
  return () => { silence(); stopBand(); };
}
export const quizOf = (id) => all().find((l) => l.id === id).steps.find((s) => s.quiz);

function open(root, lesson, review = null) {
  let i = 0;
  const count = lesson.steps.length + 1;
  const dots = h('div', { class: 'dots' }, Array.from({ length: count }, () => h('i')));
  const body = h('div', { class: 'game lesson' }, dots);
  root.append(header(lesson.titre, review ? '#seance' : '#lecons'), body);
  let score = null;
  const show = () => {
    silence();
    window.scrollTo(0, 0);
    dots.setAttribute('aria-label', `Étape ${i + 1} sur ${count}`);
    [...dots.children].forEach((d, k) => { d.className = k < i ? 'past' : k === i ? 'cur' : ''; });
    const box = h('div', { class: 'step' });
    body.replaceChildren(dots, box);
    if (i === count - 1) { last(box); return; }
    const go = () => { if (box.isConnected && !body.querySelector('.go')) body.append(button('Continuer', () => { i++; show(); }, { kind: 'main go' })); };
    lesson.steps[i]({ box, go, result: (good, total) => { score = good === total ? 3 : good >= total - 1 ? 2 : 1; } });
  };
  const last = (box) => {
    if (review) {
      const end = review(score || 1);
      fill(box, h('h2', {}, lesson.titre), h('p', { class: 'big' }, lesson.retenir), h('p', { class: 'lead' }, end));
      speak(`${lesson.retenir} ${end}`);
      body.append(h('a', { class: 'btn main go', href: '#seance', style: 'text-decoration:none' }, 'Suite de la séance'), h('a', { class: 'btn quiet', href: `#lecons/${lesson.id}`, style: 'text-decoration:none' }, 'Relire la leçon'));
      return;
    }
    const before = members();
    recordStars(`lecons/${lesson.id}`, score || 1);
    if (members() === before) { recap(box); return; }
    const end = arrival(box);
    const next = button('Continuer', () => { end(); next.remove(); recap(box); }, { kind: 'main go' });
    body.append(next);
  };
  const recap = (box) => {
    fill(box, h('h2', {}, kid() ? 'À toi de jouer !' : 'À retenir'), h('p', { class: 'big' }, lesson.retenir));
    speak(lesson.retenir);
    body.append(h('a', { class: 'btn main go', href: lesson.exo, style: 'text-decoration:none' }, 'Pratiquer maintenant'), h('a', { class: 'btn quiet', href: '#lecons', style: 'text-decoration:none' }, 'Toutes les leçons'));
  };
  show();
}

export const LESSONS = { enfant: KID, adulte: ADULT };
onReminder((id) => all().some((l) => l.id === id)); // un rappel ne mène qu'à une leçon du mode en cours
