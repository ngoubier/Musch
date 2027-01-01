import { state, kid } from './store.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; // uniquement des SVG écrits dans l'application
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(2)) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

// Remplace le contenu d'un élément en ignorant les parties absentes.
export const fill = (el, ...parts) => el.replaceChildren(...parts.filter(Boolean));

const PATHS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.4"/><circle cx="8" cy="17" r="2.4"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  ear: '<path d="M7 10a5 5 0 0110 0c0 4-4 4.500-4 8a2.700 2.700 0 01-5 1"/><path d="M10 10.500a2 2 0 014 0c0 1.500-1.500 1.700-1.500 3"/>',
  up: '<path d="M4 19L19 5M10 5h9v9"/>',
  down: '<path d="M4 5l15 14M10 19h9v-9"/>',
  piano: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 12v7M15 12v7"/><path d="M7.500 5h3v7h-3zM13.500 5h3v7h-3z" fill="currentColor"/>',
  drum: '<ellipse cx="12" cy="10" rx="8.500" ry="3.500"/><path d="M3.500 10v6c0 2 3.800 3.500 8.500 3.500s8.500-1.500 8.500-3.500v-6M5 2.500l6 6.500M19 2.500L13 9"/>',
  cymbal: '<ellipse cx="12" cy="9" rx="9.500" ry="2.600"/><path d="M12 3v18M8 21h8"/>',
  clap: '<path d="M8 20c-3-2-4.500-5-3-8l3.500-6.500M12 21c4 0 7-2.500 7-6.500V7M8.500 11L12 5M12 12l2.500-5M16 12V7"/>',
  rhythm: '<ellipse cx="6.500" cy="17.500" rx="3" ry="2.300" fill="currentColor"/><ellipse cx="17" cy="16" rx="3" ry="2.300" fill="currentColor"/><path d="M9.300 17V5.500L19.800 4v12"/>',
  book: '<path d="M12 6.500C10 4.800 7 4 3.500 4v14c3.500 0 6.500.800 8.500 2.500 2-1.700 5-2.500 8.500-2.500V4C17 4 14 4.800 12 6.500zM12 6.500v14"/>',
  staff: '<path d="M3 6h18M3 10h18M3 14h18M3 18h18"/><ellipse cx="14" cy="14" rx="3" ry="2.300" fill="currentColor"/><path d="M16.800 13.500V4"/>',
  star: '<path d="M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z"/>',
  voice: '<path d="M4 10v4h3.500L13 18.500v-13L7.500 10zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3M8.500 21h7"/>',
  wave: '<path d="M2 12c2.500-10 5.500-10 8 0s5.500 10 8 0q1.500-6 4-7"/>',
  baton: '<path d="M6 18L19 5"/><circle cx="5.500" cy="18.500" r="2.500" fill="currentColor"/><path d="M13 19.500c4 0 7-3 7-7M4.500 11c0-4 3-7 7-7"/>',
  blocks: '<path d="M3 20h18"/><rect x="4" y="13" width="4" height="4" rx="1" fill="currentColor"/><rect x="10" y="9" width="4" height="8" rx="1" fill="currentColor"/><rect x="16" y="4" width="4" height="13" rx="1" fill="currentColor"/>',
  tower: '<rect x="6" y="16.500" width="12" height="4" rx="1" fill="currentColor"/><rect x="6" y="11" width="12" height="4" rx="1" fill="currentColor"/><rect x="6" y="5.500" width="12" height="4" rx="1"/><path d="M12 1v3.500M10.200 2.700h3.600"/>',
  pen: '<path d="M4 20l1.200-4.800L16.500 4a2.300 2.300 0 013.400 3.400L8.800 18.800zM14 6.500l3.500 3.500"/><path d="M13 20h7"/>',
  chain: '<circle cx="6" cy="17" r="3.500" fill="currentColor"/><circle cx="18" cy="17" r="3.500"/><circle cx="12" cy="6" r="3.500"/><path d="M7.800 13.800l2.500-4.600M13.700 9.200l2.500 4.600M9.500 17h5"/>',
  medal: '<circle cx="12" cy="15" r="5.500"/><path d="M9 10L6 3h4l2 4 2-4h4l-3 7"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  bulb: '<path d="M9 18h6M10 21h4M8.500 15c-2-1.500-3-3.300-3-5.500a6.500 6.500 0 0113 0c0 2.200-1 4-3 5.500z"/><path d="M12 6v5M9.800 8.500h4.400"/>',
  record: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500" fill="currentColor"/>',
  guitar: '<path d="M20 2.500l1.500 1.500-9 9"/><path d="M13 9.500c-2.500-2-5-1-5.500 1-.300 1.500-1 1.800-2.500 2-2.500.500-3.500 3.500-1.500 6.500s5.500 3.500 7 1.500c1-1.200.800-2.500 2-3 2.300-.8 3-3.500 1.300-5.700z"/><circle cx="8.500" cy="15.500" r="1.700" fill="currentColor"/>',
  bass: '<path d="M5 2v20M10 2v20M15 2v20M20 2v20M3 8h19M3 16h19"/><circle cx="10" cy="12" r="2.600" fill="currentColor"/>',
  hand: '<path d="M8 12V5.500a1.500 1.500 0 013 0V11V4a1.500 1.500 0 013 0v7V6a1.500 1.500 0 013 0v8c0 4-2 7-5.500 7-3 0-4.500-1.500-6-4.500L4 13c1.500-1.500 3-.5 4 1z"/>',
};
export const icon = (name, cls = '') =>
  h('span', { class: `icon ${cls}`, 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name]}</svg>` });

export const stars = (n) =>
  h('span', { class: 'stars', role: 'img', 'aria-label': `${n} étoile${n > 1 ? 's' : ''} sur 3` },
    [1, 2, 3].map((i) => icon('star', i <= n ? 'on' : '')));

export const button = (label, onclick, { kind = '', ic = null, ...rest } = {}) =>
  h('button', { type: 'button', class: `btn ${kind}`, onclick, ...rest }, ic && icon(ic), h('span', {}, label));

// Bouton ajouté à la barre de certains écrans, choisi par app.js.
let extra = () => null;
export const onHeader = (f) => { extra = f; };

// back vaut null sur les quatre écrans des onglets.
export const header = (title, back = '#jouer') =>
  h('header', { class: `bar${back === null ? ' tabbar' : ''}` },
    back !== null && h('a', { class: 'iconbtn', href: back, 'aria-label': 'Retour' }, icon('back')),
    h('h1', {}, title),
    back !== null && extra(),
    h('a', { class: 'iconbtn', href: '#reglages', 'aria-label': 'Réglages' }, icon('gear')));

export const tabs = (active) =>
  h('nav', { class: 'tabs', 'aria-label': 'Parties de l’application' },
    [['', 'Accueil', 'home'], ['jouer', kid() ? 'Jouer' : 'S’entraîner', 'rhythm'], ['lecons', 'Leçons', 'book'], ['badges', kid() ? 'Médailles' : 'Badges', 'medal']].map(([id, nom, ic]) =>
      h('a', { href: `#${id}`, 'aria-current': id === active ? 'page' : null }, icon(ic), nom)));

// Exercice -> leçon qui l'explique.
export const LESSON_OF = {
  'oreille/monte': 'grave-aigu', 'oreille/nuances': 'fort-doux', 'oreille/durees': 'long-court', 'oreille/humeur': 'joyeux-triste', 'oreille/couleurs': 'couleurs',
  'rythme/pas': 'battement', 'rythme/cours': 'marche-cours', 'rythme/chut': 'silence', 'rythme/courschut': 'signes-silence', 'rythme/melange': 'marche-cours',
  'lecture/couleurs': 'couleurs', 'lecture/portee': 'portee',
  'rythme/noires': 'pulsation', 'rythme/croches': 'figures', 'rythme/contretemps': 'syncope', 'rythme/doubles': 'figures', 'rythme/tout': 'syncope', 'rythme/silences': 'silences', 'rythme/syncopes': 'syncope',
  'lecture/premiere': 'petite-partition', 'lecture/partition': 'partition', 'lecture/intervalles': 'intervalle-portee',
  'oreille/sauts': 'pas-sauts',
  'lecture/cle': 'cle-de-sol', 'lecture/cle2': 'cle-de-sol', 'lecture/alterations': 'alterations',
  'oreille/int1': 'intervalle', 'oreille/int2': 'intervalles-noms', 'oreille/gammes': 'gamme-majeure',
  'oreille/acc1': 'majeur-mineur', 'oreille/renv': 'renversements', 'oreille/cadences': 'cadence',
  'chant/sirene': 'respire-chante', 'chant/attrape': 'respire-chante', 'chant/perroquet': 'respire-chante',
  'chant/voix': 'attaquer-juste', 'chant/tenue': 'attaquer-juste', 'chant/phrase': 'attaquer-juste', 'chant/interv': 'intervalle',
  'orchestre/dirige': 'melodie-basse', 'orchestre/qui': 'familles', 'orchestre/melodie': 'roles', 'orchestre/porte': 'timbres',
  'arrangement/train': 'peu-beaucoup', 'arrangement/air': 'meme-air', 'arrangement/chanson': 'couches', 'arrangement/change': 'reharmoniser',
  'accords/chemin': 'maison', 'accords/humeur': 'humeurs', 'accords/suite': 'fonctions', 'accords/reconnaitre': 'emotions',
  'enrichis/tour': 'etages', 'enrichis/devine': 'serrer-etirer', 'enrichis/decouvrir': 'diminue-augmente', 'enrichis/oreille3': 'diminue-augmente', 'enrichis/oreille7': 'septiemes', 'enrichis/oreille9': 'neuviemes', 'enrichis/suite': 'neuviemes',
  'rythme/valse': 'trois-temps', 'rythme/triolets': 'triolets', 'rythme/sixhuit': 'six-huit', 'lecture/fa': 'cle-de-fa', 'lecture/armures': 'armures', 'oreille/gammes2': 'gammes-mineures', 'improviser/libre': 'cinq-notes', 'improviser/question': 'phrases',
  'guitare/libre': 'manche', 'guitare/accords': 'premiers-accords', 'guitare/suite1': 'changer-accord', 'guitare/suite2': 'changer-accord', 'basse/notes': 'manche', 'basse/suite1': 'basse-batterie', 'basse/suite2': 'basse-batterie',
  'composer/chanson': 'question-reponse', 'composer/theme': 'motif',
  'son/voix': 'rond-piquant', 'son/modele': 'filtre', 'son/modele2': 'mouvement',
};
// Une seule colonne quand les réponses sont longues ou dessinées.
export const choiceGrid = (choices) => `choices k${choices.length}${choices.some((c) => c.score || c.draw || (choices.length > 2 && (c.label || '').split(/[ -]/).some((w) => w.length > 10))) ? ' col' : ''}`;
let hasLesson = (id) => !!id;
export const onReminder = (f) => { hasLesson = f; };
export const reminder = (exo) => hasLesson(LESSON_OF[exo]) && h('a', { class: 'btn quiet small rappel', href: `#lecons/${LESSON_OF[exo]}` }, kid() ? 'Revoir la leçon' : 'Rappel');

// Effacement : la question pour les grands dès qu'un enfant joue sur l'appareil, sinon une confirmation.
export function eraser(label, ask, children, then, kind) {
  const box = h('div'), b = button(label, () => {
    if (children()) { gate(box, then, ask); return; }
    fill(box, h('div', { class: 'gate' }, h('strong', {}, ask), h('div', { class: 'row' }, button('Effacer', then, { kind: 'small' }), button('Annuler', () => { box.replaceChildren(); b.focus(); }, { kind: 'small quiet' }))));
    box.querySelector('button').focus();
  }, { kind });
  return [b, box];
}

// Petite question qui arrête les plus jeunes avant de sortir de l'application.
export function gate(box, then, title = null) {
  const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
  const input = h('input', { type: 'text', inputmode: 'numeric', maxlength: 3, autocomplete: 'off', 'aria-label': `${a} fois ${b}` });
  const go = () => { if (Number(input.value) === a * b) { box.replaceChildren(); then(); } else { input.value = ''; input.placeholder = 'Non'; input.focus(); } };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  fill(box, h('div', { class: 'gate' }, title && h('strong', {}, title), h('strong', {}, `Pour les grands : ${a} × ${b} ?`), h('div', { class: 'row' }, input, button('Valider', go, { kind: 'small' }), button('Annuler', () => box.replaceChildren(), { kind: 'small quiet' }))));
  input.focus();
}

/* Consignes parlées, en mode enfant. */
export function speak(text) {
  hush();
  if (!kid() || !state.voice || !window.speechSynthesis) return Promise.resolve();
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = 0.95;
    const v = speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-').startsWith('fr'));
    if (v) u.voice = v;
    u.onend = u.onerror = () => done();
    setTimeout(done, 1200 + text.length * 75); // certains téléphones n'annoncent jamais la fin
    speechSynthesis.speak(u);
  });
}
export function hush() { try { window.speechSynthesis?.cancel(); } catch { /* absent */ } }
