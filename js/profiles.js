// Page d'entrée : un clavier à jouer, puis « Qui joue ? ». Et la fiche d'un profil.
import { h, fill, header, button, icon, eraser } from './ui.js';
import { LESSONS } from './lessons.js';
import { state, profiles, pick, addProfile, editProfile, removeProfile, forgetTakes } from './store.js';
import { restoreButton, notice } from './studio.js';
import { dropTakesOf } from './recorder.js';
import { animal, ANIMALS } from './band.js';
import { playNote, loadPiano } from './audio.js';
import { VERSION } from './version.js';

const KID_COLORS = ['n0', 'n2', 'n4', 'n5', 'n7', 'n9', 'n11', 'n0', 'n5', 'n9'];
const ADULT_COLORS = ['n4', 'n7', 'n9', 'n0', 'n11'];
const initial = (nom) => ([...nom.trim()][0] || '?').toUpperCase();
const go = (hash) => { if (location.hash === hash || (!hash && !location.hash)) window.dispatchEvent(new Event('hashchange')); else location.hash = hash; };

export const face = (p, size = '') => {
  const child = p.mode === 'enfant', list = child ? KID_COLORS : ADULT_COLORS;
  return h('span', { class: `face ${size} ${list[p.pic] || list[0]}`, 'aria-hidden': 'true', html: child ? animal(ANIMALS[p.pic] ? p.pic : 0) : null }, !child && initial(p.nom));
};

/* ---------- Clavier d'entrée ---------- */
const NAMES = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si'], SEMI = [0, 2, 4, 5, 7, 9, 11];
// L'Ode à la joie, deux phrases : touche, durée en noires.
const ODE = [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, 0.5], [62, 2], [64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [62, 1.5], [60, 0.5], [60, 2]];
function clavier() {
  const keys = new Map();
  let timers = [];
  const hit = (m, velocity = 0.8) => {
    const el = keys.get(m);
    playNote(m, { duration: 1.4, velocity });
    el.classList.add('hit');
    clearTimeout(el.up);
    el.up = setTimeout(() => el.classList.remove('hit'), 240);
  };
  const key = (m, cls, nom) => {
    const el = h('button', { type: 'button', class: cls, 'aria-label': nom, onpointerdown: () => { stop(); hit(m); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(m); } } }, cls === 'touche' && h('span', {}, nom));
    keys.set(m, el);
    return el;
  };
  // Deux octaves ; la seconde n'apparaît que sur un écran large.
  const row = Array.from({ length: 15 }, (_, i) => {
    const k = i % 7, m = 60 + 12 * Math.floor(i / 7) + SEMI[k];
    return h('div', {}, key(m, 'touche', NAMES[k]), ![2, 6].includes(k) && i < 14 && key(m + 1, 'dieze', `${NAMES[k]} dièse`));
  });
  const label = h('span', {}, 'Écouter');
  const stop = () => { timers.forEach(clearTimeout); timers = []; label.textContent = 'Écouter'; };
  const listen = async () => {
    if (timers.length) { stop(); return; }
    label.textContent = 'Arrêter';
    let at = 60;
    for (const [m, d] of ODE) { timers.push(setTimeout(() => hit(m, 0.65), at)); at += d * 480; }
    timers.push(setTimeout(stop, at));
  };
  return { stop, node: h('div', { class: 'clavier' },
    h('div', { class: 'laque' }, h('h1', {}, 'École de musique'), h('button', { type: 'button', class: 'ecoute', 'aria-label': 'Écouter l’Ode à la joie', onclick: listen }, icon('play'), label)),
    h('div', { class: 'touches', role: 'group', 'aria-label': 'Clavier à jouer' }, row)) };
}

// Présentation, à la première visite seulement.
const GROUPS = [['piano', 'Instruments', 'Piano, guitare, basse, batterie'], ['staff', 'Écoute et lecture', 'Oreille, rythme, lecture, chant'], ['chain', 'Harmonie et création', 'Accords, accords enrichis, composer, improviser, arrangement, orchestre'], ['wave', 'Son', 'Atelier du son, studio d’enregistrement']];
const PLAN = [['Réviser', 1], ['Leçon', 3], ['Exercice', 3], ['Morceau', 3]];
function about(ateliers) {
  const lecons = Object.values(LESSONS).flat().reduce((a, [, ls]) => a + ls.length, 0);
  let from = 0;
  return h('div', { class: 'about' },
    h('section', {}, h('h2', {}, 'Une séance tient en dix minutes'), h('ol', { class: 'dix' }, PLAN.map(([nom, n]) => { const li = h('li', {}, h('strong', {}, nom), h('i', {}, h('b', { style: `margin-left:${from * 10}%;width:${n * 10}%` })), h('span', {}, `${n} min`)); from += n; return li; }))),
    h('section', {}, h('h2', {}, `${lecons} leçons et ${ateliers} ateliers`), h('ul', {}, GROUPS.map(([ic, nom, txt]) => h('li', {}, icon(ic), h('div', {}, h('h3', {}, nom), h('p', {}, txt)))))));
}

const progress = (p) => { const n = Object.entries(p.best || {}).filter(([k, v]) => v && k.startsWith(`${p.mode}/lecons/`)).length; return `${p.mode === 'enfant' ? 'Enfant' : 'Adulte'}, ${n} leçon${n > 1 ? 's' : ''} sur ${LESSONS[p.mode].reduce((a, [, ls]) => a + ls.length, 0)}`; };

export function frontScreen(root, install, ateliers) {
  loadPiano();
  const desk = h('div', { class: 'desk' });
  const more = h('div');
  const foot = (action) => h('div', { class: 'links' }, h('span', {}, `v${VERSION}`), install && h('button', { type: 'button', onclick: install }, 'Installer l’application'), ...[action].flat());
  const paint = (editing) => {
    const list = profiles();
    desk.classList.toggle('new', !list.length);
    if (!list.length) {
      fill(desk, h('h2', {}, 'Apprenez la musique en la jouant'),
        h('div', { class: 'begin' }, h('p', { class: 'lead' }, 'Une courte leçon, puis un exercice et un vrai morceau. Pour les adultes et pour les enfants, sans compte à créer.'),
          h('a', { class: 'btn start', href: '#profil/nouveau' }, 'Commencer'), restoreButton('Reprendre une sauvegarde', (m, ok) => { notice(m); if (ok) paint(false); }, 'quiet')));
      fill(more, about(ateliers), h('div', { class: 'desk end' }, foot(h('span', {}, 'Vos données restent sur cet appareil'))));
      return;
    }
    fill(more);
    fill(desk, h('h2', {}, editing ? 'Quel profil modifier ?' : 'Qui joue ?'),
      h('div', { class: `faces${editing ? ' edit' : ''}` }, list.map((p) => h('button', { type: 'button', onclick: () => { if (editing) go(`#profil/${p.id}`); else { pick(p.id); go(''); } } },
        face(p), h('span', {}, p.nom, h('small', {}, progress(p))), icon(editing ? 'pen' : 'next'))),
      !editing && h('a', { href: '#profil/nouveau' }, h('span', { class: 'face new', 'aria-hidden': 'true' }, '+'), h('span', {}, 'Ajouter un profil', h('small', {}, 'Enfant ou adulte')), icon('next'))),
      foot([list.some((p) => p.mode === 'enfant') && h('a', { href: '#parents' }, 'Espace parents'), h('button', { type: 'button', onclick: () => paint(!editing) }, editing ? 'Terminé' : 'Modifier les profils')]));
  };
  paint(false);
  const c = clavier();
  root.append(h('div', { class: 'front' }, c.node, desk, more));
  return c.stop;
}

export function profileScreen(root, id) {
  const old = profiles().find((p) => p.id === id);
  const d = old ? { nom: old.nom, mode: old.mode, pic: old.pic } : { nom: '', mode: 'enfant', pic: 0 };
  const why = h('p', { class: 'note' });
  const picks = h('div', { class: 'picks', role: 'group', 'aria-label': 'Image' });
  const input = h('input', { type: 'text', maxlength: 14, autocomplete: 'off', 'aria-label': 'Prénom', placeholder: 'Prénom ou surnom', oninput: () => { d.nom = input.value; paint(); }, onkeydown: (e) => { if (e.key === 'Enter' && d.nom.trim()) done(); } });
  input.value = d.nom;
  const modes = ['enfant', 'adulte'].map((m) => h('button', { type: 'button', onclick: () => { if (d.mode !== m) { d.mode = m; d.pic = 0; } paint(); } }, m === 'enfant' ? 'Enfant' : 'Adulte'));
  const ok = button('', () => done(), { kind: 'main go' });
  const done = () => {
    d.nom = d.nom.trim();
    if (old) { editProfile(id, d); go('#joueurs'); } else { addProfile(d); go(''); }
  };
  const paint = () => {
    const child = d.mode === 'enfant';
    document.body.className = `${d.mode} s-profil`;
    modes.forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0) === child)));
    why.textContent = child ? 'De 6 à 11 ans : couleurs, consignes lues à voix haute, orchestre d’animaux.' : 'Notation, intervalles, accords et mesures précises.';
    const list = child ? KID_COLORS : ADULT_COLORS;
    fill(picks, ...list.map((c, i) => h('button', { type: 'button', class: c, 'aria-label': child ? ANIMALS[i] : `Couleur ${i + 1}`, 'aria-pressed': String(d.pic === i), onclick: () => { d.pic = i; paint(); } },
      child ? h('span', { html: animal(i) }) : initial(d.nom))));
    ok.disabled = !d.nom.trim();
    ok.lastChild.textContent = !d.nom.trim() ? 'Écrivez un prénom' : old ? 'Enregistrer' : `C’est parti, ${d.nom.trim()} !`;
  };
  const erase = old && eraser('Supprimer ce profil', `Effacer ${old.nom} et toute sa progression ?`, () => profiles().some((p) => p.mode === 'enfant'), () => {
    const mine = state.id === id, undo = removeProfile(id);
    const forget = () => forgetTakes(dropTakesOf).catch(() => { /* rien d'enregistré */ });
    // Après l'écran des joueurs, qui retire les messages.
    window.addEventListener('hashchange', () => notice(`Profil effacé : ${old.nom}`, ['Annuler', () => { undo(); if (mine && !state.id) pick(id); go('#joueurs'); }], { ms: 12000, gone: forget }), { once: true });
    go('#joueurs');
  }, 'quiet warn');
  root.append(header(old ? 'Modifier le profil' : 'Nouveau profil', '#joueurs'), h('div', { class: 'game' },
    h('div', { class: 'field' }, h('strong', {}, 'Prénom'), input),
    h('div', { class: 'field' }, h('strong', {}, 'Mode'), h('div', { class: 'switch' }, modes), why),
    h('div', { class: 'field' }, h('strong', {}, 'Image'), picks), ok, ...(erase || [])));
  root.querySelector('.bar a[href="#reglages"]')?.remove();
  paint();
}
