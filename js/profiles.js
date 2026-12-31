// Page d'entrée : sept arcs à jouer, puis « Qui joue ? ». Et la fiche d'un profil.
import { h, fill, header, button } from './ui.js';
import { profiles, pick, addProfile, editProfile, removeProfile } from './store.js';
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

/* ---------- Sept arcs, du do (dehors) au si (au centre) ---------- */
const SEVEN = [['do', '--do', 60, '#fff'], ['ré', '--re', 62, '#1a1206'], ['mi', '--mi', 64, '#1a1206'], ['fa', '--fa', 65, '#101a06'], ['sol', '--sol', 67, '#03130f'], ['la', '--la', 69, '#fff'], ['si', '--si', 71, '#14051a']];
// Animal, arc, angle, taille.
const SEATS = [[0, 0, 130, 60], [2, 2, 146, 50], [6, 2, 112, 50], [7, 0, 50, 60], [1, 5, 70, 46], [8, 0, 90, 54], [3, 2, 40, 52]];
function hall() {
  const cx = 195, cy = 330, R = (i) => 182 - i * 22.5;
  let s = SEVEN.map(([n, c], i) => `<path class="arc" data-i="${i}" role="button" tabindex="0" aria-label="${n}" d="M${cx - R(i)} ${cy}A${R(i)} ${R(i)} 0 0 1 ${cx + R(i)} ${cy}" fill="none" stroke="var(${c})" stroke-width="21.500"/>`).join('');
  s += SEVEN.map(([n, , , ink], i) => `<text x="${cx - R(i)}" y="${cy - 5}" fill="${ink}" text-anchor="middle">${n}</text>`).join('');
  s += SEATS.map(([a, ring, angle, w]) => {
    const t = (angle * Math.PI) / 180, x = cx + R(ring) * Math.cos(t), y = cy - R(ring) * Math.sin(t);
    return `<g class="an" data-i="${ring}"><svg x="${x - w / 2}" y="${y - w * 0.82}" width="${w}" height="${w * 1.1}" ${animal(a, a % 2 === 0).slice(4)}</g>`;
  }).join('');
  const el = h('div', { html: `<svg class="hall" viewBox="0 70 390 260" role="group" aria-label="Sept arcs à jouer, du do au si">${s}</svg>` });
  const hit = (i) => {
    playNote(SEVEN[i][2], { duration: 1.1 });
    for (const e of el.querySelectorAll(`[data-i="${i}"]`)) { e.classList.remove('hit'); e.getBoundingClientRect(); e.classList.add('hit'); }
  };
  el.querySelectorAll('.arc').forEach((p, i) => {
    p.addEventListener('pointerdown', () => hit(i));
    p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(i); } });
  });
  return el;
}

export function frontScreen(root, install) {
  loadPiano();
  const desk = h('div', { class: 'desk' });
  const foot = (action) => h('div', { class: 'links' }, h('span', {}, `v${VERSION}`), install && h('button', { type: 'button', onclick: install }, 'Installer l’application'), ...[action].flat());
  const paint = (editing) => {
    const list = profiles();
    if (!list.length) {
      fill(desk, h('h2', {}, 'Apprendre la musique en jouant'),
        h('p', { class: 'lead' }, 'Des leçons de deux minutes, un piano, une batterie et votre voix. Pour les enfants et les adultes, sans compte.'),
        h('a', { class: 'btn main start', href: '#profil/nouveau' }, 'Commencer'), restoreButton('Reprendre une sauvegarde', (m, ok) => { notice(m); if (ok) paint(false); }, 'quiet'), foot(h('span', {}, 'Rien n’est envoyé')));
      return;
    }
    fill(desk, h('h2', {}, editing ? 'Quel profil modifier ?' : 'Qui joue ?'),
      h('div', { class: `faces${editing ? ' edit' : ''}` }, list.map((p) => h('button', { type: 'button', onclick: () => { if (editing) go(`#profil/${p.id}`); else { pick(p.id); go(''); } } },
        face(p), h('span', {}, p.nom, h('small', {}, p.mode === 'enfant' ? 'Enfant' : 'Adulte')))),
      !editing && h('a', { href: '#profil/nouveau' }, h('span', { class: 'face new', 'aria-hidden': 'true' }, '+'), h('span', {}, 'Ajouter'))),
      foot([list.some((p) => p.mode === 'enfant') && h('a', { href: '#parents' }, 'Espace parents'), h('button', { type: 'button', onclick: () => paint(!editing) }, editing ? 'Terminé' : 'Modifier les profils')]));
  };
  paint(false);
  root.append(h('div', { class: 'front' }, h('div', { class: 'left' }, h('h1', { html: 'École <br>de musique' }), h('p', { class: 'sub' }, 'Touchez les couleurs, ça joue.'), hall()), desk));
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
  let sure = false;
  const erase = old && button('Supprimer ce profil', () => {
    if (!sure) { sure = true; erase.lastChild.textContent = `Effacer ${old.nom} et toute sa progression ?`; return; }
    removeProfile(id);
    dropTakesOf(id).catch(() => { /* rien d'enregistré */ });
    go('#joueurs');
  }, { kind: 'quiet warn' });
  root.append(header(old ? 'Modifier le profil' : 'Nouveau profil', '#joueurs'), h('div', { class: 'game' },
    h('div', { class: 'field' }, h('strong', {}, 'Prénom'), input),
    h('div', { class: 'field' }, h('strong', {}, 'Mode'), h('div', { class: 'switch' }, modes), why),
    h('div', { class: 'field' }, h('strong', {}, 'Image'), picks), ok, erase || ''));
  root.querySelector('.bar a[href="#reglages"]')?.remove();
  paint();
}
