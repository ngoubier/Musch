// Accueil d'un adulte : la séance du jour sur une feuille, puis le parcours, la semaine et le morceau.
import { h, tabs, icon } from './ui.js';
import { state, starsFor } from './store.js';
import { today, sessionLine } from './session.js';
import { LESSONS, lessonProgress } from './lessons.js';
import { week } from './rewards.js';
import { SONGS } from './songs.js';
import { drawScore } from './score.js';
import { stage, stopBand } from './band.js';
import { face } from './profiles.js';
import { VERSION } from './version.js';

// Les deux premières mesures, avec la levée, dans le dessin de la partition du piano.
const BARS = 2, PX = 50;
function opening(song) {
  const end = BARS * song.beats, px = song.px || PX;
  const s = { ...song, px, bars: BARS, notes: song.notes.filter((n) => n.at < end - .01).map((n) => ({ ...n })) };
  const it = drawScore(s), svg = it.node.querySelector('svg');
  it.at(-song.pick);
  if (!song.pick) svg.querySelector('.roll path').remove(); // pas de barre avant la première note
  svg.setAttribute('viewBox', `0 14 ${104 + (end + song.pick) * px - 15} 104`);
  svg.setAttribute('aria-label', `Début de ${song.titre}`);
  return svg;
}
function songOfDay(steps) {
  const id = steps.map((x) => x.href.match(/^#piano\/(.+)$/)?.[1]).find(Boolean), list = SONGS.adulte;
  return list.find((s) => s.id === id) || list.find((s) => starsFor(`piano/${s.id}`) < 3) || list.at(-1);
}

function sheet() {
  const s = today(), line = sessionLine(), song = songOfDay(s.steps);
  return h('section', { class: 'sheet1' },
    h('h1', {}, 'Séance du jour'),
    h('figure', {}, opening(song), h('figcaption', {}, song.titre)),
    h('ol', {}, s.steps.map((x) => { const ok = s.fait.includes(x.id); return h('li', { class: ok ? 'ok' : '' }, h('span', {}, x.what), h('strong', {}, x.text), h('small', {}, ok ? [icon('check'), 'Fait'] : `${x.id.startsWith('revoir/') ? 1 : 3} min`)); })),
    h('a', { class: 'next1', href: line.done ? '#jouer' : '#seance' }, h('strong', {}, line.done ? 'Séance terminée' : s.fait.length ? 'Continuer la séance' : 'Commencer la séance'), h('span', {}, line.text), icon('next')));
}

function path() {
  const { done, total, next } = lessonProgress();
  const mods = LESSONS.adulte.map(([nom, ls]) => ({ nom, n: ls.length, ok: ls.filter((l) => starsFor(`lecons/${l.id}`)).length, cur: ls.includes(next) }));
  const cur = mods.find((m) => m.cur);
  return h('section', {}, h('div', { class: 'head3' }, h('h2', {}, 'Votre parcours'), h('span', { class: 'note' }, `${done} leçon${done > 1 ? 's' : ''} sur ${total}`)),
    h('div', { class: 'mods', 'aria-hidden': 'true' }, mods.map((m) => h('i', { style: `flex-grow:${m.n}` }, h('b', { style: `width:${(m.ok / m.n) * 100}%` })))),
    h('p', { class: 'note' }, cur ? `Module en cours : ${cur.nom}.` : 'Toutes les leçons sont terminées.'));
}

const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
function days() {
  const w = week(), n = w.days.filter(Boolean).length;
  return h('section', {}, h('div', { class: 'head3' }, h('h2', {}, 'Cette semaine'), h('span', { class: 'note' }, `${n} jour${n > 1 ? 's' : ''} sur ${w.goal} visés`)),
    h('div', { class: 'jours7', role: 'img', 'aria-label': n ? `Joué ${DAYS.filter((_, i) => w.days[i]).join(', ')}` : 'Pas encore joué cette semaine' }, w.days.map((d, i) => h('i', { class: `${d ? 'on' : ''}${i === w.now ? ' now' : ''}` }, 'LMMJVSD'[i]))));
}

export function adultHome(root) {
  root.append(
    h('header', { class: 'hometop' },
      h('a', { class: 'me', href: '#joueurs', 'aria-label': `${state.nom}, changer de joueur` }, face(state, 's'), h('span', {}, state.nom)),
      h('a', { class: 'iconbtn', href: '#reglages', 'aria-label': 'Réglages' }, icon('gear'))),
    h('div', { class: 'desk2' }, sheet(), h('div', { class: 'side' }, path(), days(), stage(), h('p', { class: 'version' }, `v${VERSION}`))),
    tabs(''));
  return stopBand;
}
