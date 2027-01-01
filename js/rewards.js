// Règles du jeu : points, missions du jour, badges, records. Rien ne se perd jamais.
import { h, header, tabs, icon } from './ui.js';
import { state, save, kid, starsFor, onResult } from './store.js';

export const STEP = { enfant: 50, adulte: 200 };
export const MEMBERS = { enfant: 10, adulte: 11 }; // un par leçon, jusqu'au complet
const RANKS = ['Débutant', 'Apprenti', 'Choriste', 'Accompagnateur', 'Soliste', 'Arrangeur', 'Chef d’orchestre'];
const WEEK_GOAL = 4;

const blank = () => ({ pts: 0, jours: {}, joue: {}, records: {}, vus: [], bonus: '' });
export function game() {
  state.jeu ||= {};
  return (state.jeu[state.mode] ||= blank());
}
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => dayKey(new Date());
// La séance guidée suit chaque résultat.
let follow = () => {};
export const onGain = (f) => { follow = f; };

export const lessonsDone = () => Object.entries(state.best).filter(([k, v]) => v && k.startsWith(`${state.mode}/lecons/`)).length;
export const members = () => Math.min(MEMBERS[state.mode], lessonsDone());

/* ---------- Missions ---------- */
const PRACTICE = {
  enfant: [['oreille', 'Un jeu d’oreille'], ['rythme', 'Tape un rythme'], ['piano', 'Joue une chanson'], ['lecture', 'Lis des notes'], ['son', 'Invente une voix'], ['orchestre', 'Dirige l’orchestre'], ['arrangement', 'Conduis le train'], ['accords', 'Suis les accords'], ['composer', 'Invente un air'], ['enrichis', 'Bâtis une tour']],
  adulte: [['oreille', 'Oreille'], ['rythme', 'Rythme'], ['lecture', 'Lecture'], ['piano', 'Un morceau'], ['son', 'Sculpter un son'], ['orchestre', 'Orchestrer'], ['arrangement', 'Arranger'], ['accords', 'Une suite d’accords'], ['composer', 'Quelques mesures à vous'], ['enrichis', 'Accords enrichis']],
};
export function missions(next = true) {
  const list = PRACTICE[state.mode];
  const now = new Date();
  const [id, text] = list[Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5) % list.length];
  const done = game().jours[today()] || {};
  return [
    { id, text, href: `#${id}` },
    { id: 'lecons', text: next ? 'Une leçon' : 'Revoir une leçon' },
    { id: 'defi', text: kid() ? 'Le défi' : 'Défi, 45 s', href: '#defi' },
  ].map((m) => ({ ...m, done: !!done[m.id] }));
}

export function week() {
  const d = new Date();
  const now = (d.getDay() + 6) % 7;
  const days = Array.from({ length: 7 }, (_, i) => dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - now + i)));
  return { days: days.map((k) => !!game().jours[k]), now, goal: WEEK_GOAL };
}

/* ---------- Badges ---------- */
const best = (id) => starsFor(id) === 3;
const record = (k) => game().records[k];
const BADGES = {
  enfant: [
    ['Oreille d’or', '5 parties d’oreille', 'n4', () => (game().joue.oreille || 0) >= 5],
    ['Cœur régulier', 'Une partie de rythme à 3 étoiles', 'n0', () => ['pas', 'chut', 'cours', 'courschut', 'melange'].some((x) => best(`rythme/${x}`))],
    ['Pianiste', 'Trois chansons jouées', 'n9', () => Object.keys(state.best).filter((k) => k.startsWith('enfant/piano/')).length >= 3],
    ['Rossignol', 'Attrape la note à 3 étoiles', 'n7', () => best('chant/attrape')],
    ['Lecteur', 'Lire do, ré, mi, fa, sol sans faute', 'n2', () => best('lecture/portee')],
    ['Inventeur', '5 créatures gardées', 'n5', () => state.sons.length >= 5],
    ['Détective', 'Une voix retrouvée du premier coup', 'n0', () => best('son/voix')],
    ['Petit chef', 'Reconnaître 4 instruments sans faute', 'n4', () => best('orchestre/qui')],
    ['Chef de train', 'Un wagon bleu plein de surprises', 'n9', () => best('arrangement/train')],
    ['Magicien des accords', 'Quatre humeurs reconnues sans faute', 'n7', () => best('accords/humeur')],
    ['Architecte', 'Quatre tours reconnues sans faute', 'n5', () => best('enrichis/devine')],
    ['Compositeur', 'Trois chansons inventées', 'n2', () => best('composer/chanson')],
    ['Guitariste', 'Une chanson à la guitare, 3 étoiles', 'n0', () => best('guitare/suite1')],
    ['Régulier', 'Cinq séances terminées', 'n4', () => (game().joue.seance || 0) >= 5],
    ['Grand orchestre', 'Inviter les 10 musiciens', 'n11', () => members() === MEMBERS.enfant],
  ],
  adulte: [
    ['Métronome humain', 'Moins de 20 ms d’écart moyen', 'n7', () => record('rythme') < 20],
    ['Oreille fine', 'Sept intervalles sans faute', 'n9', () => best('oreille/int2')],
    ['Lecture à vue', 'Moins de 2 secondes par note, sans faute', 'n4', () => record('lecture') < 2],
    ['Interprète', 'Un morceau en rythme à 3 étoiles', 'n2', () => Object.entries(state.best).some(([k, v]) => v === 3 && k.startsWith('adulte/piano/'))],
    ['Voix posée', 'Moins de 20 cents d’écart', 'n0', () => record('chant') < 20],
    ['Harmoniste', 'Les cadences reconnues sans faute', 'n11', () => best('oreille/cadences')],
    ['Sculpteur', 'Un son retrouvé du premier coup', 'n5', () => best('son/modele') || best('son/modele2')],
    ['Banque complète', '5 sons à vous', 'n4', () => state.sons.length >= 5],
    ['Orchestrateur', 'Un orchestre équilibré, avec une doublure', 'n7', () => best('orchestre/melodie')],
    ['Conteur', 'Une chanson qui grandit, contraste, puis se pose', 'n0', () => best('arrangement/chanson')],
    ['Oreille harmonique', 'Quatre suites reconnues sans faute', 'n9', () => best('accords/reconnaitre')],
    ['Coloriste', 'Les septièmes reconnues sans faute', 'n2', () => best('enrichis/oreille7')],
    ['Mélodiste', 'Un thème de huit mesures qui se tient', 'n5', () => best('composer/theme')],
    ['Rythmique', 'Une suite de guitare à 3 étoiles', 'n0', () => best('guitare/suite1') || best('guitare/suite2')],
    ['Section rythmique', 'Une ligne de basse à 3 étoiles', 'n7', () => best('basse/suite1') || best('basse/suite2')],
    ['Assidu', 'Cinq séances guidées terminées', 'n9', () => (game().joue.seance || 0) >= 5],
    ['Morceau complet', 'Les 11 pistes réunies', 'n2', () => members() === MEMBERS.adulte],
  ],
};
// Nom, unité, sens : -1 quand le plus petit est le meilleur.
const RECORDS = {
  defi: ['Défi du jour', (v) => `${v} points`, 1],
  rythme: ['Écart moyen au rythme', (v) => `${v} ms`, -1],
  lecture: ['Lecture d’une note', (v) => `${String(v).replace('.', ',')} s`, -1],
  chant: ['Écart moyen au chant', (v) => `${v} cents`, -1],
};

/* ---------- Gains ---------- */
const say = (n) => (kid() ? `+\u00a0${n}\u00a0étoile${n > 1 ? 's' : ''}` : `+\u00a0${n}\u00a0points`);

// mesure : valeur à garder comme record. pts : gain imposé, pour le défi.
onResult(({ id, n, mesure, pts }) => {
  const g = game();
  const what = id.split('/')[0];
  const before = Math.floor(g.pts / STEP[state.mode]);
  const gain = pts ?? (what === 'lecons' ? (kid() ? 6 : 60) : kid() ? 1 + 2 * n : 10 + 20 * n);
  g.pts += gain;
  const lines = [say(gain)];

  const t = today();
  (g.jours[t] ||= {})[what] = 1;
  for (const k of Object.keys(g.jours).sort().slice(0, -30)) delete g.jours[k];
  g.joue[what] = (g.joue[what] || 0) + 1;
  if (mesure !== undefined && mesure !== null) {
    const old = g.records[what];
    if (old === undefined || (mesure - old) * RECORDS[what][2] > 0) { g.records[what] = mesure; if (old !== undefined && !kid()) lines.push('Nouveau record'); }
  }
  if (g.bonus !== t && missions().every((m) => m.done)) {
    g.bonus = t;
    g.pts += kid() ? 10 : 50;
    lines.push(`Missions du jour terminées, ${say(kid() ? 10 : 50)}`);
  }
  const after = Math.floor(g.pts / STEP[state.mode]);
  if (after > before && (kid() ? after <= MEMBERS.enfant : after < RANKS.length)) lines.push(kid() ? 'Nouveau costume !' : `Nouveau rang : ${RANKS[after]}`);
  for (const [nom, , , won] of BADGES[state.mode]) if (won() && !g.vus.includes(nom)) { g.vus.push(nom); lines.push(`${kid() ? 'Médaille' : 'Badge'} : ${nom}`); }
  save();
  toast(lines);
  follow(id);
});

let timer = 0;
function toast(lines) {
  document.querySelector('.toast')?.remove();
  clearTimeout(timer);
  const t = h('div', { class: 'toast', role: 'status' }, lines.map((l, i) => h(i ? 'span' : 'strong', {}, l)));
  document.body.append(t);
  timer = setTimeout(() => t.remove(), 2200 + lines.length * 900);
}

function level() {
  const { pts } = game();
  const step = STEP[state.mode];
  const n = Math.floor(pts / step);
  const left = step - (pts % step);
  const top = n >= (kid() ? MEMBERS.enfant : RANKS.length - 1);
  return h('div', { class: 'lvl' },
    h('strong', {}, kid() ? `${pts} étoile${pts > 1 ? 's' : ''}` : `Niveau ${Math.min(n + 1, RANKS.length)}, ${RANKS[Math.min(n, RANKS.length - 1)]}`),
    h('span', { class: 'note' }, top ? (kid() ? 'Tous les costumes sont gagnés !' : `${pts} points`) : kid() ? `Encore ${left} pour le prochain costume` : `${pts} points, encore ${left} avant ${RANKS[n + 1]}`),
    h('div', { class: 'meter' }, h('b', { style: `width:${top ? 100 : ((pts % step) / step) * 100}%` })));
}
function weekRow() {
  const { days, now, goal } = week();
  const n = days.filter(Boolean).length;
  return h('section', {}, h('div', { class: 'row' }, h('strong', { class: 'grow' }, 'Cette semaine'), h('span', { class: 'note' }, `${n} jour${n > 1 ? 's' : ''} sur ${goal} visés`)),
    h('div', { class: 'week', role: 'img', 'aria-label': `${n} jours d’entraînement cette semaine` }, days.map((d, i) => h('div', { class: `${d ? 'on' : ''}${i === now ? ' now' : ''}` }, h('b'), 'LMMJVSD'[i]))));
}

// Les trois missions : sur l'accueil de l'enfant, avec les badges pour l'adulte.
export function missionList(next) {
  const list = missions(!!next);
  return h('section', { class: 'missions' }, h('div', { class: 'head3' }, h('h2', {}, kid() ? 'Tes missions' : 'Aujourd’hui'), h('span', { class: 'note' }, `${list.filter((m) => m.done).length} sur 3`)),
    h('div', { class: 'tri' }, list.map((m) => h('a', { class: m.done ? 'ok' : '', href: m.href || (next ? `#lecons/${next.id}` : '#lecons'), 'aria-label': `${m.text}${m.done ? ', fait' : ''}` }, h('i', {}, m.done && icon('check')), m.text))));
}

export function awardsScreen(root, next) {
  const g = game();
  const kept = Object.entries(RECORDS).filter(([k]) => g.records[k] !== undefined);
  root.append(header(kid() ? 'Mes médailles' : 'Badges et records', null), h('div', { class: 'game' },
    level(), !kid() && weekRow(), !kid() && missionList(next),
    h('p', { class: 'lead' }, kid() ? 'Une médaille pour chaque chose que tu sais faire.' : 'Chaque badge correspond à une compétence mesurée, pas à du temps passé.'),
    h('div', { class: 'badges' }, BADGES[state.mode].map(([nom, desc, c, won]) => { const ok = won(); return h('div', { class: `badge ${ok ? `got ${c}` : ''}` }, h('strong', {}, nom), h('span', {}, `${ok ? 'Gagné. ' : ''}${desc}`)); })),
    !kid() && h('h2', {}, 'Vos records'),
    !kid() && (kept.length ? h('div', { class: 'facts' }, kept.map(([k, [nom, unit]]) => h('p', {}, h('strong', {}, nom), h('span', {}, unit(g.records[k])))))
      : h('p', { class: 'note' }, 'Ils apparaîtront après vos premiers exercices.'))), tabs('badges'));
}
