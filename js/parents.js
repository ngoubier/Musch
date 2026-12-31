// Espace parents : ce que chaque enfant a fait, ce qu'il peut revoir, la durée conseillée. Et le temps passé, mesuré ici.
import { h, fill, header, gate, icon, LESSON_OF, speak } from './ui.js';
import { state, save, profiles, editProfile } from './store.js';
import { LESSONS } from './lessons.js';
import { dayKey, game } from './rewards.js';
import { face } from './profiles.js';
import { saveProfiles, notice } from './studio.js';

/* ---------- Temps passé ---------- */
const TICK = 15;
let touched = 0, told = '';
export function startClock() {
  for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { touched = Date.now(); }, { capture: true });
  setInterval(tick, TICK * 1000);
}
export function tick() {
  if (!state.id || document.hidden || Date.now() - touched > 60000) return;
  const g = game(), t = dayKey(new Date());
  g.temps = { ...Object.fromEntries(Object.entries(g.temps || {}).sort().slice(-30)), [t]: (g.temps?.[t] || 0) + TICK };
  save();
  if (state.mode === 'enfant' && state.pause && g.temps[t] >= state.pause * 60 && told !== `${state.id}${t}`) {
    told = `${state.id}${t}`;
    notice('C’est l’heure de la pause !');
    speak('C’est l’heure de la pause !');
  }
}

/* ---------- Écran ---------- */
const WEEK = 'LMMJVSD';
function child(p) {
  const g = p.jeu?.enfant || {}, d = new Date(), monday = d.getDate() - ((d.getDay() + 6) % 7);
  const days = Array.from({ length: 7 }, (_, i) => dayKey(new Date(d.getFullYear(), d.getMonth(), monday + i)));
  const played = days.filter((k) => g.jours?.[k]).length, min = Math.round(days.reduce((a, k) => a + (g.temps?.[k] || 0), 0) / 60);
  const all = LESSONS.enfant.flatMap(([, l]) => l), star = (id) => p.best[`enfant/${id}`] || 0;
  const done = all.filter((l) => star(`lecons/${l.id}`)), last = done.at(-1);
  // Une étoile seulement : à reprendre ensemble. Les exercices renvoient à leur leçon.
  const weak = new Set(done.filter((l) => star(`lecons/${l.id}`) === 1).map((l) => l.id));
  for (const [exo, id] of Object.entries(LESSON_OF)) if (star(exo) === 1 && all.some((l) => l.id === id)) weak.add(id);
  const pause = h('div', { class: 'switch' }), paint = () => fill(pause, ...[[0, 'Jamais'], [15, '15 min'], [20, '20 min'], [30, '30 min']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String((p.pause || 0) === v), onclick: () => { editProfile(p.id, { pause: v }); paint(); } }, t)));
  paint();
  return h('section', { class: 'enfantcard' }, h('div', { class: 'row' }, face(p, 's'), h('h2', {}, p.nom)),
    h('div', { class: 'week', role: 'img', 'aria-label': `${played} jours cette semaine` }, days.map((k, i) => h('div', { class: g.jours?.[k] ? 'on' : '' }, h('b'), WEEK[i]))),
    h('p', {}, `Cette semaine : ${played} jour${played > 1 ? 's' : ''}${min ? `, ${min} minute${min > 1 ? 's' : ''}` : ''}. ${done.length} leçon${done.length > 1 ? 's' : ''} terminée${done.length > 1 ? 's' : ''} sur ${all.length}.`),
    weak.size > 0 && h('div', {}, h('strong', {}, 'À reprendre ensemble'), h('ul', {}, [...weak].slice(0, 3).map((id) => h('li', {}, all.find((l) => l.id === id).titre)))),
    last && h('div', {}, h('strong', {}, `Dernière leçon : ${last.titre}`), h('p', { class: 'note' }, `Demandez-lui de vous l’expliquer. L’idée à retrouver : ${last.retenir}`)),
    h('strong', {}, 'Proposer une pause'), pause);
}
export function parentsScreen(root) {
  const box = h('div', { class: 'game parents' });
  root.append(header('Espace parents', state.id ? '#reglages' : '#joueurs'), box);
  if (!state.id) root.querySelector('.bar a[href="#reglages"]')?.remove();
  gate(box, () => {
    const kids = profiles().filter((p) => p.mode === 'enfant');
    fill(box, ...(kids.length ? kids.map(child) : [h('p', { class: 'lead' }, 'Aucun profil enfant sur cet appareil.')]),
      h('p', { class: 'note' }, 'La pause est un message, elle ne bloque pas le jeu. Avant de partager un enregistrement, l’application pose toujours une question pour les grands.'),
      h('button', { type: 'button', class: 'btn', onclick: saveProfiles }, icon('check'), 'Sauvegarder les profils'));
  });
}
