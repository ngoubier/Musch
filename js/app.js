import { h, header, tabs, button, icon, hush, onHeader, eraser } from './ui.js';
import { state, save, reset, kid, pick, lastPick, profiles, watchStorage, forgetTakes } from './store.js';
import { audio, latencyMs, loadPiano } from './audio.js';
import { pianoScreen, drumScreen } from './piano.js';
import { earScreen } from './ear.js';
import { rhythmScreen } from './rhythm.js';
import { readingScreen } from './reading.js';
import { singingScreen } from './singing.js';
import { soundScreen } from './sound.js';
import { orchestraScreen } from './orchestra.js';
import { arrangeScreen } from './arrange.js';
import { chordsScreen } from './chords.js';
import { colorsScreen } from './colors.js';
import { composeScreen } from './compose.js';
import { lessonsScreen, lessonProgress } from './lessons.js';
import { studioScreen, recButton, leaveTake, saveProfiles, restoreButton, notice } from './studio.js';
import { sessionScreen, reviewScreen, placementScreen, sessionLine, nextButton } from './session.js';
import { parentsScreen, startClock } from './parents.js';
import { improviseScreen } from './improvise.js';
import { guitarScreen, bassScreen } from './strings.js';
import { dropTakesOf } from './recorder.js';
import { midiPanel, resumeMidi } from './midi.js';
import { stage, stopBand } from './band.js';
import { challengeScreen } from './challenge.js';
import { awardsScreen, game, missionList } from './rewards.js';
import { adultHome } from './home.js';
import { frontScreen, profileScreen, face } from './profiles.js';
import { calibrationPanel } from './calibration.js';
import { VERSION } from './version.js';

const app = document.getElementById('app');
let leave = null;
let installPrompt = null;

const TILES = [
  ['piano', 'Piano', 'piano', 'Apprendre des morceaux'],
  ['guitare', 'Guitare', 'guitar', 'Accords et suites'],
  ['basse', 'Basse', 'bass', 'Le manche et la ligne'],
  ['batterie', 'Batterie', 'drum', 'Pads et métronome'],
  ['oreille', 'Oreille', 'ear', 'Reconnaître les sons'],
  ['rythme', 'Rythme', 'rhythm', 'Écouter, puis frapper'],
  ['lecture', 'Lecture', 'staff', 'Lire la portée'],
  ['chant', 'Chant', 'mic', 'Chanter juste, au micro'],
  ['accords', 'Accords', 'chain', 'Les enchaîner, émouvoir'],
  ['enrichis', 'Accords enrichis', 'tower', 'Du diminué au treizième'],
  ['son', 'Atelier du son', 'wave', 'Sculpter vos propres sons'],
  ['orchestre', 'Orchestre', 'baton', 'Choisir qui joue quoi'],
  ['arrangement', 'Arrangement', 'blocks', 'Construire une chanson'],
  ['composer', 'Composer', 'pen', 'Écrire vos mélodies'],
  ['improviser', 'Improviser', 'bulb', 'Cinq notes, sans se tromper'],
  ['studio', 'Studio', 'record', 'Vous enregistrer, partager'],
];
const KID_TEXT = { piano: 'Joue des chansons', batterie: 'Tape fort !', guitare: 'Gratte les cordes', basse: 'Les gros pas', oreille: 'Devine le son', rythme: 'Tape pareil', lecture: 'Lis les notes', chant: 'Chante au micro', son: 'Invente des voix de monstres', orchestre: 'Dirige huit musiciens', arrangement: 'Conduis le train musical', accords: 'Trouve leur humeur', composer: 'Invente une chanson', improviser: 'Invente ton air', studio: 'Enregistre-toi', enrichis: 'Des tours de notes' };

function practice(root) {
  const count = (id) => Object.entries(state.best).filter(([k]) => k.startsWith(`${state.mode}/${id}/`)).reduce((a, [, v]) => a + v, 0);
  root.append(header(kid() ? 'Je m’entraîne' : 'S’entraîner', null),
    h('div', { class: 'home' }, h('nav', { class: 'tiles' }, TILES.map(([id, nom, ic, txt]) => {
      const n = count(id);
      return h('a', { class: `tile t-${id}`, href: `#${id}` }, icon(ic), h('strong', {}, nom), h('span', {}, kid() ? KID_TEXT[id] : txt),
        n > 0 && h('em', { 'aria-label': `${n} étoiles gagnées` }, icon('star', 'on'), n));
    }))), tabs('jouer'));
}

// L'accueil d'un enfant : l'orchestre, la séance, les missions. Celui de l'adulte est dans home.js.
function home(root) {
  if (!kid()) return adultHome(root);
  const { next } = lessonProgress(), line = sessionLine();
  const { pts } = game();
  root.append(h('div', { class: 'home first' },
    h('header', { class: 'hometop' },
      h('a', { class: 'me', href: '#joueurs', 'aria-label': `${state.nom}, changer de joueur` }, face(state, 's'), h('span', {}, state.nom, h('small', {}, 'Changer de joueur'))),
      h('strong', { class: 'score' }, `${pts} étoile${pts > 1 ? 's' : ''}`),
      h('a', { class: 'iconbtn', href: '#reglages', 'aria-label': 'Réglages' }, icon('gear'))),
    h('div', { class: 'today' }, stage(), h('div', {},
      h('a', { class: 'next1', href: line.done ? '#jouer' : '#seance' }, h('strong', {}, line.title), h('span', {}, line.text), icon('next')),
      missionList(next))),
    h('p', { class: 'version' }, `v${VERSION}`)), tabs(''));
  return stopBand;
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
  const saved = h('p', { class: 'note', role: 'status' });
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  root.append(header('Réglages', '#'), h('div', { class: 'settings' },
    h('section', {}, h('h2', {}, 'Nom des notes'),
      h('div', { class: 'switch' }, [['do', 'do ré mi'], ['en', 'C D E']].map(([v, l]) =>
        h('button', { type: 'button', 'aria-pressed': String(state.names === v), onclick: () => { save({ names: v }); route(); } }, l)))),
    h('section', {}, h('h2', {}, 'Clavier MIDI'), midiPanel()),
    h('section', {}, h('h2', {}, 'Retard du son'),
      h('p', {}, calib),
      h('p', {}, 'Retard annoncé par l’appareil : ', lat),
      h('div', { class: 'row' },
        button('Mesurer', () => {
          audio();
          setTimeout(() => { lat.textContent = `${latencyMs()} ms`; }, 600);
          zone.replaceChildren(calibrationPanel(() => { zone.replaceChildren(); calib.textContent = calibText(); lat.textContent = `${latencyMs()} ms`; }));
        }, { kind: 'main small' })), zone),
    kid() && h('section', {}, h('h2', {}, 'Consignes'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: state.voice, onchange: (e) => save({ voice: e.target.checked }) }), 'Lire les consignes à voix haute')),
    h('section', {}, h('h2', {}, 'Profil'),
      h('p', {}, `${state.nom}, mode ${state.mode}.`),
      h('a', { class: 'btn small', href: `#profil/${state.id}`, style: 'text-decoration:none' }, 'Modifier le profil')),
    kid() && h('section', {}, h('h2', {}, 'Pour les parents'), h('a', { class: 'btn small', href: '#parents', style: 'text-decoration:none' }, 'Espace parents')),
    h('section', {}, h('h2', {}, 'Installation'),
      h('p', {}, standalone ? 'L’application est installée.' : ios
        ? 'Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».'
        : installPrompt ? 'L’application peut être ajoutée à cet appareil.' : 'Dans le menu du navigateur, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».'),
      !standalone && installPrompt && button('Installer l’application', install, { kind: 'main small' })),
    h('section', {}, h('h2', {}, 'Sauvegarde'),
      h('p', {}, 'Un fichier avec tous les profils, à garder ou à ouvrir sur un autre appareil. Les enregistrements du studio n’y sont pas.'),
      h('div', { class: 'row' }, button('Sauvegarder', saveProfiles, { kind: 'main small' }), restoreButton('Reprendre une sauvegarde', (m) => { saved.textContent = m; })), saved),
    h('section', {}, h('h2', {}, 'Progression'),
      h('p', {}, 'Vos étoiles, vos points, vos badges et vos sons restent sur cet appareil. Rien n’est envoyé, pas même votre voix.'),
      eraseButton())));
}
function eraseButton() {
  return eraser(`Effacer la progression de ${state.nom}`, `Effacer les étoiles et les points de ${state.nom} ?`, () => profiles().some((p) => p.mode === 'enfant'), () => {
    const undo = reset();
    route();
    notice('Progression effacée', ['Annuler', () => { undo(); route(); }], { ms: 12000 });
  }, 'quiet small');
}

const SCREENS = { piano: pianoScreen, batterie: drumScreen, guitare: guitarScreen, basse: bassScreen, oreille: earScreen, rythme: rhythmScreen, lecture: readingScreen, chant: singingScreen, son: soundScreen, orchestre: orchestraScreen, arrangement: arrangeScreen, accords: chordsScreen, enrichis: colorsScreen, composer: composeScreen, studio: studioScreen, improviser: improviseScreen, seance: sessionScreen, revoir: reviewScreen, niveau: placementScreen, parents: parentsScreen, lecons: lessonsScreen, defi: challengeScreen, badges: (root) => awardsScreen(root, lessonProgress().next), reglages: settings, jouer: practice, joueurs: (root) => frontScreen(root, installPrompt && install, TILES.length), profil: profileScreen };

// Le rond rouge apparaît là où l'on joue, pas dans les menus ni les devinettes.
const NO_REC = /^(guitare\/accords|basse\/notes|orchestre\/(qui|porte)|accords\/(humeur|reconnaitre)|enrichis\/(devine|oreille)|son\/(voix|modele)|arrangement\/(air|change))/;
onHeader(() => {
  const at = location.hash.slice(1), id = at.split('/')[0];
  const plays = id === 'batterie' || (['piano', 'guitare', 'basse', 'son', 'orchestre', 'arrangement', 'accords', 'enrichis', 'composer', 'improviser'].includes(id) && at.includes('/') && !NO_REC.test(at));
  return [nextButton(), plays && recButton(id)];
});

function route() {
  leaveTake();
  leave?.();
  leave = null;
  hush();
  let [id, arg] = location.hash.slice(1).split('/');
  if (!state.id && !['profil', 'parents'].includes(id)) id = 'joueurs';
  if (id === 'joueurs') document.querySelector('.toast')?.remove();
  document.body.className = `${id === 'joueurs' ? 'none' : id === 'parents' ? 'adulte' : state.mode || 'none'} s-${id || 'accueil'}`;
  app.replaceChildren();
  window.scrollTo(0, 0);
  leave = (SCREENS[id] || home)(app, arg) || null;
}

window.addEventListener('hashchange', route);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; if (!location.hash) route(); });
window.addEventListener('appinstalled', () => { installPrompt = null; if (!location.hash) route(); });
// Le premier geste débloque le son et prépare le piano.
window.addEventListener('pointerdown', () => { audio(); loadPiano(); }, { once: true, capture: true });
window.addEventListener('pointerup', () => audio(), { capture: true });
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.keyboard, .pads, .tap, .stairs, .kb')) e.preventDefault(); });

// Au lancement, on demande qui joue. Un rechargement ou un lien direct ne repose pas la question.
if (!pick(lastPick()) && profiles().length === 1 && location.hash.length > 1) pick(profiles()[0].id);
route();
startClock();
// Les enregistrements d'un profil effacé juste avant la fermeture.
forgetTakes(dropTakesOf).catch(() => { /* rien d'enregistré */ });
// Ce message reste affiché tant que l'appareil n'enregistre pas.
watchStorage((ok) => {
  document.querySelector('.alerte')?.remove();
  if (ok) return;
  const a = h('div', { class: 'alerte', role: 'alert' },
    h('p', {}, h('strong', {}, kid() ? 'Ta progression ne s’enregistre plus. ' : 'La progression ne s’enregistre plus. '), kid() ? 'Appelle un grand.' : 'L’appareil manque de place, ou le navigateur refuse. Gardez un fichier avant de fermer.'),
    h('div', { class: 'row' }, button('Garder un fichier', saveProfiles, { kind: 'small' }), button('Fermer', () => a.remove(), { kind: 'small quiet' })));
  document.body.prepend(a);
});
resumeMidi();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Mode hors ligne indisponible', e));
}
