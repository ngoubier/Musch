// Le morceau qui grandit : chaque leçon terminée ajoute un musicien (enfant) ou une piste (adulte).
import { h, fill, button, icon, speak } from './ui.js';
import { kid } from './store.js';
import { game, members, MEMBERS, STEP } from './rewards.js';
import { audioReady, loadPiano, now, heard, playDrum, playNote, playSynth } from './audio.js';

/* Animaux : une tête, des oreilles, un museau. */
const A = [['ours', '#a8693b', 'r'], ['grenouille', '#7fbf3f', 'y'], ['souris', '#b9c5da', 'R'], ['éléphant', '#8fa3c4', 'E'], ['renard', '#f0862b', 'p'], ['oiseau', '#e5484d', 'b'], ['lapin', '#f5e6d3', 'l'], ['chat', '#f3c62f', 'p'], ['hibou', '#b765d3', 'h'], ['cochon', '#f3a0b5', 'c']];
const DRESS = [
  '<path d="M35 27L50-15 65 27z" fill="#e5484d"/><circle cx="50" cy="-12" r="6" fill="#f3c62f"/>',
  '<path d="M50 92L29 81v21zM50 92l21-11v21z" fill="#e5484d"/><circle cx="50" cy="92" r="5" fill="#fff"/>',
  '<g fill="#4a7fe0" fill-opacity=".35" stroke="#fff" stroke-width="4"><circle cx="34" cy="50" r="13"/><circle cx="66" cy="50" r="13"/><path d="M47 50h6"/></g>',
  '<path d="M29 27L26 0l14 13L50-6l10 19L74 0l-3 27z" fill="#f3c62f"/>',
  '<path d="M19 80q31 20 62 0l3 11q-34 21-68 0zM64 88l12-3 4 20H68z" fill="#1fa38a"/>',
];
export function animal(i, dressed) {
  const [, c, e] = A[i], d = '#17324a';
  const ears = { r: `<circle cx="26" cy="28" r="13"/><circle cx="74" cy="28" r="13"/>`, R: `<circle cx="22" cy="28" r="19"/><circle cx="78" cy="28" r="19"/>`, y: `<circle cx="32" cy="26" r="14"/><circle cx="68" cy="26" r="14"/>`, E: `<ellipse cx="12" cy="52" rx="16" ry="25"/><ellipse cx="88" cy="52" rx="16" ry="25"/>`, p: `<path d="M18 48L20 8l26 20zM82 48L80 8 54 28z"/>`, l: `<ellipse cx="36" cy="18" rx="9" ry="25"/><ellipse cx="64" cy="18" rx="9" ry="25"/>`, b: `<path d="M50 24q-12-18 2-20 0 8 10 6-2 10-6 14z"/>`, c: `<path d="M20 44L18 18l24 12zM80 44l2-26-24 12z"/>`, h: `<path d="M20 40L16 12l24 14zM80 40l4-28-24 14z"/>` }[e];
  const nose = e === 'E' ? `<path d="M50 60q-4 20 8 28" stroke="${c}" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M43 66h12M44 74h12" stroke="${d}" stroke-width="2" opacity=".4"/>` : 'bh'.includes(e) ? `<path d="M42 60h16l-8 13z" fill="#f3c62f" stroke="${d}" stroke-width="2"/>` : e === 'c' ? `<ellipse cx="50" cy="66" rx="15" ry="11" fill="#e2768f"/><circle cx="44" cy="66" r="3" fill="${d}"/><circle cx="56" cy="66" r="3" fill="${d}"/>` : e === 'y' ? `<path d="M30 66q20 16 40 0" stroke="${d}" stroke-width="4" fill="none" stroke-linecap="round"/>` : `<ellipse cx="50" cy="70" rx="17" ry="13" fill="#fffdf6"/><ellipse cx="50" cy="64" rx="6" ry="4.500" fill="${d}"/><path d="M42 73q8 7 16 0" stroke="${d}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const ey = e === 'y' ? 26 : 50, ex = e === 'y' ? 18 : 15;
  return `<svg viewBox="-6 -18 112 124" aria-hidden="true"><g fill="${c}">${ears}<circle cx="50" cy="57" r="36"/></g>${e === 'h' ? '<circle cx="35" cy="50" r="13" fill="#fff"/><circle cx="65" cy="50" r="13" fill="#fff"/>' : ''}${nose}<circle cx="${50 - ex}" cy="${ey}" r="6" fill="${d}"/><circle cx="${50 + ex}" cy="${ey}" r="6" fill="${d}"/><circle cx="${52 - ex}" cy="${ey - 2}" r="2" fill="#fff"/><circle cx="${52 + ex}" cy="${ey - 2}" r="2" fill="#fff"/>${dressed ? DRESS[i % 5] : ''}</svg>`;
}
export const ANIMALS = A.map(([nom]) => nom);
const ARRIVAL = ['L’ours', 'La grenouille', 'La souris', 'L’éléphant', 'Le renard', 'L’oiseau', 'Le lapin', 'Le chat', 'Le hibou', 'Le cochon'];

/* Une boucle de 4 mesures : 32 croches. */
const R = [48, 43, 45, 41], CH = [[60, 64, 67], [59, 62, 67], [60, 64, 69], [60, 65, 69]];
const MEL = [76, 0, 79, 0, 76, 74, 72, 0, 74, 0, 74, 76, 74, 0, 71, 0, 72, 0, 76, 0, 79, 0, 76, 0, 77, 76, 74, 72, 74, 0, 0, 0];
const COUNTER = [64, 0, 0, 0, 67, 0, 0, 0, 67, 0, 0, 0, 71, 0, 0, 0, 69, 0, 0, 0, 72, 0, 0, 0, 72, 0, 0, 0, 71, 0, 67, 0];
const soft = (t, m, d, v, cut) => playSynth(m, { when: t, duration: d, type: 'triangle', volume: v, cut });
// Croches où chaque partie joue, et leur durée, pour dessiner les pistes de l'adulte.
const each = (f) => Array.from({ length: 32 }, (_, s) => s).filter(f);
const DRAWN = [[each((s) => s % 4 === 0), .8], [each((s) => s % 4 === 2), .8], [each(() => true), .4], [each((s) => [0, 3, 4, 6].includes(s % 8)), .8], [each((s) => s % 4 === 0), 2], [each((s) => MEL[s]), .8], [each(() => true), .6], [each((s) => s % 8 === 0), 7.6], [each((s) => s % 8 === 4), 1.8], [each((s) => s % 8 === 0), 7.6], [each((s) => COUNTER[s]), 2.6]];
const lane = (i) => `<svg viewBox="0 0 320 10" preserveAspectRatio="none">${DRAWN[i][0].map((s) => `<path d="M${s * 10} 5h${DRAWN[i][1] * 10}"/>`).join('')}</svg>`;
// Nom adulte, nom enfant, couleur, jeu de la croche s à l'instant t.
const PART = [
  ['Grosse caisse', 'Tambour', 'n0', (s, t) => s % 4 === 0 && playDrum('kick', t, 0.6)],
  ['Caisse claire', 'Tac-tac', 'n2', (s, t) => s % 4 === 2 && playDrum('snare', t, 0.35)],
  ['Charleston', 'Maracas', 'n4', (s, t) => playDrum('hat', t, s % 2 ? 0.3 : 0.5)],
  ['Basse', 'Tuba', 'n9', (s, t) => [0, 3, 4, 6].includes(s % 8) && playSynth(R[s >> 3] - 12 + (s % 8 === 6 ? 7 : 0), { when: t, duration: 0.26, type: 'sawtooth', volume: 0.24, cut: 420 })],
  ['Piano', 'Piano', 'n11', (s, t) => s % 4 === 0 && CH[s >> 3].forEach((m) => playNote(m, { when: t, duration: 0.6, velocity: 0.36 }))],
  ['Mélodie', 'Flûte', 'n7', (s, t) => MEL[s] && soft(t, MEL[s], 0.3, 0.2, 5000)],
  ['Arpège', 'Guitare', 'n5', (s, t) => playNote(CH[s >> 3][[0, 1, 2, 1][s % 4]] + 12, { when: t, duration: 0.25, velocity: 0.2 })],
  ['Cordes', 'Violon', 'n0', (s, t) => s % 8 === 0 && CH[s >> 3].forEach((m) => playSynth(m, { when: t, duration: 2.1, type: 'sawtooth', volume: 0.035, cut: 1400, attack: 0.25 }))],
  ['Clochettes', 'Clochettes', 'n4', (s, t) => s % 8 === 4 && [0, 1, 2].forEach((k) => playSynth(CH[s >> 3][k] + 24, { when: t + k * 0.1, duration: 0.5, volume: 0.08, cut: 9000 }))],
  ['Chœur', 'Chorale', 'n11', (s, t) => s % 8 === 0 && playSynth(CH[s >> 3][1] + 12, { when: t, duration: 2.1, type: 'triangle', volume: 0.07, cut: 900, attack: 0.35 })],
  ['Contre-chant', '', 'n5', (s, t) => COUNTER[s] && soft(t, COUNTER[s], 0.9, 0.09, 1800)],
];
const EIGHTH = 0.3;
const off = new Set(); // parties coupées par la personne

let loop = 0;
let raf = 0;
export function stopBand() { clearInterval(loop); cancelAnimationFrame(raf); loop = 0; }
async function startBand(count, onframe, alive) {
  await Promise.all([audioReady(), loadPiano()]);
  if (!alive()) return;
  stopBand();
  let step = 0;
  const t0 = now() + 0.1;
  const pump = () => {
    while (t0 + step * EIGHTH < now() + 0.2) { for (let i = 0; i < count; i++) if (!off.has(i)) PART[i][3](step % 32, t0 + step * EIGHTH); step++; }
  };
  loop = setInterval(pump, 40);
  pump();
  const frame = () => { onframe(Math.max(0, (heard(performance.now()) - t0) / EIGHTH)); raf = requestAnimationFrame(frame); };
  frame();
}
document.addEventListener('visibilitychange', () => { if (document.hidden && loop) { stopBand(); document.dispatchEvent(new Event('groupe-arrete')); } });

const dressed = (i) => i < Math.floor(game().pts / STEP.enfant);

export function stage() {
  const child = kid(), got = members(), total = MEMBERS[child ? 'enfant' : 'adulte'];
  // Adulte : seulement les pistes gagnées et les suivantes, pour que l'accueil tienne sur un écran.
  const items = Array.from({ length: child ? total : Math.min(total, Math.max(4, got + 1)) }, (_, i) => {
    const has = i < got;
    const nom = has ? PART[i][child ? 1 : 0] : child ? '?' : 'À gagner';
    const b = h('button', { type: 'button', class: `${child ? 'mus' : `laneb ${PART[i][2]}`}${has ? '' : ' wait'}`, disabled: !has, 'aria-pressed': has ? String(!off.has(i)) : null,
      'aria-label': has ? `${child ? `${ARRIVAL[i]}, ` : ''}${nom}` : child ? 'Musicien à inviter' : 'Piste à gagner',
      onclick: () => { if (off.has(i)) off.delete(i); else off.add(i); b.classList.toggle('off', off.has(i)); b.setAttribute('aria-pressed', String(!off.has(i))); } },
      child && h('span', { html: animal(i, has && dressed(i)) }), h('span', {}, nom), !child && h('b', { html: has ? lane(i) : null }));
    if (!child && i === got - 1) b.classList.add('last');
    b.classList.toggle('off', off.has(i));
    return b;
  });
  const line = h('i', { class: 'playhead', hidden: true });
  const play = button('Écouter', () => {
    if (loop) { halt(); return; }
    play.lastChild.textContent = 'Arrêter';
    let last = -1;
    startBand(got, (x) => {
      line.hidden = false;
      line.style.left = `${((x % 32) / 32) * 100}%`;
      const n = Math.floor(x / 2);
      if (child && n !== last) { last = n; items.forEach((b, i) => { if (i < got && !off.has(i) && (i + n) % 2 === 0) { b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); } }); }
    }, () => play.isConnected);
  }, { kind: 'main small' });
  const halt = () => { stopBand(); play.lastChild.textContent = 'Écouter'; line.hidden = true; };
  document.addEventListener('groupe-arrete', halt, { once: true });
  const left = total - got;
  const text = !got ? (child ? 'Termine ta première leçon : l’ours viendra jouer du tambour !' : 'Votre première leçon ajoutera la grosse caisse.')
    : !left ? (child ? 'Ton orchestre est au complet !' : 'Votre morceau est complet.')
      : child ? `Encore ${left} musicien${left > 1 ? 's' : ''} à inviter. Une leçon, un musicien !` : `${got} piste${got > 1 ? 's' : ''} sur ${total}. Chaque leçon terminée en ajoute une.`;
  return h('section', { class: 'stage' },
    h('div', { class: 'row' }, h('h2', { class: 'grow' }, child ? 'Ton orchestre' : 'Votre morceau'), got > 0 && play),
    child ? h('div', { class: 'band' }, items) : h('div', { class: 'lanes' }, items, h('div', { class: 'track' }, line)),
    h('p', {}, text));
}

// Présente le musicien, ou la piste, que la leçon vient d'ajouter.
export function arrival(box) {
  const i = members() - 1, child = kid();
  off.delete(i);
  const title = child ? `${ARRIVAL[i]} rejoint ton orchestre !` : `Nouvelle piste : ${PART[i][0].toLowerCase()}`;
  const set = (on) => { if (on) off.delete(i); else off.add(i); a.classList.toggle('on', !on); b.classList.toggle('on', on); a.setAttribute('aria-pressed', String(!on)); b.setAttribute('aria-pressed', String(on)); };
  const a = button('Sans', () => set(false)), b = button('Avec', () => set(true), { kind: 'on' });
  fill(box, h('div', { class: 'arrival' },
    child ? h('div', { class: 'rays', html: animal(i, dressed(i)) }) : h('div', { class: `newlane ${PART[i][2]}` }, icon('rhythm')),
    h('h2', {}, title),
    h('p', { class: 'lead' }, child ? `Il manquait : ${PART[i][1].toLowerCase()}. Écoute la différence.` : i ? 'Le morceau gagne une voix. Comparez.' : 'Votre morceau commence ici.'),
    h('div', { class: 'row center' }, a, b)));
  speak(title).then(() => { if (box.isConnected) startBand(i + 1, () => {}, () => box.isConnected); });
  return () => { off.delete(i); stopBand(); };
}
