// Morceaux à jouer au piano. Mélodies comparées à des partitions libres : Mutopia (menuet, Élise), Wikipédia (canon), recueils de chansons.
/* ---------- Morceaux du domaine public ----------
   C5:1.5/3 = do aigu, un temps et demi, troisième doigt. | sépare les mesures, // les phrases, r est un silence. */
const LETTER = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 }, SEMI = [0, 2, 4, 5, 7, 9, 11];
const CHORD = { C: [48, 55, 60, 64], G: [43, 55, 59, 62], F: [41, 57, 60, 65], Am: [45, 57, 60, 64], Dm: [38, 57, 62, 65], Em: [40, 55, 59, 64], E: [40, 56, 59, 64], D: [38, 54, 57, 62] };
function song(id, titre, info, niveau, o, text, chords) {
  const s = { id, titre, info, niveau, beats: 4, unit: 1, group: 1, bpm: 96, pick: 0, sig: [4, 4], ...o, notes: [], phrases: [], left: [] };
  let at = -s.pick, from = at;
  for (const k of text.trim().split(/\s+/)) {
    if (k === '|') { const q = ((at % s.beats) + s.beats) % s.beats; if (Math.min(q, s.beats - q) > .01) throw new Error(`${titre} : mesure fausse avant ${at}`); continue; }
    if (k === '//') { s.phrases.push([from, at]); from = at; continue; }
    const [, l, sh, oct, dur, finger] = k.match(/^([A-Gr])(#?)(\d?)(?::([\d.]+))?(?:\/(\d))?$/), n = { at, dur: Number(dur || 1), rest: l === 'r', finger };
    if (!n.rest) { n.d = LETTER[l] + 7 * (Number(oct || 4) - 4); n.sharp = !!sh; n.m = 12 * (Number(oct || 4) + 1) + SEMI[LETTER[l]] + (sh ? 1 : 0); if (s.five && n.m >= 60 && n.m <= 67) n.finger = n.d + 1; }
    s.notes.push(n); at += n.dur;
  }
  s.phrases.push([from, at]); s.bars = Math.ceil(at / s.beats - .01);
  if (s.five) s.hand = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 };
  if (typeof chords === 'string') chords.split('|').forEach((bar, b) => { const list = bar.trim().split(/\s+/), len = s.beats / list.length; list.forEach((c, i) => { const [bass, ...rest] = CHORD[c], t = b * s.beats + i * len; if (t >= at) return; s.left.push({ at: t, m: bass, dur: len, v: .4 }); rest.forEach((m) => s.left.push({ at: t + (len > 1.5 ? 1 : 0), m: m - (m > 62 ? 12 : 0), dur: len - (len > 1.5 ? 1 : 0), v: .2 })); }); });
  else s.left = chords;
  return s;
}
const LUNE = 'C C C D | E:2 D:2 | C E D D | C:4', ODE = 'E E F G | G F E D | C C D E', TWINKLE = 'C/1 C/1 G/4 G/4 | A/5 A/5 G:2/4';
const T = {
  lune: ['clair-de-lune', 'Au clair de la lune', LUNE + ' // ' + LUNE, 'C | C G | C G | C | C | C G | C G | C'],
  luneAll: ['clair-de-lune', 'Au clair de la lune', `${LUNE} // ${LUNE} // D D D D | A3:2 A3:2 | D C B3 A3 | G3:4 // ${LUNE}`, 'C | C G | C G | C | C | C G | C G | C | G | Dm | G | G | C | C G | C G | C'],
  tabac: ['tabac', 'J’ai du bon tabac', 'C D E C | D:2 D E | F:2 F:2 | E:2 E:2 // C D E C | D:2 D E | F:2 G:2 | C:4', 'C | G | G | C | C | G | F G | C'],
  ode: ['ode-joie', 'Ode à la joie', `${ODE} | E:1.5 D:.5 D:2 // ${ODE} | D:1.5 C:.5 C:2`, 'C | G | C | C G | C | G | C | G C'],
  odeAll: ['ode-joie', 'Ode à la joie', `${ODE} | E:1.5 D:.5 D:2 // ${ODE} | D:1.5 C:.5 C:2 // D D E C | D E:.5 F:.5 E C | D E:.5 F:.5 E D | C D G3:2 // ${ODE} | D:1.5 C:.5 C:2`, 'C | G | C | C G | C | G | C | G C | G C | G C | G Am | Am G | C | G | C | G C'],
  jingle: ['jingle', 'Jingle Bells', 'E E E:2 | E E E:2 | E G C:1.5 D:.5 | E:4 // F F F:1.5 F:.5 | F E E E:.5 E:.5 | E D D E | D:2 G:2 // E E E:2 | E E E:2 | E G C:1.5 D:.5 | E:4 // F F F:1.5 F:.5 | F E E E:.5 E:.5 | G G F D | C:4', 'C | C | C | C | F | C | G | G | C | C | C | C | F | C | G | C'],
  largo: ['largo', 'Largo du Nouveau Monde', 'E:1.5 G:.5 G:2 | E:1.5 D:.5 C:2 | D E G:1.5 E:.5 | D:4 // E:1.5 G:.5 G:2 | E:1.5 D:.5 C:2 | D E D:1.5 C:.5 | C:4', 'C | C | G C | G | C | C | G | C'],
  maman: ['maman', 'Ah ! vous dirai-je, maman', `${TWINKLE} | F/4 F/4 E/3 E/3 | D/2 D/2 C:2/1 // G/5 G/5 F/4 F/4 | E/3 E/3 D:2/2 | G/5 G/5 F/4 F/4 | E/3 E/3 D:2/2 // ${TWINKLE} | F/4 F/4 E/3 E/3 | D/2 D/2 C:2/1`, 'C | F C | F C | G C | C G | C G | C G | C G | C | F C | F C | G C'],
  jacques: ['jacques', 'Frère Jacques', 'C D E C | C D E C // E F G:2 | E F G:2 // G:.5 A:.5 G:.5 F:.5 E C | G:.5 A:.5 G:.5 F:.5 E C // C G3 C:2 | C G3 C:2', 'C | C | C | C | C | C | C G | C G'],
  brahms: ['brahms', 'Berceuse', 'E:.5 E:.5 | G:1.5 E:.5 E | G:2 E:.5 G:.5 | C5 B:1.5 A:.5 | A G // D:.5 E:.5 | F D D:.5 E:.5 | F:2 D:.5 F:.5 | B:.5 A:.5 G B | C5:3', 'C | C | C | G | G | G | G | C'],
  canon: ['canon', 'Canon', 'E5:2 D5:2 | C5:2 B:2 | A:2 G:2 | A:2 B:2 // C5:2 B:2 | A:2 G:2 | F:2 E:2 | F:2 D:2 | C:4', 'C G | Am Em | F C | F G | C G | Am Em | F C | F G | C'],
  green: ['green', 'Greensleeves', 'A | C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B | G:1.5 A:.5 B // C5:2 A | A:1.5 G#:.5 A | B:2 G# | E:2 // A | C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B | G:1.5 A:.5 B // C5:1.5 B:.5 A | G#:1.5 F#:.5 G# | A:3', 'Am | Am | G | G | Am | Am | E | E | Am | Am | G | G | Am | E | Am'],
  menuet: ['menuet', 'Menuet en sol', 'D5/5 G:.5/1 A:.5/2 B:.5/3 C5:.5/4 | D5/5 G/1 G/1 | E5/3 C5:.5/1 D5:.5/2 E5:.5/3 F#5:.5/4 | G5/5 G/1 G/1 // C5/4 D5:.5/5 C5:.5/4 B:.5/3 A:.5/2 | B/3 C5:.5/4 B:.5/3 A:.5/2 G:.5/1 | F#/2 G:.5/1 A:.5/2 B:.5/3 G:.5/1 | A:3/2 // D5/5 G:.5/1 A:.5/2 B:.5/3 C5:.5/4 | D5/5 G/1 G/1 | E5/3 C5:.5/1 D5:.5/2 E5:.5/3 F#5:.5/4 | G5/5 G/1 G/1 // C5/4 D5:.5/5 C5:.5/4 B:.5/3 A:.5/2 | B/3 C5:.5/4 B:.5/3 A:.5/2 G:.5/1 | A/2 B:.5/3 A:.5/2 G:.5/1 F#:.5/2 | G:3/1', 'G | G | C | G | Am | G | D | D | G | G | C | G | Am | G | D | G'],
};
const ELISE = 'E5:.25 D#5:.25 | E5:.25 D#5:.25 E5:.25 B:.25 D5:.25 C5:.25 | A:.5 r:.25 C:.25 E:.25 A:.25 | B:.5 r:.25 E:.25 G#:.25 B:.25 | C5:.5 r:.25 E:.25 // E5:.25 D#5:.25 | E5:.25 D#5:.25 E5:.25 B:.25 D5:.25 C5:.25 | A:.5 r:.25 C:.25 E:.25 A:.25 | B:.5 r:.25 E:.25 C5:.25 B:.25 | A:1.5';
T.elise = ['elise', 'La Lettre à Élise', ELISE, [[1, [45, 52, 57]], [2, [40, 52, 56]], [3, [45, 52, 57]], [5, [45, 52, 57]], [6, [40, 52, 56]], [7, [45, 52, 57]]].flatMap(([b, ms]) => ms.map((m, i) => ({ at: b * 1.5 + i * .25, m, dur: .6, v: .38 })))];
const mk = (k, info, niveau, o = {}) => song(T[k][0], T[k][1], info, niveau, o, T[k][2], T[k][3]);
const F5 = { five: true }, W3 = { beats: 3, sig: [3, 4], pick: 1 };
export const SONGS = {
  enfant: [
    mk('lune', '3 notes', 'Premiers pas', { ...F5, bpm: 88 }), mk('tabac', '5 notes', 'Premiers pas', { ...F5, bpm: 92 }),
    mk('ode', '5 notes, Beethoven', 'Je me lance', { ...F5, bpm: 96 }), mk('largo', '5 notes, Dvořák', 'Je me lance', { ...F5, bpm: 76 }), mk('jingle', '5 notes, Pierpont', 'Je me lance', { ...F5, bpm: 112 }),
    mk('maman', '6 notes', 'Je suis fort', { bpm: 96 }), mk('jacques', 'Une note plus grave', 'Je suis fort', { bpm: 96 }), mk('brahms', 'À trois temps, Brahms', 'Je suis fort', { ...W3, bpm: 76 }),
  ],
  adulte: [
    mk('canon', 'Des blanches seulement, Pachelbel', 'Débuter', { bpm: 72 }), mk('largo', 'Cinq notes, Dvořák', 'Débuter', { ...F5, bpm: 76 }), mk('jingle', 'Cinq notes, noires et croches, Pierpont', 'Débuter', { ...F5, bpm: 120 }),
    mk('luneAll', 'Le pouce descend au sol grave', 'Prendre de l’assurance', { bpm: 104 }), mk('odeAll', 'Avec la partie centrale, Beethoven', 'Prendre de l’assurance', { bpm: 112 }), mk('jacques', 'Des croches qui courent', 'Prendre de l’assurance', { bpm: 112 }),
    mk('brahms', 'À trois temps, avec des sauts, Brahms', 'Aller plus loin', { ...W3, bpm: 84 }), mk('green', 'À trois temps, notes pointées', 'Aller plus loin', { ...W3, bpm: 112 }),
    mk('menuet', 'Passage du pouce, Petzold', 'Se dépasser', { beats: 3, sig: [3, 4], key: 'G', bpm: 104 }), mk('elise', 'Doubles croches, Beethoven', 'Se dépasser', { beats: 1.5, unit: .5, group: 1.5, sig: [3, 8], pick: .5, bpm: 52, px: 150 }),
  ],
};

