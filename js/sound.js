// Atelier du son. L'enfant fabrique la voix d'une créature, l'adulte sculpte un son. Cinq sons gardés par profil.
import { h, fill, header, button, speak, reminder, stars } from './ui.js';
import { state, save, kid, starsFor, recordStars, result } from './store.js';
import { noteName, noteClass } from './notes.js';
import { playPatch, cutHz, attackS, releaseS, onCustom, heard, now } from './audio.js';
import { run, silence } from './parts.js';

const PLACES = 5;
const K0 = { h: 0.45, p: 0.25, t: 0.15 };
export const A0 = { onde: 2, filtre: 0.62, reso: 0.2, att: 0.05, main: 0.7, rel: 0.3, vib: 0, echo: 0.15 };
// Les sons gardés servent aussi dans l'orchestre, l'arrangement et l'improvisation : [nom court, nom affiché].
onCustom((k) => state.sons[Number(k.slice(3))]);
export const mySounds = () => state.sons.map((S, i) => [`son${i}`, S.nom || `${'h' in S ? 'Créature' : 'Mon son'} ${i + 1}`]);
export const pickSound = (base, value, onpick) => state.sons.length > 0 && h('label', { class: 'monson' }, kid() ? 'Qui joue l’air ?' : 'Mélodie jouée par', h('select', { onchange: (e) => onpick(e.target.value) }, [...base, ...mySounds()].map(([k, n]) => h('option', { value: k, selected: k === value }, n))));
const lerp = (a, b, t) => a + (b - a) * t;
const any = (list) => list[Math.floor(Math.random() * list.length)];
const go = (to) => { location.hash = to; };
const isVoice = (S) => 'h' in S;
const seconds = (events) => Math.max(...events.map((e) => e[0])) + 0.7;

// Trois notes qui montrent le son : une question pour une créature, un accord brisé pour un synthé.
export function phrase(S) {
  const n = (m, d, dur) => [d, (t) => playing.push(playPatch(S, m, { when: t, duration: dur }))];
  if (isVoice(S)) { const m = Math.round(lerp(38, 79, S.h)); return [n(m, 0, 0.42), n(m + 4, 0.48, 0.3), n(m - 1, 0.84, 0.7)]; }
  const d = Math.max(0.35, attackS(S.att) + 0.1);
  return [48, 55, 60].map((m, i) => n(m, i * d, d));
}
let playing = [];
// Le bouton du son qu'on entend s'allume, et ses trois points suivent les trois notes.
let lit = null, timers = [];
const dark = () => { timers.forEach(clearTimeout); timers = []; lit?.classList.remove('joue'); lit?.querySelectorAll('.pas i').forEach((i) => i.classList.remove('on')); lit = null; };
const pas = () => h('span', { class: 'pas', 'aria-hidden': 'true' }, [0, 1, 2].map(() => h('i')));
const quiet = () => { dark(); silence(); playing.forEach((stop) => stop(true)); playing = []; };
const say = (S, el = null) => {
  quiet();
  const e = phrase(S), lag = Math.max(0, now() - heard(performance.now())); // la lumière attend que le son sorte
  run(e);
  if (el) {
    lit = el; el.classList.add('joue');
    e.forEach(([at], i) => timers.push(setTimeout(() => el.querySelectorAll('.pas i').forEach((x, k) => x.classList.toggle('on', k === i)), (at + 0.08 + lag) * 1000)));
    timers.push(setTimeout(dark, (seconds(e) + lag) * 1000));
  }
  return seconds(e);
};

/* ---------- Créature : sa forme raconte sa voix ---------- */
const mix = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('')}`;
export function artOf(S, open = false) {
  const R = lerp(88, 40, S.h), n = 26, amp = S.p * R * 0.42, x = 150, y = 262 - R - amp * 0.5;
  const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? R - amp * 0.12 : R + amp; return [x + r * Math.cos(a) * 1.08, y + r * Math.sin(a)].map((v) => v.toFixed(1)); });
  const c = S.h < 0.5 ? mix('#4a5fd0', '#1fa38a', S.h * 2) : mix('#1fa38a', '#f0862b', S.h * 2 - 1);
  const e = R * 0.2, w = R * 0.34, foot = y + R * 0.96, mean = S.p > 0.5;
  const eye = (k) => `<circle cx="${x + k * R * 0.36}" cy="${y - R * 0.16}" r="${e * 1.25}" fill="#fff"/><circle cx="${x + k * R * 0.33}" cy="${y - R * 0.14}" r="${e * 0.62}" fill="#17324a"/>${mean ? `<path d="M${x + k * R * 0.12} ${y - R * 0.36}L${x + k * R * 0.64} ${y - R * 0.52}" stroke="#17324a" stroke-width="${R * 0.1}" stroke-linecap="round"/>` : ''}`;
  const mouth = open
    ? `<ellipse cx="${x}" cy="${y + R * 0.4}" rx="${w}" ry="${R * 0.26}" fill="#17324a"/>${mean ? `<path d="M${x - w * 0.7} ${y + R * 0.22}l${w * 0.35} ${R * 0.18} ${w * 0.35}-${R * 0.18} ${w * 0.35} ${R * 0.18} ${w * 0.35}-${R * 0.18}z" fill="#fff"/>` : ''}`
    : `<path d="M${x - w} ${y + R * 0.32}q${w} ${lerp(R * 0.3, -R * 0.08, S.p)} ${w * 2} 0" fill="none" stroke="#17324a" stroke-width="${R * 0.1}" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 300 300" aria-hidden="true"><ellipse cx="150" cy="276" rx="${R * 1.05}" ry="9" fill="#17324a" opacity=".16"/><g class="${S.t > 0.08 ? 'shake' : ''}" style="--a:${(S.t * 7).toFixed(1)}px;--s:${lerp(0.34, 0.1, S.t).toFixed(2)}s"><path d="M${pts.map((p) => p.join(' ')).join('L')}Z" fill="${c}" stroke="${c}" stroke-width="${lerp(12, 2, S.p)}" stroke-linejoin="round"/><path d="M${x - R * 0.4} ${foot}V274M${x + R * 0.4} ${foot}V274" stroke="#17324a" stroke-width="${R * 0.13}" stroke-linecap="round"/>${eye(-1)}${eye(1)}${mouth}</g></svg>`;
}
function talker(S) {
  const b = h('button', { type: 'button', class: 'crea', 'aria-label': 'Faire parler la créature', onclick: () => b.talk() });
  let timer = 0;
  b.draw = (open) => { b.innerHTML = artOf(S, open); };
  b.talk = () => { const d = say(S, b); b.draw(true); clearTimeout(timer); timer = setTimeout(() => b.draw(false), d * 1000); };
  b.draw(false);
  return b;
}
const SLIDES = [['h', 'Grave', 'Aigu', 'n9', ['grave', 'aiguë']], ['p', 'Rond', 'Piquant', 'n0', ['ronde', 'piquante']], ['t', 'Calme', 'Tremblant', 'n4', ['calme', 'tremblante']]];
const slides = (S, c, step = 0.01) => SLIDES.map(([k, a, b, color]) => {
  const i = h('input', { type: 'range', min: 0, max: 1, step, value: S[k], 'aria-label': `${a} ou ${b}`, oninput: () => { S[k] = Number(i.value); c.draw(false); }, onchange: () => c.talk() });
  return h('label', { class: `sl ${color}` }, h('span', {}, a), i, h('span', {}, b));
});

/* ---------- Image du son ---------- */
// Amplitude de l'harmonique n après le filtre, pour un do grave.
function harmonic(S, n) {
  const odd = n % 2;
  const a = [n === 1 ? 1 : 0, odd ? (n % 4 === 1 ? 1 : -1) / (n * n) : 0, 1 / n, odd ? 1 / n : 0][S.onde];
  const x = (n * 130.8) / cutHz(S.filtre), q = 0.7 + S.reso * 6;
  return a / Math.sqrt((1 - x * x) ** 2 + (x / q) ** 2);
}
// view() : 'son' (onde et harmoniques), 'env' (volume), 'mov' (vibrato et écho).
export function scope(S, view) {
  const c = h('canvas', { class: 'scope', role: 'img', 'aria-label': 'Image du son' });
  c.draw = () => {
    const W = c.clientWidth, H = c.clientHeight, r = Math.min(3, devicePixelRatio || 1);
    if (!W) return;
    const x = c.getContext('2d');
    c.width = W * r; c.height = H * r; x.scale(r, (H / 168) * r); x.lineJoin = 'round'; x.lineCap = 'round'; x.lineWidth = 3;
    x.font = '650 12px Bricolage, sans-serif';
    const text = (s, a, b) => { x.fillStyle = '#b9c5da'; x.fillText(s, a, b); };
    const bar = (a, b, w, v, color) => { x.fillStyle = color; x.fillRect(a, b - v, w, v); };
    const line = (f, y, tall) => { x.strokeStyle = '#f3c62f'; x.beginPath(); for (let i = 0; i <= W - 28; i++) x.lineTo(14 + i, y - f(i / (W - 28)) * tall); x.stroke(); };
    if (view() === 'env') {
      const a = attackS(S.att), rel = releaseS(S.rel), T = 4.2, on = 1.6;
      const level = (t) => (t < a ? t / a : S.main + (1 - S.main) * Math.exp(-(t - a) / 0.18));
      bar(14, 152, ((W - 28) * on) / T, 122, '#ffffff14');
      text('Volume dans le temps', 14, 20); text('touche tenue', 20, 146);
      line((u) => { const t = u * T; return t < on ? level(t) : level(on) * Math.exp((-3 * (t - on)) / rel); }, 150, 112);
    } else if (view() === 'mov') {
      text('Hauteur', 14, 20);
      line((u) => Math.sin(u * 34) * S.vib, 66, 34);
      text('Échos', 14, 116);
      const w = (W - 80) / 6;
      for (let i = 0; i < 6; i++) bar(66 + i * w, 154, w * 0.6, Math.max(2, 44 * (i ? S.echo * 0.8 * (0.2 + S.echo * 0.4) ** (i - 1) : 1)), i ? '#4a7fe0' : '#f3c62f');
    } else {
      const A = Array.from({ length: 28 }, (_, i) => harmonic(S, i + 1));
      const f = (u) => A.reduce((s, a, i) => s + a * Math.sin(4 * Math.PI * u * (i + 1)), 0);
      let top = 0.4;
      for (let i = 0; i < 200; i++) top = Math.max(top, Math.abs(f(i / 200)));
      line((u) => f(u) / top, 54, 40);
      text('Harmoniques', 14, 118);
      const w = (W - 28) / 16;
      for (let i = 0; i < 16; i++) bar(14 + i * w, 158, w - 4, Math.max(2, 34 * Math.sqrt(Math.min(1, Math.abs(A[i])))), i ? '#4a7fe0' : '#e5484d');
    }
  };
  if (window.ResizeObserver) new ResizeObserver(c.draw).observe(c); else requestAnimationFrame(c.draw);
  document.fonts?.ready.then(c.draw);
  return c;
}

/* ---------- Réglages ---------- */
const comma = (v) => v.toFixed(1).replace('.', ',');
const time = (s) => (s < 1 ? `${Math.round(s * 1000)} ms` : `${comma(s)} s`);
const pct = (v) => `${Math.round(v * 100)} %`;
// Nom, affichage, explication, puis ce qu'on dit quand le réglage est trop bas ou trop haut.
const PAR = {
  filtre: ['Filtre', (v) => (cutHz(v) < 1000 ? `${Math.round(cutHz(v))} Hz` : `${comma(cutHz(v) / 1000)} kHz`), 'Coupe les aigus au-dessus de cette fréquence.', 'trop fermé', 'trop ouvert'],
  reso: ['Résonance', pct, 'Renforce les harmoniques au bord du filtre.'],
  att: ['Attaque', (v) => time(attackS(v)), 'Temps pour atteindre le volume maximal.', 'trop rapide', 'trop lente'],
  main: ['Maintien', pct, 'Volume tant que la touche est tenue.'],
  rel: ['Relâche', (v) => time(releaseS(v)), 'Temps d’extinction après la touche.', 'trop courte', 'trop longue'],
  vib: ['Vibrato', (v) => `${Math.round(v * 90)} cents`, 'Fait osciller la hauteur.', 'trop discret', 'trop fort'],
  echo: ['Écho', pct, 'Répète le son, de plus en plus faible.'],
};
export function par(S, k, change, after = null, brief = false) {
  const [name, show, why] = PAR[k];
  const out = h('output', {}, show(S[k]));
  const i = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: S[k], 'aria-label': name, oninput: () => { S[k] = Number(i.value); out.textContent = show(S[k]); i.setAttribute('aria-valuetext', show(S[k])); change(); }, onchange: () => after?.() });
  return h('label', { class: 'par' }, h('strong', {}, name), i, out, !brief && h('span', {}, why));
}
const WAVE_NAMES = ['Sinus', 'Triangle', 'Scie', 'Carré'];
const SHAPES = ['M2 10c7-13 13-13 20 0s13 13 20 0', 'M2 10L12 2 32 18 42 10', 'M2 18L22 2v16L42 2v16', 'M2 18V2h20v16h20V2'];
export function waves(S, change) {
  const btns = WAVE_NAMES.map((n, i) => h('button', { type: 'button', 'aria-pressed': String(S.onde === i), onclick: () => { S.onde = i; btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); change(); } },
    h('span', { html: `<svg viewBox="0 0 44 20" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${SHAPES[i]}"/></svg>` }), n));
  return h('div', { class: 'seg waves', role: 'group', 'aria-label': 'Forme d’onde' }, btns);
}
function keyboard(S) {
  return h('div', { class: 'kb' }, [48, 50, 52, 53, 55, 57, 59, 60].map((m) => {
    let stop = null;
    const up = () => { stop?.(); stop = null; b.classList.remove('down'); };
    const down = () => { up(); stop = playPatch(S, m); playing.push(stop); b.classList.add('down'); };
    const b = h('button', { type: 'button', class: noteClass(m), onpointerdown: (e) => { e.preventDefault(); down(); }, onpointerup: up, onpointerleave: up, onpointercancel: up, onblur: up,
      onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down(); } }, onkeyup: up }, noteName(m));
    return b;
  }));
}

/* ---------- Banque ---------- */
const nameOf = (S, i) => S.nom || `${kid() ? 'Créature' : 'Son'} ${i + 1}`;
const bank = (onpick, choosing = false) => h('div', { class: 'bank' }, Array.from({ length: PLACES }, (_, i) => {
  const S = state.sons[i];
  const b = h('button', { type: 'button', class: S ? '' : 'empty', disabled: !S, 'aria-label': S ? `${choosing ? 'Remplacer ' : ''}${nameOf(S, i)}` : 'Place libre', onclick: () => onpick(i) }, S && !kid() && nameOf(S, i));
  if (S && kid()) b.innerHTML = artOf(S);
  return b;
}));
function store(S, i) {
  const fresh = i >= state.sons.length;
  const sons = [...state.sons];
  sons[i] = { ...S };
  save({ sons });
  if (fresh) result({ id: 'son/atelier', n: 0 });
  go('son');
}

export function soundScreen(root, arg) {
  const [place, slot] = (arg || '').split('-');
  const body = h('div', { class: 'game sound' });
  const show = (...parts) => { quiet(); fill(body, ...parts.flat()); window.scrollTo(0, 0); };
  const top = (title, back = '#son') => root.append(header(title, back), body);
  const at = slot !== undefined && state.sons[slot] && isVoice(state.sons[slot]) === kid() ? Number(slot) : null;

  if (place === 'atelier') (kid() ? maker : synth)();
  else if (kid() && place === 'voix') guess();
  else if (!kid() && (place === 'modele' || place === 'modele2')) match(place);
  else menu();
  return quiet;

  function menu() {
    top(kid() ? 'La fabrique de voix' : 'Atelier du son', '#jouer');
    const row = (id, name, text) => h('a', { class: 'level', href: `#son/${id}`, style: 'text-decoration:none' }, h('strong', {}, name), h('span', {}, text), id !== 'atelier' && stars(starsFor(`son/${id}`)));
    const n = state.sons.length;
    show(h('p', { class: 'lead' }, kid() ? 'Invente des voix de robots et de monstres !' : 'Partez d’une onde simple et sculptez-la.'),
      h('div', { class: 'levels' }, kid()
        ? [row('atelier', 'Fabrique une voix', 'Trois boutons, une créature'), row('voix', 'Qui a parlé ?', 'Refais la voix cachée')]
        : [row('atelier', 'Atelier libre', 'Onde, enveloppe, mouvement'), row('modele', 'Retrouver un son', 'Trois réglages à refaire à l’oreille'), row('modele2', 'Retrouver un son, plus loin', 'Cinq réglages, avec relâche et vibrato')]),
      h('section', {}, h('h2', {}, kid() ? 'Mes créatures' : 'Votre banque'), bank((i) => go(`son/atelier-${i}`)),
        h('p', { class: 'note', style: 'margin-top:8px' }, n ? (kid() ? 'Touche une créature pour la changer.' : 'Touchez un son pour le jouer ou le modifier.') : kid() ? 'Tes créatures viendront ici.' : 'Les sons que vous gardez apparaîtront ici.')));
    if (kid()) speak('Invente des voix de robots et de monstres !');
  }

  // Garder un son : la même place s'il existe déjà, sinon une place libre, sinon on demande laquelle remplacer.
  function keep(S, i = at, from = null) {
    if (i === null && state.sons.length >= PLACES) {
      const t = kid() ? 'Quelle créature s’en va ?' : 'Quel son remplacer ?';
      show(h('h2', {}, t), h('p', { class: 'lead' }, kid() ? 'Tes cinq places sont prises. Touche celle à remplacer.' : 'Les cinq places sont prises. Touchez le son à remplacer.'), bank((k) => store(S, k), true), button(kid() ? 'Je les garde toutes' : 'Ne rien remplacer', from, { kind: 'quiet' }));
      speak(t);
    } else store(S, i ?? state.sons.length);
  }
  function remove(label) {
    if (at === null) return null;
    let armed = false;
    const b = button(label, () => { if (!armed) { armed = true; b.lastChild.textContent = 'Confirmer'; return; } save({ sons: state.sons.filter((_, i) => i !== at) }); go('son'); }, { kind: 'quiet' });
    return b;
  }

  /* ---------- Enfant ---------- */
  function maker() {
    const S = at === null ? { ...K0 } : { ...state.sons[at] };
    const c = talker(S);
    top('Fabrique une voix');
    const draw = () => show(c, h('p', { class: 'note', style: 'text-align:center' }, 'Touche la créature pour l’entendre.'), slides(S, c),
      button('Garder cette créature', () => keep(S, at, draw), { kind: 'main go' }), remove('Enlever cette créature'));
    draw();
    speak('Bouge les trois boutons, et touche la créature pour l’entendre.');
  }
  function guess() {
    const T = {};
    do for (const k of 'hpt') T[k] = any([0, 0.5, 1]); while (T.h + T.p + T.t === 1.5 && T.h === T.p);
    const S = { h: 0.5, p: 0.5, t: 0.5 };
    let tries = 0;
    const c = talker(S);
    if (!body.isConnected) top('Qui a parlé ?');
    body.dataset.but = JSON.stringify(T); // réponse, lue par les tests
    const ask = () => show(h('div', { class: 'two' }, h('figure', {}, h('button', { type: 'button', class: 'hid', 'aria-label': 'Écouter la voix cachée', onclick: (e) => say(T, e.currentTarget) }, '?'), 'La voix cachée'), h('figure', {}, c, 'La tienne')),
      h('p', { class: 'lead', style: 'text-align:center' }, 'Touche le « ? », puis règle ta créature pour qu’elle parle pareil.'), slides(S, c, 0.5), button('C’est elle !', check, { kind: 'main go' }), reminder('son/voix'));
    const check = () => {
      const bad = SLIDES.filter(([k]) => S[k] !== T[k]);
      const t = talker(T);
      const title = !bad.length ? 'C’est exactement elle !' : bad.length < 3 ? 'Presque ! Réécoute les deux.' : 'Écoute encore, tu vas trouver.';
      tries++;
      show(h('div', { class: 'two' }, h('figure', {}, t, 'La voix cachée'), h('figure', {}, talker(S), 'La tienne')), h('h2', { style: 'text-align:center', role: 'status' }, title),
        bad.length ? h('p', { class: 'lead', style: 'text-align:center' }, bad.map(([k, , , , w]) => `Elle est plus ${w[S[k] < T[k] ? 1 : 0]}.`).join(' ')) : h('div', { class: 'end' }, stars(Math.max(1, 4 - tries))),
        h('div', { class: 'row center', style: 'margin-top:auto' }, bad.length ? button('Corriger', ask, { kind: 'main' }) : button('Une autre voix', guess, { kind: 'main' }), bad.length ? button('Une autre voix', guess, { kind: 'quiet' }) : h('a', { class: 'btn quiet', href: '#son', style: 'text-decoration:none' }, 'Autres jeux')));
      if (bad.length) t.talk(); else recordStars('son/voix', Math.max(1, 4 - tries));
      speak(title);
    };
    ask();
    speak('Touche le point d’interrogation, puis règle ta créature pour qu’elle parle pareil.');
  }

  /* ---------- Adulte ---------- */
  function synth() {
    const S = at === null ? { ...A0 } : { ...state.sons[at] };
    let tab = 'son';
    const pic = scope(S, () => tab);
    const GROUPS = [['son', 'Onde', () => [waves(S, () => { pic.draw(); quiet(); run([[0, (t) => playing.push(playPatch(S, 48, { when: t, duration: 0.5 }))]]); }), par(S, 'filtre', pic.draw), par(S, 'reso', pic.draw)]],
      ['env', 'Enveloppe', () => ['att', 'main', 'rel'].map((k) => par(S, k, pic.draw))], ['mov', 'Mouvement', () => ['vib', 'echo'].map((k) => par(S, k, pic.draw))]];
    const choose = (id) => { tab = id; GROUPS.forEach(([g], i) => { groups[i].classList.toggle('act', g === id); seg.children[i].setAttribute('aria-pressed', String(g === id)); }); pic.draw(); };
    const seg = h('div', { class: 'seg pick', role: 'group', 'aria-label': 'Réglages' }, GROUPS.map(([id, n]) => h('button', { type: 'button', onclick: () => choose(id) }, n)));
    // Sur grand écran les trois groupes sont visibles : l'image suit celui qu'on touche.
    const groups = GROUPS.map(([id, n, make]) => h('div', { onpointerdown: () => { if (tab !== id) choose(id); }, onfocusin: () => { if (tab !== id) choose(id); } }, h('h2', {}, n), make()));
    top(at === null ? 'Atelier libre' : nameOf(S, at));
    body.classList.add('synth');
    const edit = () => { show(pic, seg, h('div', { class: 'ctls' }, groups), keyboard(S), button(at === null ? 'Garder ce son' : 'Enregistrer', naming, { kind: 'main' }), remove('Supprimer ce son')); choose(tab); };
    const naming = () => {
      const input = h('input', { type: 'text', maxlength: 14, value: S.nom || `Son ${(at ?? state.sons.length) + 1}`, 'aria-label': 'Nom du son' });
      const done = () => { S.nom = input.value.trim(); if (S.nom) keep(S, at, edit); else input.focus(); };
      show(h('h2', {}, 'Donnez-lui un nom'), h('form', { class: 'game', style: 'padding:0', onsubmit: (e) => { e.preventDefault(); done(); } }, input, h('div', { class: 'row' }, button('Garder', done, { kind: 'main' }), button('Retour', edit, { kind: 'quiet' }))));
      input.select();
    };
    edit();
  }
  function match(id) {
    const more = id === 'modele2';
    const keys = more ? ['filtre', 'att', 'rel', 'vib'] : ['filtre', 'att'];
    const T = { ...A0, echo: 0, onde: any([0, 1, 2, 3]), att: any([0, 0.4, 0.8]) };
    T.filtre = T.onde < 2 ? 0.6 : any([0.25, 0.5, 0.85]); // sinus et triangle ont trop peu d'aigus pour juger le filtre finement
    if (more) { T.rel = any([0.1, 0.45, 0.8]); T.vib = any([0, 0.4, 0.9]); }
    const S = { ...A0, echo: 0, onde: 0, filtre: 0.6, att: 0.2 };
    const pic = scope(S, () => 'son');
    let tries = 0;
    if (!body.isConnected) top('Retrouver un son');
    body.dataset.but = JSON.stringify(T); // réponse, lue par les tests
    const pair = () => h('div', { class: 'two duo' }, [['Le modèle', T, 'lui'], ['Le vôtre', S, 'moi']].map(([t, X, c]) => { const b = button(t, () => say(X, b), { ic: 'play' }); b.classList.add(c); b.append(pas()); return b; }));
    const verdict = (k) => {
      if (k === 'filtre' && T.onde < 2 && S.filtre >= 0.4) return 'juste';
      const d = S[k] - T[k];
      return Math.abs(d) < (k === 'vib' ? 0.2 : 0.15) ? 'juste' : PAR[k][d < 0 ? 3 : 4];
    };
    const ask = () => show(pair(), pic, waves(S, pic.draw), keys.map((k) => par(S, k, pic.draw, null, true)),
      h('p', { class: 'note' }, 'L’image montre votre son, jamais le modèle.'), button('Comparer', compare, { kind: 'main go' }), reminder(`son/${id}`));
    const compare = () => {
      const rows = [['Onde', S.onde === T.onde ? 'juste' : 'autre forme'], ...keys.map((k) => [PAR[k][0], verdict(k)])];
      const good = rows.filter((r) => r[1] === 'juste').length, won = good === rows.length;
      tries++;
      const table = (list) => h('div', { class: 'facts', style: 'width:100%' }, list.map(([a, b]) => h('p', {}, h('strong', {}, a), h('span', { class: b === 'juste' ? 'right2' : 'wrong2' }, b))));
      const answer = () => { recordStars(`son/${id}`, 0); show(h('div', { class: 'end wide' }, h('h2', {}, 'Les réglages du modèle'), h('div', { class: 'facts', style: 'width:100%' }, [['Onde', WAVE_NAMES[T.onde]], ...keys.map((k) => [PAR[k][0], PAR[k][1](T[k])])].map(([a, b]) => h('p', {}, h('strong', {}, a), h('span', {}, b)))), pair(), button('Autre son', () => match(id), { kind: 'main' }))); };
      show(h('div', { class: 'end wide' }, won && stars(Math.max(1, 4 - tries)), h('h2', { role: 'status' }, won ? 'Son retrouvé' : `${good} réglage${good > 1 ? 's' : ''} sur ${rows.length}`), table(rows), pair(),
        h('div', { class: 'row center' }, won ? button('Autre son', () => match(id), { kind: 'main' }) : button('Corriger', ask, { kind: 'main' }), won ? h('a', { class: 'btn quiet', href: '#son', style: 'text-decoration:none' }, 'Autres exercices') : tries > 1 && button('Voir la réponse', answer, { kind: 'quiet' }))));
      if (won) recordStars(`son/${id}`, Math.max(1, 4 - tries));
    };
    ask();
  }
}
