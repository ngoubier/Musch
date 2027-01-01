// Accords enrichis : diminués, augmentés, suspendus, 7e, 9e, 11e et 13e. Pour l'enfant, une tour de notes.
import { nameClass } from './notes.js';
import { h, fill, header, button, icon, stars, speak, reminder, choiceGrid } from './ui.js';
import { state, save, kid, starsFor, recordStars } from './store.js';
import { playInstrument, playNote } from './audio.js';
import { player } from './parts.js';
import { redraw } from './chords.js';

/* ---------- Notes d'un accord : [degré, demi-tons depuis la fondamentale, rôle] ---------- */
const T = {
  1: [1, 0, 'Fondamentale'], m3: [3, 3, 'Tierce mineure'], M3: [3, 4, 'Tierce majeure'], 4: [4, 5, 'Quarte'], d5: [5, 6, 'Quinte diminuée'], 5: [5, 7, 'Quinte juste'], a5: [5, 8, 'Quinte augmentée'],
  d7: [7, 9, '7e diminuée'], m7: [7, 10, '7e mineure'], M7: [7, 11, '7e majeure'], 9: [9, 14, 'Neuvième'], 11: [11, 17, 'Onzième'], s11: [11, 18, 'Onzième augmentée'], 13: [13, 21, 'Treizième'],
};
// Signe, nom, notes, caractère, explication, phrase : [demi-tons depuis la fondamentale, accord].
export const KINDS = {
  maj: ['', 'majeur', '1 M3 5', 'Stable', 'Le point de départ : tierce majeure et quinte juste.', [[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']]],
  m: ['m', 'mineur', '1 m3 5', 'Sombre', 'Seule la tierce baisse d’un demi-ton, et tout s’assombrit.', [[0, 'm'], [5, 'm'], [7, '7'], [0, 'm']]],
  dim: ['°', 'diminué', '1 m3 d5', 'Inquiet', 'La quinte se resserre. Très tendu, il pousse vers l’accord situé un demi-ton plus haut.', [[1, 'maj'], [0, 'dim'], [1, 'maj']]],
  aug: ['+', 'augmenté', '1 M3 a5', 'Suspendu', 'La quinte s’élargit et monte encore : elle glisse vers la note suivante, dans l’accord d’après.', [[0, 'maj'], [0, 'aug'], [5, 'maj'], [0, 'maj']]],
  sus4: ['sus4', 'suspendu', '1 4 5', 'En attente', 'La quarte prend la place de la tierce, puis y redescend. Ni majeur ni mineur.', [[0, 'sus4'], [0, 'maj']]],
  7: ['7', 'septième', '1 M3 5 m7', 'Tendu, blues', 'La 7e de dominante. Elle demande à se résoudre une quarte plus haut. Dans le blues, elle reste telle quelle.', [[5, 'maj'], [0, '7'], [5, 'maj']]],
  maj7: ['maj7', 'septième majeure', '1 M3 5 M7', 'Rêveur', 'La 7e frôle la fondamentale, à un demi-ton : une douceur un peu nostalgique.', [[0, 'maj7'], [5, 'maj7'], [0, 'maj7']]],
  m7: ['m7', 'mineur septième', '1 m3 5 m7', 'Feutré', 'Un mineur adouci. C’est souvent le premier accord de la formule deux, cinq, un.', [[0, 'm7'], [5, '7'], [10, 'maj7']]],
  m7b5: ['m7♭5', 'demi-diminué', '1 m3 d5 m7', 'Amer', 'Le deux du deux, cinq, un en mineur. Moins dur que le diminué.', [[0, 'm7b5'], [5, '7'], [10, 'm']]],
  dim7: ['°7', 'septième diminuée', '1 m3 d5 d7', 'Suspense', 'Quatre notes à égale distance, l’accord du suspense au cinéma muet.', [[1, 'm'], [0, 'dim7'], [1, 'm']]],
  9: ['9', 'neuvième', '1 M3 5 m7 9', 'Funk, soul', 'Une 7e de dominante avec une note de plus au-dessus : même tension, plus de couleur.', [[5, 'maj'], [0, '9'], [5, 'maj']]],
  maj9: ['maj9', 'neuvième majeure', '1 M3 5 M7 9', 'Lumineux', 'Encore plus large et aérien que la 7e majeure.', [[0, 'maj9'], [5, 'maj9'], [0, 'maj9']]],
  m9: ['m9', 'mineur neuvième', '1 m3 5 m7 9', 'Velouté', 'La couleur de la soul et du jazz lent.', [[0, 'm9'], [5, '9'], [10, 'maj9']]],
  11: ['11', 'onzième', '1 5 m7 9 11', 'Ouvert', 'On retire presque toujours la tierce, qui frotterait avec la onzième. Il flotte avant de se poser.', [[5, 'maj'], [0, '11'], [0, '7'], [5, 'maj']]],
  m11: ['m11', 'mineur onzième', '1 m3 5 m7 9 11', 'Profond', 'Avec une tierce mineure, la onzième ne frotte plus : on garde tout.', [[0, 'm11'], [5, '13'], [10, 'maj9']]],
  13: ['13', 'treizième', '1 M3 5 m7 9 13', 'Riche', 'On retire la onzième. C’est la dominante la plus colorée du jazz.', [[5, 'maj9'], [0, '13'], [5, 'maj9']]],
};
const FAMILIES = [['3 notes', ['maj', 'm', 'dim', 'aug', 'sus4']], ['7e', ['7', 'maj7', 'm7', 'm7b5', 'dim7']], ['9e', ['9', 'maj9', 'm9']], ['11e, 13e', ['11', 'm11', '13']]];
const ROOTS = [0, 2, 5, 7, 9, 10];
const tones = (k) => KINDS[k][2].split(' ').map((id) => ({ id, deg: T[id][0], semi: T[id][1], role: T[id][2] }));

/* ---------- Écriture : une tierce tombe toujours sur la troisième lettre, puis on corrige avec dièses et bémols ---------- */
const LETTERS = { do: ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si'], en: ['C', 'D', 'E', 'F', 'G', 'A', 'B'] };
const WHITE = [0, 2, 4, 5, 7, 9, 11], FLATS = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 }, SIGN = { '-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '♯♯' };
const letter = (i) => LETTERS[state.names === 'en' ? 'en' : 'do'][i];
const line = (pc) => FLATS[pc] ?? WHITE.indexOf(pc);
export function spell(pc, deg, semi) {
  const i = (line(pc) + deg - 1) % 7, d = (((pc + semi - WHITE[i]) % 12) + 18) % 12 - 6;
  return letter(i) + SIGN[d];
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const chordLabel = (pc, k) => { const s = KINDS[k][0]; return cap(spell(pc, 1, 0)) + (s && state.names !== 'en' && !/^[°+]/.test(s) ? '\u00a0' : '') + s; };

/* ---------- Sons, prêts pour run() ---------- */
const rootOf = (pc) => (pc > 6 ? 48 : 60) + pc;
const bass = (pc, t, duration, velocity = 0.5) => playInstrument('cello', 36 + pc, { when: t, duration, velocity });
// Dans une phrase, les notes se serrent autour du do central : les voix bougent peu. La basse suffit pour la fondamentale des grands accords.
const close = (pc, k) => { const t = tones(k); return (t.length > 4 ? t.slice(1) : t).map((x) => 57 + (((pc + x.semi - 57) % 12) + 12) % 12); };
const chord = (pc, k, at, d, velocity = 0.42) => [[at, (t) => bass(pc, t, d)], ...close(pc, k).map((m) => [at, (t) => playNote(m, { when: t, duration: d, velocity })])];
const STEP = 0.3;
// Note par note de bas en haut, puis ensemble ; ou l'inverse pour les jeux. mark(numéro de la note, ou 99 pour l'accord).
export function chordSound(k, pc = 0, { mark = null, first = false } = {}) {
  const low = rootOf(pc), list = tones(k).map((x) => low + x.semi);
  return stack(list, pc, mark, first);
}
function stack(list, pc, mark, first = false) {
  const n = list.length, roll = first ? 5 * STEP : 0, block = first ? 0 : (n + 1) * STEP, d = first ? 1.2 : 1.5;
  return [
    ...list.map((m, i) => [roll + i * STEP, (t) => playNote(m, { when: t, duration: first ? 0.6 : (n - i) * STEP + 0.1, velocity: 0.55 })]),
    [block, (t) => bass(pc, t, d - 0.1, 0.4)], ...list.map((m) => [block, (t) => playNote(m, { when: t, duration: d, velocity: 0.4 })]),
    ...(mark ? [...list.map((_, i) => [roll + i * STEP, (t) => { mark(i, t); }]), [block, (t) => { mark(99, t); }]] : []),
  ];
}
const chordTime = (k) => (tones(k).length + 1) * STEP + 1.5;
export function phraseSound(k, pc = 0, mark = null) {
  const p = KINDS[k][5];
  return p.flatMap(([d, x], i) => [...chord((pc + d) % 12, x, i * 1.5, i === p.length - 1 ? 2.2 : 1.42), ...(mark ? [[i * 1.5, (t) => { mark(i, t); }]] : [])]);
}

/* ---------- Tour de l'enfant ---------- */
export const SHAPES = {
  joyeux: ['Joyeux', ['1', 'M3', '5', 'M7', '9', 's11'], [['joie', 'Trois étages, tout va bien !'], ['reve', 'Un étage de plus : la tour rêve.'], ['reve', 'Cinq étages : elle flotte dans les nuages.'], ['magie', 'Six étages : la tour est magique !']]],
  triste: ['Triste', ['1', 'm3', '5', 'm7', '9', '11'], [['triste', 'Le deuxième étage est un peu plus bas : la tour est triste.'], ['reve', 'Un étage de plus : elle est moins triste, elle pense.'], ['reve', 'Cinq étages : c’est doux comme du velours.'], ['magie', 'Six étages : elle regarde les étoiles.']]],
  serre: ['Serré', ['1', 'm3', 'd5', 'd7'], [['peur', 'On la serre : elle a peur !'], ['peur', 'Quatre étages serrés : quel suspense !']]],
  etire: ['Étiré', ['1', 'M3', 'a5'], [['bizarre', 'On l’étire : tout devient bizarre.']]],
};
export const towerSound = (shape, n = 3, pc = 0, mark = null, first = false) => stack(SHAPES[shape][1].slice(0, n).map((id) => rootOf(pc) + T[id][1]), pc, mark, first);
export function mood(f) {
  const wide = (x, y, r = 8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
  const eyes = {
    reve: '<path d="M27 44q6-7 12 0M61 44q6-7 12 0" fill="none"/>', magie: '<path d="M34 34l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM66 34l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
    peur: `${wide(35, 42)}${wide(65, 42)}<circle cx="35" cy="42" r="2.500"/><circle cx="65" cy="42" r="2.500"/>`, bizarre: `${wide(34, 40)}<circle cx="36" cy="40" r="3"/><circle cx="66" cy="46" r="4"/>`,
  }[f] || '<circle cx="34" cy="44" r="5"/><circle cx="66" cy="44" r="5"/>';
  const mouth = { joie: 'M30 58q20 24 40 0z', triste: 'M34 72q16-16 32 0', peur: 'M40 66a10 9 0 1020 0 10 9 0 10-20 0', bizarre: 'M32 64q9-10 18 0t18 0', reve: 'M42 66q8 6 16 0', magie: 'M34 62q16 14 32 0' }[f];
  return `<svg class="visage" viewBox="0 0 100 104" aria-hidden="true"><g stroke="#17202e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="#17202e"><circle cx="50" cy="52" r="42" fill="#fffdf6"/>${eyes}<path d="${mouth}" fill="${f === 'joie' || f === 'peur' ? '#17202e' : 'none'}"/></g></svg>`;
}

/* ---------- Suite à enrichir : do, la mineur, fa, sol ---------- */
const LADDER = [[0, ['maj', 'maj7', 'maj9']], [9, ['m', 'm7', 'm9', 'm11']], [5, ['maj', 'maj7', 'maj9']], [7, ['maj', '7', '9', '13']]];
const EARS = { oreille3: ['Trois notes', ['maj', 'm', 'dim', 'aug']], oreille7: ['Septièmes', ['7', 'maj7', 'm7', 'dim7']], oreille9: ['9e et plus', ['maj9', 'm9', '9', '11']] };
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const kept = (id) => (Array.isArray(state.enrichis?.[id]) ? state.enrichis[id] : []);
// Ajoute un accord ou une forme à la liste de ce qui a été entendu.
function heard(id, x) { const l = kept(id); if (!l.includes(x)) save({ enrichis: { ...state.enrichis, [id]: [...l, x] } }); return kept(id).length; }
const chips = (k, pc, onclick) => tones(k).map((x, i) => {
  const n = spell(pc, x.deg, x.semi), double = /♭♭|♯♯/.test(n) && spell((pc + x.semi) % 12, 1, 0);
  return h(onclick ? 'button' : 'div', { type: onclick && 'button', class: nameClass(n), 'data-f': `t${i}`, onclick: onclick && (() => onclick(x)) }, n, double && h('em', {}, ` (${double})`), h('small', {}, x.role));
});

export function colorsScreen(root, place) {
  const body = h('div', { class: 'game coul' }), snd = player();
  let halt = snd.quiet;
  const show = (...parts) => { snd.quiet(); fill(body, ...parts.flat()); window.scrollTo(0, 0); };
  const top = (title, back = '#enrichis') => root.append(header(title, back), body);
  const hidden = () => { if (document.hidden) halt(); };
  document.addEventListener('visibilitychange', hidden);
  const seg = (label) => h('div', { class: 'seg', role: 'group', 'aria-label': label });
  const lit = (els, on) => [...els].forEach((x, i) => x.classList.toggle('lit', on(i, x)));

  if (kid() && place === 'tour') tower();
  else if (kid() && place === 'devine') guess();
  else if (!kid() && place === 'decouvrir') discover();
  else if (!kid() && place === 'suite') enrich();
  else if (!kid() && EARS[place]) ear(place);
  else menu();
  return () => { snd.quiet(); document.removeEventListener('visibilitychange', hidden); };

  function menu() {
    top(kid() ? 'Les tours d’accords' : 'Accords enrichis', '#jouer');
    const row = (id, name, text) => h('a', { class: 'level', href: `#enrichis/${id}`, style: 'text-decoration:none' }, h('strong', {}, name), h('span', {}, text), stars(starsFor(`enrichis/${id}`)));
    const t = kid() ? 'Un accord, c’est une tour de notes. Change-la et écoute son humeur !' : 'Après les accords majeurs et mineurs : diminués, augmentés, 7e, 9e, 11e et 13e.';
    show(h('p', { class: 'lead' }, t), h('div', { class: 'levels' }, kid()
      ? [row('tour', 'La tour des notes', 'Ajoute des étages, serre, étire'), row('devine', 'Devine la tour', 'Écoute et trouve son humeur')]
      : [row('decouvrir', 'Découvrir', 'Voir les notes, entendre l’effet'), row('suite', 'Enrichir une suite', [0, 1, 2, 3].map((i) => chordLabel(LADDER[i][0], LADDER[i][1][0])).join(', ')),
        ...Object.entries(EARS).map(([id, [name, l]]) => row(id, `À l’oreille : ${name.toLowerCase()}`, l.map((k) => KINDS[k][1]).join(', ')))]));
    speak(t);
  }

  /* ---------- Adulte : découvrir ---------- */
  function discover() {
    top('Découvrir les accords');
    let fam = 1, k = '7', pc = ROOTS.includes(state.enrichis?.ton) ? state.enrichis.ton : 0;
    const fams = seg('Famille'), kinds = h('div', { class: 'kinds', role: 'group', 'aria-label': 'Accord' }), name = h('div', { class: 'nom' }), keys = h('div', { class: 'kbd', 'aria-hidden': 'true' }), list = h('div', { class: 'tones' }), text = h('p', { class: 'txt', role: 'status' }), phr = h('div', { class: 'phr' }), roots = seg('Fondamentale');
    const mark = (note, step) => { lit(keys.querySelectorAll('[data-i]'), (_, x) => note === 99 || Number(x.dataset.i) === note); lit(list.children, (i) => note === i); lit(phr.children, (i) => step === i); };
    const alone = () => { snd.play((m) => chordSound(k, pc, { mark: m }), chordTime(k), (i) => mark(i, -1)); };
    const phrase = () => {
      const now = k;
      snd.play((m) => phraseSound(k, pc, m), KINDS[k][5].length * 1.5 + 0.7, (i) => {
        mark(-1, i);
        if (i >= 0) return;
        const before = kept('vus').length, n = heard('vus', now);
        if (n > before && [4, 10, 16].includes(n)) recordStars('enrichis/decouvrir', [4, 10, 16].indexOf(n) + 1);
        count.textContent = seen();
      });
    };
    const seen = () => `Entendus dans une phrase : ${kept('vus').length} sur 16`;
    const count = h('p', { class: 'note center' }, seen());
    show(fams, kinds, name, keys, list, text, phr, h('div', { class: 'two' }, button('L’accord seul', alone), button('Dans une phrase', phrase, { kind: 'main' })), h('p', { class: 'note' }, 'Fondamentale'), roots, count, reminder('enrichis/decouvrir'));
    halt = () => { snd.quiet(); mark(-1, -1); };
    paint();
    function paint() {
      const [, full, , feel, why, p] = KINDS[k], t = tones(k), r = rootOf(pc);
      const pick = (f) => () => { f(); paint(); alone(); };
      redraw(fams, FAMILIES.map(([n, l], i) => h('button', { type: 'button', 'data-f': `f${i}`, 'aria-pressed': String(i === fam), onclick: pick(() => { fam = i; k = l[0]; }) }, n)));
      redraw(kinds, FAMILIES[fam][1].map((x) => h('button', { type: 'button', 'data-f': `k${x}`, 'aria-pressed': String(x === k), onclick: pick(() => { k = x; }) }, chordLabel(pc, x), h('small', {}, KINDS[x][3]))));
      fill(name, h('b', {}, chordLabel(pc, k)), h('span', {}, `${cap(spell(pc, 1, 0))} ${full}`));
      // Clavier : de la touche do ou fa la plus proche en dessous, jusqu'à la note la plus haute.
      const white = (m) => WHITE.includes(m % 12), from = r - (r % 12 >= 5 ? (r % 12) - 5 : r % 12), W = [];
      let to = Math.max(r + t.at(-1).semi, from + 16);
      while (!white(to)) to++;
      for (let m = from; m <= to; m++) if (white(m)) W.push(m);
      const key = (tag, m, style) => { const i = t.findIndex((x) => r + x.semi === m); return h(tag, { class: i < 0 ? '' : `on ${nameClass(spell(pc, t[i].deg, t[i].semi))}`, 'data-i': i < 0 ? null : String(i), style }); };
      fill(keys, ...W.map((m) => key('i', m)), ...W.slice(0, -1).map((m, i) => !white(m + 1) && key('u', m + 1, `left:calc(4px + (100% - 8px) * ${(i + 1) / W.length} - ${32 / W.length}%);width:${64 / W.length}%`)));
      redraw(list, chips(k, pc, (x) => snd.hit([[0, (at) => playNote(r + x.semi, { when: at, duration: 0.7, velocity: 0.7 })]])));
      fill(text, h('strong', {}, `${feel}. `), why);
      redraw(phr, p.map(([d, x], i) => h('button', { type: 'button', 'data-f': `p${i}`, class: d === 0 && x === k ? 'cible' : '', onclick: () => snd.hit(chord((pc + d) % 12, x, 0, 1.4)) }, chordLabel((pc + d) % 12, x))));
      redraw(roots, ROOTS.map((x) => h('button', { type: 'button', 'data-f': `r${x}`, 'aria-pressed': String(x === pc), onclick: pick(() => { pc = x; save({ enrichis: { ...state.enrichis, ton: x } }); }) }, cap(spell(x, 1, 0)))));
    }
  }

  /* ---------- Adulte : enrichir une suite ---------- */
  function enrich() {
    top('Enrichir une suite');
    const S = LADDER.map(([, l], i) => { const v = kept('suite')[i]; return Number.isInteger(v) && v >= 0 && v < l.length ? v : 0; });
    let cur = 0, at = -1, busy = false, best = 0;
    const kind = (i) => LADDER[i][1][S[i]];
    const all = seg('Toute la suite'), phr = h('div', { class: 'phr' }), label = h('p', { class: 'note' }), kinds = h('div', { class: 'kinds', role: 'group', 'aria-label': 'Couleur de l’accord' }), list = h('div', { class: 'tones' }), text = h('p', { class: 'txt', role: 'status' });
    const one = () => snd.hit(chord(LADDER[cur][0], kind(cur), 0, 1.6));
    const stop = () => { snd.quiet(); busy = false; at = -1; paint(); };
    const start = () => {
      busy = true;
      paint();
      snd.loop((n) => { const i = n % 4, pc = LADDER[i][0], k = kind(i); return [...chord(pc, k, 0, 1.4), ...close(pc, k).map((m) => [1.5, (t) => playNote(m, { when: t, duration: 0.4, velocity: 0.3 })])]; }, 2, (n) => {
        at = n % 4;
        lit(phr.children, (i) => i === at);
        // Une boucle entière : 3 étoiles si chaque accord est enrichi.
        if (n && at === 0) { const s = S.every(Boolean) ? 3 : S.some(Boolean) ? 2 : 1; if (s > best) { best = s; recordStars('enrichis/suite', s); } }
      });
    };
    const go = button('', () => { if (busy) stop(); else start(); }, { kind: 'main go' });
    const keep = () => save({ enrichis: { ...state.enrichis, suite: [...S] } });
    show(all, phr, label, kinds, list, text, go, reminder('enrichis/suite'));
    halt = stop;
    paint();
    function paint() {
      const [pc, l] = LADDER[cur], k = kind(cur);
      redraw(all, ['Tout simple', 'Tout en 7e', 'Tout en 9e'].map((n, v) => h('button', { type: 'button', 'data-f': `a${v}`, 'aria-pressed': String(S.every((x) => x === v)), onclick: () => { S.fill(v); keep(); if (busy) paint(); else start(); } }, n)));
      redraw(phr, S.map((_, i) => h('button', { type: 'button', 'data-f': `p${i}`, class: `${i === cur ? 'cible' : ''}${i === at ? ' lit' : ''}`, 'aria-pressed': String(i === cur), onclick: () => { cur = i; paint(); if (!busy) one(); } }, chordLabel(LADDER[i][0], kind(i)), h('small', {}, `${tones(kind(i)).length} notes`))));
      label.textContent = `Accord ${cur + 1} : choisissez sa couleur`;
      redraw(kinds, l.map((x, v) => h('button', { type: 'button', 'data-f': `k${v}`, 'aria-pressed': String(v === S[cur]), onclick: () => { S[cur] = v; keep(); paint(); if (!busy) one(); } }, chordLabel(pc, x), h('small', {}, KINDS[x][3]))));
      fill(list, ...chips(k, pc));
      fill(text, h('strong', {}, `${KINDS[k][3]}. `), KINDS[k][4]);
      go.lastChild.textContent = busy ? 'Arrêter' : 'Écouter en boucle';
    }
  }

  /* ---------- Enfant : la tour ---------- */
  function tower() {
    top('La tour des notes');
    let shape = 'joyeux', n = 3;
    const tw = h('div'), info = h('p', { class: 'lead say', role: 'status' }), two = h('div', { class: 'two' }), shapes = seg('Forme de la tour');
    const sing = () => {
      const s = shape;
      snd.play((m) => towerSound(shape, n, 0, m), (n + 1) * STEP + 1.6, (i) => {
        lit(tw.querySelectorAll('button'), (j) => i === 99 || i === j);
        if (i >= 0) return;
        const before = kept('tours').length, c = heard('tours', s);
        if (c > before && c > 1) recordStars('enrichis/tour', c - 1);
      });
    };
    show(tw, info, two, shapes, button('Écouter ma tour', sing, { kind: 'main go' }), reminder('enrichis/tour'));
    paint();
    speak('Ajoute des étages, serre ou étire ta tour.');
    function paint() {
      const [, ids, moods] = SHAPES[shape], [f, t] = moods[n - 3];
      tw.className = `tower ${shape}`;
      redraw(tw, ids.slice(0, n).map((id, i) => h('button', { type: 'button', 'data-f': `e${i}`, class: id === 'd7' ? 'n9' : nameClass(spell(0, T[id][0], T[id][1])), onclick: () => snd.hit([[0, (at) => playNote(60 + T[id][1], { when: at, duration: 0.7, velocity: 0.7 })]]) }, id === 'd7' ? spell(9, 1, 0) : spell(0, T[id][0], T[id][1]))), h('span', { html: mood(f) }));
      info.textContent = t;
      const step = (d, name, on) => h('button', { type: 'button', class: 'btn', 'data-f': `s${d}`, disabled: !on, onclick: () => { n += d; paint(); sing(); } }, name);
      redraw(two, step(-1, 'Enlever un étage', n > 3), step(1, 'Ajouter un étage', n < ids.length));
      redraw(shapes, Object.entries(SHAPES).map(([id, [name, l]]) => h('button', { type: 'button', 'data-f': id, 'aria-pressed': String(id === shape), onclick: () => { shape = id; n = Math.min(n, l.length); paint(); sing(); } }, name)));
    }
  }

  /* ---------- Jeux ---------- */
  function quiz(id, ask, make) {
    const total = 4;
    let q = 0, good = 0;
    const next = () => {
      const { ans, choices, sound, why } = make(q);
      const listen = () => { snd.hit(sound()); again.classList.remove('ping'); void again.offsetWidth; again.classList.add('ping'); };
      const again = h('button', { type: 'button', class: 'listen', 'aria-label': 'Réécouter', onclick: listen }, icon('voice')), info = h('div', { class: 'feedback', role: 'status' });
      const btns = choices.map((c) => h('button', { type: 'button', class: `choice ${c.c}`, 'data-id': c.id, onclick: () => {
        const ok = c.id === ans;
        if (ok) good++;
        btns.forEach((b) => { b.disabled = true; if (b.dataset.id === ans) b.classList.add('right'); else if (b.dataset.id === c.id) b.classList.add('wrong'); });
        fill(info, h('span', {}, `${ok ? (kid() ? 'Oui !' : 'Juste.') : 'Pas tout à fait.'} ${why}`), button(q < total - 1 ? 'Suivant' : 'Terminer', () => { q++; if (q < total) next(); else end(); }, { kind: 'main small' }));
      } }, c.face && h('span', { html: mood(c.face) }), c.label, c.sub && h('small', {}, c.sub)));
      show(h('h2', {}, ask), h('p', { class: 'note' }, `Question ${q + 1} sur ${total}`), again, h('div', { class: choiceGrid(choices) }, btns), info, reminder(id));
      body.dataset.but = ans; // réponse, lue par les tests
      if (q === 0) speak(ask).then(() => { if (info.isConnected && !info.textContent) listen(); }); else listen();
    };
    const end = () => {
      const n = good === total ? 3 : good >= total - 1 ? 2 : 1;
      const t = kid() ? (n === 3 ? 'Tu reconnais les tours à l’oreille !' : 'Bien écouté ! On recommence ?') : n === 3 ? 'Vous entendez la couleur de chaque accord.' : 'Écoutez d’abord le caractère, puis la note qui dérange.';
      delete body.dataset.but;
      show(h('div', { class: 'end' }, stars(n), h('h2', {}, `${good} sur ${total}`), h('p', { class: 'lead' }, t)), h('div', { class: 'row center' }, button('Recommencer', () => quiz(id, ask, make), { kind: 'main' }), h('a', { class: 'btn quiet', href: '#enrichis', style: 'text-decoration:none' }, kid() ? 'Autres jeux' : 'Autres exercices')));
      recordStars(id, n);
      speak(t);
    };
    next();
  }
  function ear(id) {
    top('À l’oreille');
    const list = EARS[id][1], colors = ['n4', 'n9', 'n0', 'n7'];
    let order = [], roots = [];
    quiz(`enrichis/${id}`, 'Quel accord entendez-vous ?', (q) => {
      if (!q) { order = shuffle(list); roots = shuffle([0, 2, 5, 7]); }
      return { ans: order[q], choices: list.map((k, i) => ({ id: k, label: cap(KINDS[k][1]), sub: KINDS[k][3], c: colors[i] })), sound: () => chordSound(order[q], roots[q], { first: true }), why: KINDS[order[q]][4] };
    });
  }
  function guess() {
    top('Devine la tour');
    const CASES = { joyeux: ['joie', 'Joyeux', 'n4', 'C’était une tour bien droite.'], triste: ['triste', 'Triste', 'n9', 'Le deuxième étage était plus bas.'], serre: ['peur', 'Peur', 'n0', 'C’était une tour toute serrée.'], etire: ['bizarre', 'Bizarre', 'n7', 'C’était une tour étirée.'] };
    let order = [];
    quiz('enrichis/devine', 'Quelle tour entends-tu ?', (q) => {
      if (!q) order = shuffle(Object.keys(CASES));
      const a = order[q];
      return { ans: a, choices: Object.entries(CASES).map(([id, [face, label, c]]) => ({ id, face, label, c })), sound: () => towerSound(a, a === 'serre' ? 4 : 3, [0, 2, 5, 0][q], null, true), why: CASES[a][3] };
    });
  }
}
