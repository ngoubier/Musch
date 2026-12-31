import { h, header, button, icon, hush } from './ui.js';
import { state, save, reset, kid } from './store.js';
import { audio, latencyMs, loadPiano } from './audio.js';
import { pianoScreen, drumScreen } from './piano.js';
import { earScreen } from './ear.js';
import { rhythmScreen } from './rhythm.js';
import { readingScreen } from './reading.js';
import { singingScreen } from './singing.js';
import { lessonsScreen, lessonProgress } from './lessons.js';
import { stage, stopBand, costumeOwner } from './band.js';
import { challengeScreen } from './challenge.js';
import { awardsScreen, game, missions, week, STEP, RANKS } from './rewards.js';
import { calibrationPanel } from './calibration.js';
import { VERSION } from './version.js';

const app = document.getElementById('app');
let leave = null;
let installPrompt = null;

function setMode(mode) {
  save({ mode });
  if (location.hash && location.hash !== '#') location.hash = ''; else route();
}

function welcome(root) {
  root.append(h('div', { class: 'welcome' },
    h('h1', {}, 'École de musique'),
    h('p', { class: 'lead' }, 'Qui joue aujourd’hui ?'),
    h('div', { class: 'modes' },
      h('button', { type: 'button', class: 'mode kid', onclick: () => setMode('enfant') }, h('strong', {}, 'Enfant'), h('span', {}, 'De 6 à 11 ans. Couleurs, voix et mini-jeux.')),
      h('button', { type: 'button', class: 'mode adult', onclick: () => setMode('adulte') }, h('strong', {}, 'Adulte'), h('span', {}, 'Notation, intervalles, accords et mesure précise.')))));
}

const TILES = [
  ['piano', 'Piano', 'piano', 'Jeu libre ou guidé'],
  ['batterie', 'Batterie', 'drum', 'Pads et métronome'],
  ['oreille', 'Oreille', 'ear', 'Reconnaître les sons'],
  ['rythme', 'Rythme', 'rhythm', 'Écouter, puis frapper'],
  ['lecture', 'Lecture', 'staff', 'Lire la portée'],
  ['chant', 'Chant', 'mic', 'Chanter juste, au micro'],
];
const KID_TEXT = { piano: 'Joue des chansons', batterie: 'Tape fort !', oreille: 'Devine le son', rythme: 'Tape pareil', lecture: 'Lis les notes', chant: 'Chante au micro' };

function home(root) {
  const count = (id) => Object.entries(state.best).filter(([k]) => k.startsWith(`${state.mode}/${id}/`)).reduce((a, [, v]) => a + v, 0);
  root.append(h('div', { class: 'home' },
    h('header', { class: 'top' },
      h('h1', {}, 'École de musique'),
      h('a', { class: 'iconbtn', href: '#reglages', 'aria-label': 'Réglages' }, icon('gear'))),
    h('div', { class: 'switch', role: 'group', 'aria-label': 'Mode' }, ['enfant', 'adulte'].map((m) =>
      h('button', { type: 'button', 'aria-pressed': String(state.mode === m), onclick: () => setMode(m) }, m === 'enfant' ? 'Enfant' : 'Adulte'))),
    h('div', { class: 'today' }, h('div', {}, stage(), level()), h('div', {}, missionList(), !kid() && weekRow())),
    h('h2', {}, kid() ? 'Je m’entraîne' : 'S’entraîner'),
    h('nav', { class: 'tiles' }, lessonTile(), TILES.map(([id, nom, ic, txt]) => {
      const n = count(id);
      return h('a', { class: `tile t-${id}`, href: `#${id}` }, icon(ic), h('strong', {}, nom), h('span', {}, kid() ? KID_TEXT[id] : txt),
        n > 0 && h('em', { 'aria-label': `${n} étoiles gagnées` }, icon('star', 'on'), n));
    })),
    h('a', { class: 'btn quiet', href: '#badges', style: 'text-decoration:none' }, icon('medal'), kid() ? 'Mes médailles' : 'Badges et records'),
    installPrompt && button('Installer l’application', install, { kind: 'main install' }),
    h('p', { class: 'version' }, `v${VERSION}`)));
  return stopBand;
}

function level() {
  const { pts } = game();
  const step = STEP[state.mode];
  const n = Math.floor(pts / step);
  const left = step - (pts % step);
  const top = kid() ? !costumeOwner() : n >= RANKS.length - 1;
  return h('div', { class: 'lvl' },
    h('strong', {}, kid() ? `${pts} étoile${pts > 1 ? 's' : ''}` : `Niveau ${Math.min(n + 1, RANKS.length)}, ${RANKS[Math.min(n, RANKS.length - 1)]}`),
    h('span', { class: 'note' }, top ? (kid() ? 'Tous les costumes sont gagnés !' : `${pts} points`) : kid() ? `Encore ${left} pour le costume ${costumeOwner()}` : `${left} points avant ${RANKS[n + 1]}`),
    h('div', { class: 'meter' }, h('b', { style: `width:${top ? 100 : ((pts % step) / step) * 100}%` })));
}

function missionList() {
  const { next } = lessonProgress();
  return h('section', { class: 'missions' }, h('h2', {}, kid() ? 'Tes missions' : 'Aujourd’hui'),
    missions(!!next).map((m) => h('a', { class: m.done ? 'ok' : '', href: m.href || (next ? `#lecons/${next.id}` : '#lecons') },
      h('i', {}, m.done && icon('check')), h('span', {}, m.text), h('em', {}, m.done ? 'Fait' : m.gain))));
}

function weekRow() {
  const { days, now, goal } = week();
  const n = days.filter(Boolean).length;
  return h('section', {}, h('div', { class: 'row' }, h('strong', { class: 'grow' }, 'Cette semaine'), h('span', { class: 'note' }, `${n} jour${n > 1 ? 's' : ''} sur ${goal} visés`)),
    h('div', { class: 'week', role: 'img', 'aria-label': `${n} jours d’entraînement cette semaine` }, days.map((d, i) => h('div', { class: `${d ? 'on' : ''}${i === now ? ' now' : ''}` }, h('b'), 'LMMJVSD'[i]))));
}

// La prochaine leçon est toujours à un geste de l'accueil.
function lessonTile() {
  const { done, total, next } = lessonProgress();
  return h('a', { class: 'tile t-lecons', href: next ? `#lecons/${next.id}` : '#lecons' }, icon('book'),
    h('span', { class: 'txt' }, h('strong', {}, next ? next.titre : 'Leçons'), h('span', {}, next ? (kid() ? 'Ta prochaine leçon' : 'Prochaine leçon, 2 minutes') : 'Toutes les leçons sont terminées')),
    h('em', { 'aria-label': `${done} leçons terminées sur ${total}` }, `${done}/${total}`));
}

async function install() {
  const p = installPrompt;
  installPrompt = null;
  await p.prompt();
  route();
}

function settings(root) {
  const zone = h('div');
  const lat = h('span', {}, 'touchez pour mesurer');
  const calibText = () => (state.calibrated ? `Corrigé de ${Math.round(state.offset * 1000)} ms` : 'Pas encore mesuré');
  const calib = h('span', {}, calibText());
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  root.append(header('Réglages'), h('div', { class: 'settings' },
    h('section', {}, h('h2', {}, 'Nom des notes'),
      h('div', { class: 'switch' }, [['do', 'do ré mi'], ['en', 'C D E']].map(([v, l]) =>
        h('button', { type: 'button', 'aria-pressed': String(state.names === v), onclick: () => { save({ names: v }); route(); } }, l)))),
    h('section', {}, h('h2', {}, 'Retard du son'),
      h('p', {}, calib),
      h('p', {}, 'Retard annoncé par l’appareil : ', lat),
      h('div', { class: 'row' },
        button('Mesurer', () => {
          audio();
          setTimeout(() => { lat.textContent = `${latencyMs()} ms`; }, 600);
          zone.replaceChildren(calibrationPanel(() => { zone.replaceChildren(); calib.textContent = calibText(); lat.textContent = `${latencyMs()} ms`; }));
        }, { kind: 'main small' })), zone),
    h('section', {}, h('h2', {}, 'Mode enfant'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state.voice, onchange: (e) => save({ voice: e.target.checked }) }), 'Lire les consignes à voix haute')),
    h('section', {}, h('h2', {}, 'Installation'),
      h('p', {}, standalone ? 'L’application est installée.' : ios
        ? 'Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».'
        : installPrompt ? 'L’application peut être ajoutée à cet appareil.' : 'Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'),
      !standalone && installPrompt && button('Installer l’application', install, { kind: 'main small' })),
    h('section', {}, h('h2', {}, 'Progression'),
      h('p', {}, 'Vos étoiles, vos points et vos badges restent sur cet appareil. Rien n’est envoyé, pas même votre voix.'),
      eraseButton())));
}
function eraseButton() {
  let armed = false;
  const b = button('Effacer la progression', () => {
    if (!armed) { armed = true; b.lastChild.textContent = 'Confirmer l’effacement'; return; }
    reset(); route();
  }, { kind: 'quiet small' });
  return b;
}

const SCREENS = { piano: pianoScreen, batterie: drumScreen, oreille: earScreen, rythme: rhythmScreen, lecture: readingScreen, chant: singingScreen, lecons: lessonsScreen, defi: challengeScreen, badges: awardsScreen, reglages: settings };

function route() {
  leave?.();
  leave = null;
  hush();
  const [id, arg] = location.hash.slice(1).split('/');
  document.body.className = `${state.mode || 'none'} s-${id || 'accueil'}`;
  app.replaceChildren();
  window.scrollTo(0, 0);
  const screen = !state.mode ? welcome : SCREENS[id] || home;
  leave = screen(app, arg) || null;
}

window.addEventListener('hashchange', route);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; if (!location.hash) route(); });
window.addEventListener('appinstalled', () => { installPrompt = null; if (!location.hash) route(); });
// Le premier geste débloque le son et prépare le piano.
window.addEventListener('pointerdown', () => { audio(); loadPiano(); }, { once: true, capture: true });
window.addEventListener('pointerup', () => audio(), { capture: true });
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.keyboard, .pads, .tap, .stairs')) e.preventDefault(); });

route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Mode hors ligne indisponible', e));
}
