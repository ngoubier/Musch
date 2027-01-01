// Enchaîner les accords : lesquels vont bien ensemble, et ce qu'ils font ressentir.
import { h, fill, header, button, icon, stars, speak, reminder, choiceGrid } from './ui.js';
import { state, save, kid, starsFor, recordStars } from './store.js';
import { audioReady, loadOrchestra, loadPiano, now, heard, playInstrument, playNote } from './audio.js';
import { run, silence } from './parts.js';
import { nameClass } from './notes.js';

/* ---------- Accords, comptés depuis la tonique ---------- */
const QUALITY = { M: [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10] };
// r : fondamentale, q : qualité, d : degré. Les trois derniers sont empruntés à d'autres tonalités.
const CHORDS = [
  { r: 0, q: 'M', d: 'I', nom: 'La maison', face: 'joie' }, { r: 2, q: 'm', d: 'ii', nom: 'Le rêveur', face: 'reve' }, { r: 4, q: 'm', d: 'iii', nom: 'Le timide', face: 'timide' },
  { r: 5, q: 'M', d: 'IV', nom: 'La balade', face: 'balade' }, { r: 7, q: 'M', d: 'V', nom: 'Le pressé', face: 'presse' }, { r: 9, q: 'm', d: 'vi', nom: 'Le triste', face: 'triste' },
  { r: 5, q: 'm', d: 'iv' }, { r: 4, q: '7', d: 'III7' }, { r: 10, q: 'M', d: '♭VII' },
];
const FLAT = { do: ['do', 'ré♭', 'ré', 'mi♭', 'mi', 'fa', 'sol♭', 'sol', 'la♭', 'la', 'si♭', 'si'], en: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] };
const SHARP = { do: ['do', 'do♯', 'ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'], en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] };
const KEYS = [0, 2, 5, 7];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const pitches = (i, key) => QUALITY[CHORDS[i].q].map((x) => (CHORDS[i].r + key + x) % 12);
// Les accords empruntés vers le bas s'écrivent en bémol, comme la tonalité de fa.
const spelling = (i, key) => (i === 6 || i === 8 || (key === 5 && i !== 7) ? FLAT : SHARP)[state.names === 'en' ? 'en' : 'do'];
export const chordName = (i, key) => { const n = cap(spelling(i, key)[(CHORDS[i].r + key) % 12]), en = state.names === 'en'; return n + (CHORDS[i].q === 'm' ? (en ? 'm' : ' m') : CHORDS[i].q === '7' ? (en ? '7' : ' 7') : ''); };

// Comment b suit a : [mot, explication, conseillé].
export function bond(a, b) {
  const up = (CHORDS[b].r - CHORDS[a].r + 12) % 12, both = pitches(a, 0).filter((x) => pitches(b, 0).includes(x)).length;
  if (a === b) return ['Identique', 'Le même accord : la musique patiente.', false];
  if (a === 7) return b === 5 ? ['Attiré', 'Le 7 crée une tension qui se résout ici. C’est un passage très expressif.', true] : b === 3 ? ['Surprise', 'On attendait l’accord mineur du sixième degré : l’oreille est déviée en douceur.', true] : ['Rare', 'La tension du 7 reste sans réponse. À réserver à un effet voulu.', false];
  if (b === 7) return ['Couleur', 'Un accord emprunté, tendu. Il appelle l’accord mineur du sixième degré.', a === 0 || a === 1];
  if (a === 6) return b === 0 ? ['Tendre', 'Une note descend d’un demi-ton vers le repos. Effet doux-amer, très utilisé en fin de phrase.', true] : ['Rare', 'Après cet accord emprunté, l’oreille attend plutôt le retour à la tonique.', false];
  if (b === 6) return ['Couleur', 'Accord emprunté au mode mineur : la lumière baisse d’un coup.', a === 3 || a === 0];
  if (b === 8) return ['Couleur', 'Accord emprunté, au parfum rock ou modal.', a === 0 || a === 3];
  if (a === 4 && b === 0) return ['Repos', 'La tension se relâche : c’est la cadence parfaite, le retour à la maison.', true];
  if (a === 4 && b === 5) return ['Surprise', 'On attendait le repos, on tombe sur le mineur : c’est la cadence rompue.', true];
  if (b === 4) return ['Tension', 'Cet accord pose une question. Il donne envie d’entendre la tonique.', true];
  if (a === 3 && b === 0) return ['Apaisé', 'Un retour plus doux que la cadence parfaite, comme un « amen ».', true];
  if (up === 5) return ['Naturel', 'La basse monte d’une quarte : c’est l’enchaînement le plus évident à l’oreille.', true];
  if (both >= 2) return ['Doux', `${both} notes en commun : l’accord glisse sans qu’on s’en aperçoive.`, true];
  if (both === 1) return ['Souple', 'Une note en commun fait le lien.', a === 0];
  return ['En marche', 'Aucune note en commun : toutes les voix bougent. Le changement s’entend.', false];
}
export const MOODS = {
  lumineux: ['Lumineux', [0, 4, 5, 3], 'La suite de très nombreuses chansons pop : elle avance sans jamais vraiment se poser.', 'Départ stable, puis la tension, puis le mineur.'],
  nostalgique: ['Nostalgique', [5, 3, 0, 4], 'Les mêmes accords que « Lumineux », mais partis du mineur. L’ordre change tout.', 'Elle part du mineur : c’est ce qui la distingue de « Lumineux ».'],
  tendre: ['Tendre', [0, 3, 6, 0], 'Le quatrième degré passe en mineur juste avant le retour.', 'La note qui descend d’un demi-ton avant le retour la trahit.'],
  melancolique: ['Mélancolique', [5, 1, 7, 5], 'Tout tourne autour du mineur, avec un accord tendu avant le retour.'],
  suspense: ['Suspense', [0, 5, 1, 4], 'On s’arrête sur la question, sans la réponse.'],
  jazz: ['Jazz', [1, 4, 0, 0], 'Deux, cinq, un : la formule reine du jazz.', 'Deux mesures qui avancent, puis un long repos.'],
  rock: ['Rock', [0, 8, 3, 0], 'L’accord emprunté donne de la largeur.'],
};

/* ---------- Visages des accords ---------- */
export function face(f) {
  const eyes = {
    reve: '<path d="M27 40q6-7 12 0M61 40q6-7 12 0" fill="none"/>',
    triste: '<circle cx="33" cy="44" r="4.500"/><circle cx="67" cy="44" r="4.500"/><path d="M24 34l14-6M76 34l-14-6" fill="none"/><path d="M72 54q7 10 0 14-7-4 0-14z" fill="#4a7fe0" stroke="none"/>',
    presse: '<circle cx="35" cy="42" r="7" fill="#fff"/><circle cx="65" cy="42" r="7" fill="#fff"/><circle cx="38" cy="42" r="2.500"/><circle cx="68" cy="42" r="2.500"/>',
    timide: '<circle cx="36" cy="46" r="4"/><circle cx="60" cy="46" r="4"/><g fill="#f58f8f" stroke="none"><circle cx="24" cy="58" r="7"/><circle cx="76" cy="58" r="7"/></g>',
  }[f] || '<circle cx="34" cy="42" r="5"/><circle cx="66" cy="42" r="5"/>';
  const mouth = { joie: 'M30 58q20 24 40 0z', balade: 'M34 62q16 12 32 0', reve: 'M42 66q8 6 16 0', presse: 'M40 64a10 9 0 1020 0 10 9 0 10-20 0', triste: 'M34 72q16-16 32 0', timide: 'M42 66h14' }[f];
  const hat = f === 'joie' ? '<path d="M16 26L50 0l34 26z" fill="#e5484d"/>' : f === 'balade' ? '<path d="M22 22q28-22 56 0zM12 23h76" fill="#7a5a2f"/>' : '';
  return `<svg class="visage" viewBox="0 -6 100 108" aria-hidden="true"><g stroke="#17202e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="#17202e"><circle cx="50" cy="52" r="42" fill="#fffdf6"/>${eyes}<path d="${mouth}" fill="${f === 'joie' || f === 'presse' ? '#17202e' : 'none'}"/>${hat}</g></svg>`;
}

/* ---------- Jeu : piano, violoncelle et, pour les suites complètes, une flûte ---------- */
// La position la plus proche de l'accord précédent : les voix bougent peu.
function voicing(i, key, before) {
  const p = pitches(i, key).slice(0, 3);
  let best = null, least = Infinity;
  for (let low = 55; low < 67; low++) if (p.includes(low % 12)) {
    const v = [low];
    for (let m = low + 1; v.length < 3; m++) if (p.includes(m % 12)) v.push(m);
    const far = v.reduce((s, m, k) => s + Math.abs(m - before[k]), 0);
    if (far < least) { least = far; best = v; }
  }
  return best;
}
// Une mesure de 4 temps : [temps, jouer(instant, durée d'un temps)].
function measure(i, key, v, tune) {
  const out = [], root = (CHORDS[i].r + key) % 12;
  const piano = (t, d, m, vel) => out.push([t, (when, b) => playNote(m, { when, duration: d * b, velocity: vel })]);
  out.push([0, (when, b) => playInstrument('cello', 36 + root, { when, duration: 3.8 * b, velocity: 0.6 })]);
  for (const m of v) piano(0, 1.9, m, 0.58);
  if (CHORDS[i].q === '7') piano(0, 1.9, v[0] + ((root + 10 - v[0]) % 12 + 12) % 12, 0.58);
  piano(2, 0.95, v[2], 0.5); piano(3, 0.95, v[1], 0.5);
  if (tune) [2, 1, 2, 0].forEach((x, k) => out.push([k, (when, b) => playInstrument('flute', v[x] + 12, { when, duration: 0.92 * b, velocity: 0.5 })]));
  return out;
}
const START = [60, 64, 67];
// Une suite entière, prête pour run().
export function progression(list, { key = 0, bpm = 108, tune = false } = {}) {
  const b = 60 / bpm;
  let v = START;
  return list.flatMap((i, n) => { v = voicing(i, key, v); return measure(i, key, v, tune).map(([t, f]) => [(n * 4 + t) * b, (when) => f(when, b)]); });
}

let timer = 0, raf = 0, token = 0, ringing = [];
function quiet() {
  token++;
  clearInterval(timer); cancelAnimationFrame(raf);
  timer = 0;
  silence();
  ringing.forEach(([, stop]) => stop());
  ringing = [];
}
// at() donne { list, key }, relu à chaque mesure : on peut changer un accord pendant l'écoute.
async function play(at, onpos, { loop = false, bpm = 92, tune = false } = {}) {
  quiet();
  const mine = token, b = 60 / bpm, marks = [];
  await Promise.all([audioReady(), loadPiano(), loadOrchestra()]);
  if (mine !== token) return;
  let i = 0, t = now() + 0.1, v = START, over = false;
  const pump = () => {
    const c = now();
    if (t < c - 0.3) t = c + 0.05;
    while (!over && t < c + 0.25) {
      const { list, key } = at(), n = i % list.length;
      marks.push([t, n, i]);
      if (list[n] !== null) { v = voicing(list[n], key, v); for (const [q, f] of measure(list[n], key, v, tune)) ringing.push([t + 5 * b + 1, f(t + q * b, b)]); }
      i++; t += 4 * b;
      if (i >= list.length && !loop) { over = true; marks.push([t, -1, i]); clearInterval(timer); }
    }
    ringing = ringing.filter(([end]) => end > c);
  };
  timer = setInterval(pump, 40);
  pump();
  const frame = () => {
    while (marks.length && marks[0][0] <= heard(performance.now())) { const [, n, count] = marks.shift(); onpos(n, count); if (n < 0 || mine !== token) return; }
    raf = requestAnimationFrame(frame);
  };
  frame();
}
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const saved = (id, max) => { const s = state.accords?.[id]; return Array.isArray(s) && s.length === 4 && s.every((x) => x === null || (Number.isInteger(x) && x >= 0 && x < max)) ? [...s] : [0, null, null, null]; };
// Redessine sans perdre le bouton choisi au clavier.
export const redraw = (el, ...parts) => { const f = document.activeElement?.dataset?.f; fill(el, ...parts.flat()); if (f) el.querySelector(`[data-f=${f}]`)?.focus({ preventScroll: true }); };

// Les quatre cases de la suite.
const slots = (S, cur, pos, draw, name, key, choose) => S.map((c, i) => h('button', { type: 'button', class: `slot ${c === null ? 'blank' : nameClass(chordName(c, key))}${i === pos ? ' beats' : ''}`, 'data-f': `p${i}`, 'aria-pressed': String(i === cur), 'aria-label': c === null ? `Pas ${i + 1}, vide` : `Pas ${i + 1}, ${name(c)}`, onclick: () => choose(i) }, c === null ? String(i + 1) : draw(c)));

export function chordsScreen(root, place) {
  const body = h('div', { class: 'game acc' });
  const show = (...parts) => { quiet(); fill(body, ...parts.flat()); window.scrollTo(0, 0); };
  const top = (title, back = '#accords') => root.append(header(title, back), body);
  let halt = quiet; // arrête la musique et remet les boutons en accord
  const hidden = () => { if (document.hidden) halt(); };
  document.addEventListener('visibilitychange', hidden);
  loadOrchestra();

  if (kid() && place === 'chemin') road();
  else if (kid() && place === 'humeur') mood();
  else if (!kid() && place === 'suite') build();
  else if (!kid() && place === 'reconnaitre') guess();
  else menu();
  return () => { quiet(); document.removeEventListener('visibilitychange', hidden); };

  function menu() {
    top(kid() ? 'Les accords magiques' : 'Enchaîner les accords', '#jouer');
    const row = (id, name, text) => h('a', { class: 'level', href: `#accords/${id}`, style: 'text-decoration:none' }, h('strong', {}, name), h('span', {}, text), stars(starsFor(`accords/${id}`)));
    const t = kid() ? 'Chaque accord a son humeur. Invente un chemin pour rentrer à la maison !' : 'Quels accords vont bien ensemble, et ce qu’ils font ressentir.';
    show(h('p', { class: 'lead' }, t), h('div', { class: 'levels' }, kid()
      ? [row('chemin', 'Le chemin des accords', 'Quatre pas à choisir'), row('humeur', 'Quelle humeur\u00a0?', 'Joyeux, triste ou suspense')]
      : [row('suite', 'Construire une suite', 'Quatre accords, guidés pas à pas'), row('reconnaitre', 'Reconnaître une suite', 'À l’oreille, parmi quatre')]));
    speak(t);
  }

  /* ---------- Enfant : le chemin ---------- */
  function road() {
    top('Le chemin des accords');
    const S = saved('chemin', 6);
    let cur = Math.max(1, S.indexOf(null)), pos = -1, busy = false, best = 0;
    const path = h('div', { class: 'path' }), palette = h('div', { class: 'palette' }), info = h('p', { class: 'lead say', role: 'status' });
    const stop = () => { quiet(); busy = false; pos = -1; paint(); };
    const go = button('', () => {
      if (busy) { stop(); return; }
      busy = true;
      play(() => ({ list: S, key: 0 }), (i) => {
        pos = i;
        if (i < 0) { busy = false; const n = S[3] !== 0 ? 1 : friends() ? 3 : 2; if (n > best) { best = n; recordStars('accords/chemin', n); } }
        paint();
      }, { bpm: 112, tune: true });
      paint();
    }, { kind: 'main go' });
    // Tous les pas s'enchaînent bien et le chemin rentre à la maison.
    const friends = () => [0, 1, 2].every((i) => bond(S[i], S[i + 1])[2]);
    const put = (i) => {
      S[cur] = i;
      save({ accords: { ...state.accords, chemin: S } });
      const pair = cur && S[cur - 1] !== null ? [S[cur - 1], i] : [i];
      if (cur < 3 && S[cur + 1] === null) cur++;
      busy = false; pos = -1;
      paint();
      play(() => ({ list: pair, key: 0 }), () => {}, { bpm: 132 });
    };
    show(path, info, palette, go, reminder('accords/chemin'));
    halt = stop;
    paint();
    speak('Choisis tes amis pour rentrer à la maison.');
    function paint() {
      const before = cur ? S[cur - 1] : null, full = !S.includes(null);
      redraw(path, slots(S, cur, pos, (c) => [h('span', { html: face(CHORDS[c].face) }), chordName(c, 0)], (c) => CHORDS[c].nom, 0, (i) => { cur = i; paint(); }));
      redraw(palette, CHORDS.slice(0, 6).map((x, i) => {
        const good = before === null ? i === 0 : bond(before, i)[2] && (cur < 3 || i === 0 || !bond(before, 0)[2]);
        return h('button', { type: 'button', class: `${nameClass(chordName(i, 0))}${good ? ' friend' : ''}`, 'data-f': `c${i}`, 'aria-label': `${x.nom}, ${chordName(i, 0)}${good ? ', va bien ici' : ''}`, onclick: () => put(i) }, h('span', { html: face(x.face) }), x.nom, h('small', {}, chordName(i, 0)));
      }));
      info.textContent = !full ? (before === null ? 'Choisis le premier pas.' : `Après ${CHORDS[before].nom[0].toLowerCase()}${CHORDS[before].nom.slice(1)}, qui vient ? Les amis sont entourés de vert.`)
        : S[3] === 0 ? (S.filter((c) => CHORDS[c].q === 'm').length > 1 ? 'Un peu triste en chemin, mais te voilà rentré à la maison !' : 'Te voilà à la maison : la musique se repose.')
          : S[3] === 4 ? 'Le pressé attend… La musique veut rentrer à la maison !' : 'La musique reste en balade. Finis par la maison pour te reposer.';
      go.lastChild.textContent = busy ? 'Arrêter' : 'Suivre le chemin';
      go.disabled = !full && !busy;
    }
  }

  /* ---------- Adulte : construire une suite ---------- */
  function build() {
    top('Construire une suite');
    let S = saved('suite', CHORDS.length), key = KEYS.includes(state.accords?.ton) ? state.accords.ton : 0;
    let cur = Math.max(1, S.indexOf(null)), pos = -1, busy = false, feel = null, best = 0;
    const path = h('div', { class: 'path' }), palette = h('div', { class: 'palette' }), moods = h('div', { class: 'moods', role: 'group', 'aria-label': 'Partir d’une émotion' }), why = h('div', { class: 'bond', role: 'status' }), keys = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tonalité' });
    const keep = () => save({ accords: { ...state.accords, suite: S, ton: key } });
    const stop = () => { quiet(); busy = false; pos = -1; paint(); };
    const listen = () => {
      busy = true;
      play(() => ({ list: S, key }), (i, count) => {
        pos = i;
        // Une suite construite soi-même et écoutée en entier : 3 étoiles si tout s'enchaîne bien, 2 si un passage est plus risqué.
        if (count === 4 && !feel && !S.includes(null)) { const n = new Set(S).size < 3 ? 1 : [0, 1, 2].every((k) => bond(S[k], S[k + 1])[2]) ? 3 : 2; if (n > best) { best = n; recordStars('accords/suite', n); } }
        paint();
      }, { loop: true });
      paint();
    };
    const go = button('', () => { if (busy) stop(); else listen(); }, { kind: 'main go' });
    const put = (i) => {
      feel = null;
      S[cur] = i;
      keep();
      const pair = cur && S[cur - 1] !== null ? [S[cur - 1], i] : [i];
      if (!busy) play(() => ({ list: pair, key }), () => {}, { bpm: 120 });
      paint();
    };
    show(moods, path, why, palette, h('div', { class: 'tonality' }, h('span', {}, 'Tonalité'), keys), go, reminder('accords/suite'));
    halt = stop;
    paint();
    function chips(a, b) {
      const x = pitches(a, key), y = pitches(b, key);
      const row = (list, other, i) => list.map((n) => h('i', { class: other.includes(n) ? 'both' : '' }, spelling(i, key)[n]));
      return h('div', { class: 'chips' }, row(x, y, a), h('b', {}, 'puis'), row(y, x, b));
    }
    function paint() {
      const before = cur ? S[cur - 1] : null, c = S[cur], l = before !== null && c !== null ? bond(before, c) : null;
      redraw(path, slots(S, cur, pos, (x) => [chordName(x, key), h('small', {}, CHORDS[x].d)], (x) => chordName(x, key), key, (i) => { cur = i; feel = null; paint(); }));
      redraw(palette, CHORDS.map((x, i) => {
        const [word, , good] = before === null ? [x.d, '', i < 6] : bond(before, i);
        return h('button', { type: 'button', class: `${nameClass(chordName(i, key))}${good ? '' : ' faint'}`, 'data-f': `c${i}`, onclick: () => put(i) }, chordName(i, key), h('small', {}, word));
      }));
      if (!moods.children.length) moods.append(...Object.entries(MOODS).map(([id, [name, list]]) => h('button', { type: 'button', 'data-id': id, onclick: () => { feel = id; S = [...list]; cur = 3; keep(); listen(); } }, name)));
      for (const b of moods.children) b.setAttribute('aria-pressed', String(b.dataset.id === feel));
      redraw(keys, KEYS.map((k) => h('button', { type: 'button', 'data-f': `k${k}`, 'aria-pressed': String(k === key), onclick: () => { key = k; keep(); paint(); } }, chordName(0, k))));
      fill(why, ...(feel ? [h('div', {}, h('strong', {}, `${MOODS[feel][0]}. `), MOODS[feel][2]), h('div', {}, 'Touchez un accord pour voir comment il s’enchaîne.')]
        : l ? [h('div', {}, h('strong', {}, `${chordName(before, key)} → ${chordName(c, key)} : ${l[0].toLowerCase()}. `), l[1]), chips(before, c)]
          : before !== null ? [h('div', {}, h('strong', {}, `Que jouer après ${chordName(before, key)}\u00a0? `), 'Les accords les plus nets s’enchaînent facilement. Les autres demandent plus de soin.')]
            : [h('div', {}, h('strong', {}, cur ? 'Case précédente vide. ' : 'Premier accord. '), cur ? 'Remplissez-la d’abord pour voir comment les accords s’enchaînent.' : 'Partir de la tonique installe le ton. Partir du mineur assombrit tout de suite.')]));
      go.lastChild.textContent = busy ? 'Arrêter' : 'Écouter en boucle';
      go.disabled = S.includes(null) && !busy;
    }
  }

  /* ---------- Jeux ---------- */
  function quiz(id, ask, make) {
    const total = 4;
    let q = 0, good = 0;
    const next = () => {
      const { ans, choices, list, why, how } = make(q);
      const listen = () => { run(progression(list, how)); again.classList.remove('ping'); void again.offsetWidth; again.classList.add('ping'); };
      const again = h('button', { type: 'button', class: 'listen', 'aria-label': 'Réécouter', onclick: listen }, icon('voice'));
      const info = h('div', { class: 'feedback', role: 'status' });
      const btns = choices.map((c) => h('button', { type: 'button', class: `choice ${c.c}`, 'data-id': c.id, onclick: () => {
        const ok = c.id === ans;
        if (ok) good++;
        btns.forEach((b) => { b.disabled = true; if (b.dataset.id === ans) b.classList.add('right'); else if (b.dataset.id === c.id) b.classList.add('wrong'); });
        fill(info, h('span', {}, `${ok ? (kid() ? 'Oui !' : 'Juste.') : 'Pas tout à fait.'} ${why}`), button(q < total - 1 ? 'Suivant' : 'Terminer', () => { q++; if (q < total) next(); else end(); }, { kind: 'main small' }));
      } }, c.face && h('span', { html: face(c.face) }), c.label, c.sub && h('small', {}, c.sub)));
      show(h('h2', {}, ask), h('p', { class: 'note' }, `Question ${q + 1} sur ${total}`), again, h('div', { class: choiceGrid(choices) }, btns), info, reminder(id));
      body.dataset.but = ans; // réponse, lue par les tests
      if (q === 0) speak(ask).then(() => { if (info.isConnected && !info.textContent) listen(); }); else listen();
    };
    const end = () => {
      const n = good === total ? 3 : good >= total - 1 ? 2 : 1;
      const t = kid() ? (n === 3 ? 'Tu sais écouter l’humeur des accords !' : 'Bien écouté ! On recommence ?') : n === 3 ? 'Vous entendez la suite, pas seulement les accords.' : 'Suivez la basse : elle donne la suite avant les accords.';
      delete body.dataset.but;
      show(h('div', { class: 'end' }, stars(n), h('h2', {}, `${good} sur ${total}`), h('p', { class: 'lead' }, t)), h('div', { class: 'row center' }, button('Recommencer', () => quiz(id, ask, make), { kind: 'main' }), h('a', { class: 'btn quiet', href: '#accords', style: 'text-decoration:none' }, kid() ? 'Autres jeux' : 'Autres exercices')));
      recordStars(id, n);
      speak(t);
    };
    next();
  }
  function mood() {
    top('Quelle humeur\u00a0?');
    const CASES = {
      joie: [[[0, 3, 4, 0], [0, 4, 3, 0]], 'Des accords majeurs, et on rentre à la maison.'],
      triste: [[[5, 1, 2, 5], [5, 1, 7, 5]], 'Presque tous les accords sont mineurs.'],
      presse: [[[0, 3, 1, 4], [0, 3, 0, 4]], 'La musique s’arrête avant la maison : on attend la suite.'],
    };
    let order = [];
    quiz('accords/humeur', 'Quelle est l’humeur de cette musique ?', (q) => {
      if (!q) order = shuffle([...Object.keys(CASES), shuffle(Object.keys(CASES))[0]]);
      const a = order[q];
      return { ans: a, choices: [{ id: 'joie', label: 'Joyeux', c: 'n4', face: 'joie' }, { id: 'triste', label: 'Triste', c: 'n9', face: 'triste' }, { id: 'presse', label: 'Suspense', c: 'n0', face: 'presse' }],
        list: CASES[a][0][q % 2], why: CASES[a][1], how: { key: KEYS[q], bpm: a === 'triste' ? 108 : 132, tune: true } };
    });
  }
  function guess() {
    top('Reconnaître une suite');
    const list = ['lumineux', 'nostalgique', 'tendre', 'jazz'], colors = ['n4', 'n9', 'n11', 'n7'];
    let order = [], keys = [];
    quiz('accords/reconnaitre', 'Quelle suite entendez-vous ?', (q) => {
      if (!q) { order = shuffle(list); keys = shuffle(KEYS); }
      const m = MOODS[order[q]];
      return { ans: order[q], choices: list.map((id, i) => ({ id, label: MOODS[id][0], sub: MOODS[id][1].map((c) => CHORDS[c].d).join(' '), c: colors[i] })), list: m[1], why: m[3], how: { key: keys[q] } };
    });
  }
}
