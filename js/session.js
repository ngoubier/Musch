// Séance guidée : révisions à 1, 3 et 7 jours, leçon nouvelle, pratique. Et le test de niveau de l'adulte.
import { h, fill, header, button, icon, speak } from './ui.js';
import { state, save, kid, starsFor, result } from './store.js';
import { LESSONS, lessonProgress, reviewLesson, quizOf } from './lessons.js';
import { game, missions, dayKey, onGain } from './rewards.js';
import { SONGS } from './songs.js';

/* ---------- Révisions ---------- */
const GAPS = [1, 3, 7];
const later = (n) => { const d = new Date(); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
const lessons = () => LESSONS[state.mode].flatMap(([, ls]) => ls);
const cards = () => ((state.revoir ||= {})[state.mode] ||= {});
// Leçons à revoir, la plus en retard d'abord. Celles d'avant la version 0.17.0 passent à la fin.
export function due() {
  const c = state.revoir?.[state.mode] || {}, t = dayKey(new Date());
  return lessons().filter((l) => starsFor(`lecons/${l.id}`) && (!c[l.id] || (c[l.id].d && c[l.id].d <= t))).sort((a, b) => (c[a.id]?.d || '9').localeCompare(c[b.id]?.d || '9'));
}
function nextReview() {
  const all = Object.values(state.revoir?.[state.mode] || {}).map((x) => x.d).filter((d) => d && d > dayKey(new Date())).sort();
  return all[0] || null;
}
const human = (k) => { const [y, m, d] = k.split('-').map(Number), n = Math.round((new Date(y, m - 1, d) - new Date(new Date().toDateString())) / 864e5); return n === 1 ? 'demain' : `dans ${n} jours`; };

/* ---------- Programme du jour ---------- */
function build() {
  const steps = due().slice(0, 2).map((l) => ({ id: `revoir/${l.id}`, href: `#revoir/${l.id}`, what: 'Réviser', text: l.titre }));
  const { next } = lessonProgress(), used = new Set();
  const add = (href, what, text) => { const id = href.slice(1).split('/')[0]; if (used.has(id)) return; used.add(id); steps.push({ id, href, what, text }); };
  if (next) {
    steps.push({ id: `lecons/${next.id}`, href: `#lecons/${next.id}`, what: kid() ? 'Apprendre' : 'Leçon', text: next.titre });
    add(next.exo, kid() ? 'Jouer' : 'Exercice', kid() ? 'Le jeu de la leçon' : 'Mettre la leçon en pratique');
  } else { const m = missions()[0]; add(m.href, kid() ? 'Jouer' : 'Exercice', m.text); }
  const song = SONGS[state.mode].find((s) => starsFor(`piano/${s.id}`) < 3);
  if (song) add(`#piano/${song.id}`, 'Piano', song.titre);
  if (steps.length < 3) add('#rythme', 'Rythme', kid() ? 'Tape pareil' : 'Un motif en boucle');
  return { jour: dayKey(new Date()), steps, fait: [], fin: false };
}
const running = () => { const s = game().seance; return s?.jour === dayKey(new Date()) && Array.isArray(s.steps) ? s : null; };
export const today = () => running() || build();
// Résumé pour l'accueil.
export function sessionLine() {
  const s = today(), left = s.steps.filter((x) => !s.fait.includes(x.id)), min = left.reduce((a, x) => a + (x.id.startsWith('revoir/') ? 1 : 3), 0);
  return { done: !left.length, title: !left.length ? (kid() ? 'Séance terminée, bravo !' : 'Séance du jour terminée') : kid() ? 'Ma séance' : 'Séance du jour',
    text: !left.length ? 'Continuez librement' : `${s.fait.length ? 'Il reste ' : ''}${left.length} étape${left.length > 1 ? 's' : ''}, ${min} minutes` };
}

let waiting = false; // une étape vient d'être finie : la barre propose la suite
export const nextButton = () => waiting && h('a', { class: 'btn small main suite', href: '#seance' }, 'Suite');
onGain((id) => {
  const s = running();
  if (id.startsWith('lecons/')) { cards()[id.slice(7)] = { n: 0, d: later(GAPS[0]) }; save(); }
  const step = s?.steps.find((x) => !s.fait.includes(x.id) && (x.id === id || x.id === id.split('/')[0]));
  if (!step) return;
  s.fait.push(step.id);
  save();
  waiting = true;
  const bar = document.querySelector('.bar:not(.tabbar)');
  if (bar && !bar.querySelector('.suite')) bar.querySelector('h1').after(nextButton());
});

export function sessionScreen(root) {
  waiting = false;
  const g = game();
  if (!running()) { g.seance = build(); save(); }
  const s = g.seance, cur = s.steps.find((x) => !s.fait.includes(x.id));
  const box = h('div', { class: 'game seance' });
  root.append(header(kid() ? 'Ma séance' : 'Séance du jour', '#'), box);
  if (!cur && !s.fin) { s.fin = true; result({ id: 'seance/jour', n: 3 }); }
  const next = nextReview();
  fill(box, h('p', { class: 'lead' }, cur ? (s.fait.length ? (kid() ? 'Bravo ! On continue ?' : 'Bien. Étape suivante.') : kid() ? 'Un petit pas à la fois.' : `Une dizaine de minutes, dans l’ordre. Vous pouvez vous arrêter et reprendre plus tard dans la journée.`) : kid() ? 'Séance terminée ! À demain ?' : `C’est tout pour aujourd’hui.${next ? ` Prochaine révision ${human(next)}.` : ''}`),
    h('ol', { class: 'etapes' }, s.steps.map((x) => { const ok = s.fait.includes(x.id); return h('li', { class: ok ? 'ok' : x === cur ? 'cur' : '' }, h('a', { href: x.href }, h('i', {}, ok && icon('check')), h('span', {}, h('strong', {}, x.text), h('small', {}, x.what)))); })),
    cur ? h('a', { class: 'btn main go', href: cur.href, style: 'text-decoration:none' }, s.fait.length ? 'Continuer' : 'Commencer') : h('a', { class: 'btn main go', href: '#jouer', style: 'text-decoration:none' }, 'Jouer encore'),
    placementLink());
  if (kid()) speak(cur ? (s.fait.length ? 'Bravo ! On continue ?' : 'Un petit pas à la fois.') : 'Séance terminée ! À demain ?');
}

/* ---------- Réviser une leçon ---------- */
export function reviewScreen(root, id) {
  const lesson = lessons().find((l) => l.id === id);
  if (!lesson) { location.hash = 'seance'; return undefined; }
  return reviewLesson(root, lesson, (n) => {
    const c = cards(), old = c[id] || { n: 1 }, k = n >= 2 ? old.n + 1 : 0;
    c[id] = { n: k, d: k < GAPS.length ? later(GAPS[k]) : null };
    save();
    result({ id: `revoir/${id}`, n });
    return c[id].d ? `${kid() ? 'On la revoit' : 'Prochaine révision'} ${human(c[id].d)}.` : kid() ? 'Tu la connais par cœur !' : 'Trois révisions réussies : cette leçon est acquise.';
  });
}

/* ---------- Test de niveau ---------- */
const DOMAINS = [
  ['Rythme', ['pulsation', 'figures', 'silences', 'syncope']],
  ['Lecture', ['cle-de-sol', 'alterations', 'partition', 'intervalle-portee']],
  ['Oreille', ['intervalle', 'gamme-majeure', 'intervalles-noms']],
  ['Accords', ['majeur-mineur', 'renversements', 'cadence', 'diminue-augmente', 'septiemes']],
];
export const placementLink = () => !kid() && !state.niveau && lessonProgress().done < 6 &&
  h('a', { class: 'btn quiet', href: '#niveau', style: 'text-decoration:none' }, 'Passer le test de niveau');
export function placementScreen(root) {
  if (kid()) { location.hash = ''; return undefined; }
  const box = h('div', { class: 'step' }), known = [], levels = DOMAINS.map(() => 0);
  const progress = h('p', { class: 'note' }), skip = button('Je ne sais pas', () => domain(d + 1), { kind: 'quiet' }), body = h('div', { class: 'game lesson niveau' });
  let d = 0, i = 0, token = 0;
  root.append(header('Test de niveau', '#lecons'), body);
  fill(body, h('h2', {}, 'Quatre domaines, de plus en plus difficile'), h('p', { class: 'lead' }, 'Chaque domaine s’arrête dès qu’une notion n’est pas acquise. De trois à huit minutes, avec du son. Les leçons que vous maîtrisez seront passées, mais resteront ouvertes.'),
    button('Commencer', () => { fill(body, progress, box, skip); domain(0); }, { kind: 'main go' }));
  function domain(n) { d = n; i = 0; if (d < DOMAINS.length) ask(); else end(); }
  function ask() {
    const [name, ids] = DOMAINS[d], my = ++token;
    if (i >= ids.length) { domain(d + 1); return; }
    progress.textContent = `${name}, domaine ${d + 1} sur ${DOMAINS.length}`;
    window.scrollTo(0, 0);
    let ok = false;
    quizOf(ids[i])({ box, result: (good, total) => { ok = good === total; }, go: () => {
      if (my !== token) return;
      if (ok) { known.push(ids[i]); levels[d]++; i++; ask(); } else domain(d + 1);
    } });
  }
  function end() {
    token++;
    save({ niveau: known });
    const { next } = lessonProgress();
    fill(body, h('h2', {}, 'Votre point de départ'),
      h('div', { class: 'facts' }, DOMAINS.map(([name, ids], k) => h('p', {}, h('strong', {}, name), h('span', { class: 'jauge', role: 'img', 'aria-label': `${levels[k]} sur ${ids.length}` }, ids.map((_, j) => h('i', { class: j < levels[k] ? 'on' : '' })))))),
      h('p', { class: 'lead' }, known.length ? `${known.length} leçon${known.length > 1 ? 's' : ''} déjà acquise${known.length > 1 ? 's' : ''}. Vous commencez par « ${next.titre} ».` : `Vous commencez par le début : « ${next.titre} ».`),
      h('a', { class: 'btn main go', href: '#seance', style: 'text-decoration:none' }, 'Ma première séance'), button('Refaire le test', () => { save({ niveau: null }); fill(root); placementScreen(root); }, { kind: 'quiet' }));
    if (game().seance && !game().seance.fait.length) { delete game().seance; save(); }
  }
  return () => { token++; };
}
