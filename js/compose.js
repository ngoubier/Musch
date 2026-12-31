// Composer : l'adulte écrit sur une portée au-dessus des accords, l'enfant choisit à l'oreille morceau par morceau.
import { h, fill, header, button, speak, reminder } from './ui.js';
import { state, save, kid, recordStars } from './store.js';
import { audioReady, loadOrchestra, loadPiano, now, playInstrument, playNote } from './audio.js';
import { run, silence, CLEF } from './parts.js';
import { chordName, redraw } from './chords.js';
import { noteName, noteClass } from './notes.js';

const MAX = 12; // mélodies gardées par profil
// Accords de do majeur, dans l'ordre des degrés comme dans chords.js. Le violoncelle joue la première note.
const CHORDS = [[36, 60, 64, 67], [38, 62, 65, 69], [40, 59, 64, 67], [41, 60, 65, 69], [43, 59, 62, 67], [45, 60, 64, 69]];
// Un accord : basse, puis piano sur chaque moitié de mesure.
const backing = (c, at, beat, low = 0) => [
  [at, (t) => playInstrument('cello', CHORDS[c][0], { when: t, duration: beat * 3.7, velocity: 0.5 })],
  ...[0, 2].flatMap((k) => CHORDS[c].slice(1).map((m) => [at + k * beat, (t) => playNote(m - low, { when: t, duration: beat * 1.8, velocity: k ? 0.36 : 0.46 })])),
];

/* ---------- Adulte : durées en doubles croches, hauteurs de 0 = do grave à 7 = do aigu ---------- */
const SCALE = [60, 62, 64, 65, 67, 69, 71, 72];
const DURATIONS = [[16, 'Ronde'], [8, 'Blanche'], [4, 'Noire'], [2, 'Croche'], [1, 'Double']];
const LENGTHS = [16, 12, 8, 6, 4, 3, 2, 1];
const dotted = (d) => d === 12 || d === 6 || d === 3;
const inside = (p, c) => CHORDS[c].slice(1).some((m) => m % 12 === SCALE[p] % 12);
const members = (c) => [0, 1, 2].map((k) => noteName(SCALE[(c + 2 * k) % 7])).join(' ');
const filled = (bar) => bar.n.reduce((a, x) => a + x.d, 0);
const beats = (d) => { const w = Math.floor(d / 4), r = ['', 'un quart', 'un demi', 'trois quarts'][d % 4]; return w ? `${w} temps${r ? ` et ${r}` : ''}` : r === 'un demi' ? 'un demi-temps' : `${r} de temps`; };
const emptyBars = () => [0, 5, 3, 4, 0, 5, 4, 0].map((c) => ({ c, n: [] }));

// Sons d'un thème, prêts pour run(). marks(position en doubles croches) suit la lecture.
export function themeSound(bars, { bpm = 86, chords = true, marks = null } = {}) {
  const s = 15 / bpm;
  return bars.flatMap((bar, i) => {
    let at = i * 16;
    const out = chords ? backing(bar.c, at * s, s * 4) : [];
    for (const { d, h: p } of bar.n) {
      if (p !== null) out.push([at * s, (t) => playInstrument('clar', SCALE[p], { when: t, duration: d * s, velocity: 0.78 })]);
      if (marks) { const pos = at; out.push([at * s, (t) => marks(pos, t)]); }
      at += d;
    }
    if (marks && !bar.n.length) out.push([i * 16 * s, (t) => marks(i * 16, t)]);
    return out;
  });
}
// Un conseil à la fois, une fois les huit mesures remplies.
export function review(bars) {
  const clash = bars.map((b, i) => (b.n[0]?.h !== null && b.n[0] && !inside(b.n[0].h, b.c) ? i + 1 : 0)).filter(Boolean);
  const last = bars[7].n.at(-1)?.h, shapes = bars.map((b) => b.n.map((x) => x.d).join());
  if (last !== 0 && last !== 7) return [false, `Huit mesures ! La fin reste ouverte : terminez sur ${noteName(60)} si vous voulez conclure.`];
  if (clash.length > 2) return [false, `Mesures ${clash.join(', ')} : la première note n’est pas dans l’accord. Essayez une note verte.`];
  if (new Set(shapes).size === 8) return [false, 'Chaque mesure a un rythme différent. Reprenez-en un : l’oreille aime reconnaître.'];
  return [true, 'Votre thème se tient : un rythme qui revient, des appuis sur les accords, une vraie fin.'];
}
const PATTERNS = [[6, 2, 8], [4, 4, 8], [4, 2, 2, 8], [12, 4], [2, 2, 4, 4, 4], [3, 1, 4, 8], [4, 8, 4]];
const any = (list) => list[Math.floor(Math.random() * list.length)];
// Une mesure proposée : elle part d'une note de l'accord et y revient, par petits pas.
function idea(c) {
  const good = SCALE.map((_, p) => p).filter((p) => inside(p, c)), r = any(PATTERNS);
  let p = any(good);
  return r.map((d, i) => {
    if (i === r.length - 1) p = good.reduce((a, x) => (Math.abs(x - p) < Math.abs(a - p) ? x : a));
    const n = { d, h: p };
    p = Math.max(0, Math.min(7, p + any([1, -1, 1, -1, 2, -2])));
    return n;
  });
}

/* ---------- Portée de deux mesures ---------- */
const yOf = (p) => 101 - p * 4.5;
const path = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const solid = (d) => `<path d="${d}" fill="currentColor"/>`;
const beam = (a, b, y, w) => `<path d="M${a} ${y}H${b}" stroke="currentColor" stroke-width="${w}"/>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.800" fill="currentColor"/>`;
function rest(d, x) {
  if (d >= 8) return solid(`M${x - 5} ${d === 16 ? 65 : 69.5}h10v4.500h-10z`);
  if (d >= 4) return path(`M${x - 3} 60l6 8c-5 4-4 6 1 11-5-2-8 1-4 6`, 2.2);
  const hook = (y) => `<circle cx="${x - 2}" cy="${y}" r="2.500" fill="currentColor"/>${path(`M${x - 2} ${y + 2}c3 1 6-1 7-4`, 1.7)}`;
  return hook(69) + path(`M${x + 5} 67l-5 ${d === 1 ? 22 : 17}`, 1.7) + (d === 1 ? hook(77) : '');
}
// Dessine une mesure ; renvoie le dessin et la place de chaque note.
function drawBar(bar, x0, w, chosen) {
  const step = (w - 20) / 16, groups = [];
  let t = 0, s = '';
  const notes = bar.n.map((n, i) => { const o = { ...n, i, t, x: x0 + 13 + t * step }; t += n.d; return o; });
  // Les croches et doubles croches d'un même temps partagent une barre.
  for (const n of notes) {
    const g = groups.at(-1), short = (x) => x.h !== null && x.d < 4;
    if (g && short(n) && short(g[0]) && n.t >> 2 === g[0].t >> 2) g.push(n); else groups.push([n]);
  }
  for (const g of groups) {
    const tag = (n, inner) => `<g class="ink${n.i === chosen ? ' chosen' : ''}" data-at="${n.t}">${inner}</g>`;
    if (g[0].h === null) { const n = g[0]; s += tag(n, rest(n.d, n.x) + (dotted(n.d) ? dot(n.x + 9, 70) : '')); continue; }
    const down = g.reduce((a, n) => a + n.h, 0) / g.length >= 6, dir = down ? -1 : 1;
    const ys = g.map((n) => yOf(n.h)), end = down ? Math.max(...ys) + 28 : Math.min(...ys) - 28, stem = (n) => n.x + dir * 4.6;
    for (const n of g) {
      const y = yOf(n.h), open = n.d >= 8;
      let k = n.h === 0 ? beam(n.x - 9, n.x + 9, y, 1) : '';
      k += `<ellipse cx="${n.x}" cy="${y}" rx="5" ry="3.800" transform="rotate(-20 ${n.x} ${y})" ${open ? 'fill="none" stroke="currentColor" stroke-width="1.800"' : 'fill="currentColor"'}/>`;
      if (n.d < 16) k += `<path d="M${stem(n)} ${y - dir}V${end}" stroke="currentColor" stroke-width="1.500"/>`;
      if (dotted(n.d)) k += dot(n.x + 9, y - 2);
      if (g.length === 1 && n.d < 4) for (let q = 0; q < (n.d === 1 ? 2 : 1); q++) k += path(`M${stem(n)} ${end + dir * q * 7}q1 ${dir * 6} 6 ${dir * 9}q2 ${dir * 4} 0 ${dir * 8}`, 2);
      s += tag(n, k);
    }
    if (g.length > 1) {
      s += beam(stem(g[0]) - 0.7, stem(g.at(-1)) + 0.7, end, 3.6);
      g.forEach((n, i) => {
        if (n.d !== 1) return;
        const y = end + dir * 5.5;
        if (g[i + 1]?.d === 1) s += beam(stem(n), stem(g[i + 1]), y, 3.2);
        else if (g[i - 1]?.d !== 1) s += beam(stem(n), stem(n) + (i ? -6 : 6), y, 3.2);
      });
    }
  }
  return { s, notes, x: x0 + 13 + t * step, t };
}
const glyph = (d) => `<svg viewBox="0 0 24 34" aria-hidden="true"><ellipse cx="11" cy="27" rx="5.500" ry="4.200" transform="rotate(-20 11 27)" ${d >= 8 ? 'fill="none" stroke="currentColor" stroke-width="2"' : 'fill="currentColor"'}/>${d < 16 ? '<path d="M16 25V3" stroke="currentColor" stroke-width="1.800"/>' : ''}${d <= 2 ? path('M16 3q1 5 5 7q2 3 0 7', 2) : ''}${d === 1 ? path('M16 10q1 5 5 7q2 3 0 7', 2) : ''}</svg>`;

/* ---------- Enfant : morceaux de 8 temps, rang 5 = la maison ---------- */
const PITCH = [84, 81, 79, 76, 74, 72, 69, 67], X = null;
const STARTS = [
  ['Ça monte', [[5, X, 4, X, 3, 2, 1, X], [5, 4, 3, X, 2, X, 1, X], [5, 5, 3, 3, 2, X, 1, X]]],
  ['Ça descend', [[1, X, 2, X, 3, 4, 3, X], [1, 2, 3, X, 4, X, 3, X], [2, 2, 3, 3, 4, X, 3, X]]],
  ['Ça saute', [[5, X, 2, X, 4, X, 1, X], [3, 1, 3, 1, 2, X, 3, X], [5, 2, 5, 2, 3, X, 4, X]]],
];
// Transforme chaque note, puis décale l'ensemble s'il sort de l'échelle.
function each(p, f) {
  const q = p.map((x) => (x === X ? X : f(x))), v = q.filter((x) => x !== X), lo = Math.min(...v), hi = Math.max(...v);
  const d = lo < 0 ? -lo : hi > 7 ? 7 - hi : 0;
  return q.map((x) => (x === X ? X : Math.max(0, x + d)));
}
const ending = (p, r) => [...p.slice(0, 4), r > 4 ? 4 : 3, X, r, X];
const PARTS = ['debut', 'suite', 'fin'];
export const STEPS = {
  debut: { name: 'Début', ask: 'Quel début préfères-tu ?', opts: (p, v = 0) => STARTS.map(([n, l]) => [n, l[v % 3], 'Cette petite idée va revenir dans toute la chanson.']) },
  suite: { name: 'Suite', ask: 'Et ensuite ?', opts: (p) => [['Pareil', [...p.debut], 'On répète : l’oreille reconnaît l’idée.'], ['Un peu plus haut', each(p.debut, (x) => x - 1), 'La même idée, plus haut : ça prend de l’élan.'], ['Le contraire', each(p.debut, (x) => 6 - x), 'Ce qui montait descend : ça répond au début.']] },
  fin: { name: 'Fin', ask: 'Comment ça finit ?', opts: (p) => [['Ça se repose', ending(p.debut, 5), 'On rentre à la maison : c’est fini.'], ['Ça finit tout en haut', ending(p.debut, 0), 'La maison, mais tout en haut : une fin joyeuse.'], ['Ça reste en l’air', ending(p.debut, 4), 'On attend encore quelque chose : une fin mystérieuse.']] },
};
const under = (id, p) => ({ debut: [0, 5], suite: [3, 4], fin: p?.[6] === 4 ? [3, 4] : [4, 0] })[id];
const VOICES = { flute: ['Flûte', 0, 0.62], clar: ['Clarinette', -12, 0.78], violon: ['Violon', -12, 0.78] };
// Sons d'une chanson d'enfant. list : [[morceau, notes]].
export function songSound(list, { voice = 'flute', marks = null, chords = true, beat = 0.4 } = {}) {
  const [, up, velocity] = VOICES[voice];
  return list.flatMap(([id, p], i) => {
    const at = i * 8 * beat;
    const out = chords ? under(id, p).flatMap((c, k) => backing(c, at + k * 4 * beat, beat, 12)) : [];
    p.forEach((x, j) => {
      if (marks) out.push([at + j * beat, (t) => marks(i * 8 + j, t)]);
      if (x === X) return;
      let n = 1;
      while (n < 3 && j + n < 8 && p[j + n] === X) n++;
      out.push([at + j * beat, (t) => playInstrument(voice, PITCH[x] + up, { when: t, duration: n * beat * 0.95, velocity })]);
    });
    return out;
  });
}
const dots = (p, w, hh, r, from = 0) => p.map((x, i) => (x === X ? '' : `<circle class="${noteClass(PITCH[x])}" data-at="${from + i}" cx="${(i + 0.5) * w / 8}" cy="${r + 2 + x * (hh - 2 * r - 4) / 7}" r="${r}"/>`)).join('');
export const tune = (p) => `<svg viewBox="0 0 118 54" aria-hidden="true">${dots(p, 118, 54, 5.5)}</svg>`;
const picture = (p) => `<svg class="air" viewBox="0 0 330 110" role="img" aria-label="Dessin de la chanson">${PARTS.map((id, a) => `<g transform="translate(${a * 110} 0)">${a ? '<path d="M0 12V98" stroke="currentColor" opacity=".18"/>' : ''}${dots(p[id], 110, 110, 6, a * 8)}</g>`).join('')}</svg>`;

/* ---------- Mélodies gardées ---------- */
const whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const sound = {
  theme: (m) => Array.isArray(m.bars) && m.bars.length === 8 && m.bars.every((b) => b && whole(b.c, 0, 5) && Array.isArray(b.n) && b.n.every((x) => x && LENGTHS.includes(x.d) && (x.h === null || whole(x.h, 0, 7))) && filled(b) <= 16),
  chanson: (m) => m.p && VOICES[m.voice] && PARTS.every((id) => Array.isArray(m.p[id]) && m.p[id].length === 8 && m.p[id].some((x) => x !== X) && m.p[id].every((x) => x === X || whole(x, 0, 7))),
};
const kind = () => (kid() ? 'chanson' : 'theme');
const mine = () => (Array.isArray(state.melodies) ? state.melodies : []).filter((m) => m && m.kind === kind() && sound[m.kind](m));
function keep(m) {
  const all = Array.isArray(state.melodies) ? state.melodies : [];
  if (!m.id) {
    m.no = Math.max(0, ...mine().map((x) => x.no || 0)) + 1;
    m.id = `${kind()}-${m.no}`;
    history.replaceState(null, '', `#composer/${m.id}`);
  }
  save({ melodies: all.some((x) => x?.id === m.id) ? all.map((x) => (x?.id === m.id ? m : x)) : [...all, m] });
}

export function composeScreen(root, place) {
  const body = h('div', { class: 'game compo' });
  let token = 0, timers = [], halt = () => {};
  const quiet = () => { token++; timers.forEach(clearTimeout); timers = []; silence(); };
  // Joue une suite de sons ; onpos suit ce qu'on entend, puis reçoit -1 à la fin.
  async function play(make, length, onpos) {
    quiet();
    const me = token;
    await Promise.all([audioReady(), loadPiano(), loadOrchestra()]);
    if (me !== token) return;
    const later = (i, t) => { timers.push(setTimeout(() => { if (me === token) onpos(i); }, Math.max(0, (t - now()) * 1000))); };
    run([...make((i, t) => { later(i, t); }), [length, (t) => { later(-1, t); }]]);
  }
  const hit = async (...sounds) => { quiet(); const me = token; await Promise.all([audioReady(), loadPiano(), loadOrchestra()]); if (me === token) run(sounds.flat()); };
  const light = (el, at) => el.querySelectorAll('[data-at]').forEach((g) => g.classList.toggle('lit', Number(g.dataset.at) === at));
  const show = (...parts) => { quiet(); fill(body, ...parts.flat()); window.scrollTo(0, 0); };
  const title = (t) => { root.querySelector('.bar h1').textContent = t; };
  const hidden = () => { if (document.hidden) halt(); };
  document.addEventListener('visibilitychange', hidden);
  loadOrchestra();

  const found = mine().find((m) => m.id === place);
  if (found || place === 'nouveau') {
    root.append(header(kid() ? 'Ma chanson' : 'Composer', '#composer'), body);
    if (kid()) { const S = found ? structuredClone(found) : { kind: 'chanson', p: {}, voice: 'flute' }; if (found) song(S); else choose(S, 'debut'); }
    else write(found ? structuredClone(found) : { kind: 'theme', bars: emptyBars() });
  } else menu();
  return () => { quiet(); document.removeEventListener('visibilitychange', hidden); };

  function menu() {
    root.append(header(kid() ? 'Invente une chanson' : 'Composer', '#jouer'), body);
    const list = mine(), full = list.length >= MAX;
    const t = kid() ? 'Écoute, choisis ce que tu aimes, et ta chanson se construit toute seule.' : 'Écrivez une mélodie de huit mesures sur une suite d’accords que vous pouvez changer.';
    show(h('p', { class: 'lead' }, t),
      full ? h('p', { class: 'note' }, kid() ? 'Ta collection est pleine ! Ouvre une chanson pour la changer ou la supprimer.' : `Vous avez ${MAX} mélodies. Supprimez-en une pour en commencer une autre.`)
        : h('a', { class: 'btn main', href: '#composer/nouveau', style: 'text-decoration:none' }, kid() ? 'Nouvelle chanson' : 'Nouvelle mélodie'),
      list.length > 0 && h('div', { class: 'levels' }, [...list].reverse().map((m) => h('a', { class: 'level', href: `#composer/${m.id}`, style: 'text-decoration:none' }, h('strong', {}, `${kid() ? 'Chanson' : 'Mélodie'} ${m.no}`),
        kid() ? h('span', { html: picture(m.p) }) : h('span', {}, `${m.bars.filter((b) => filled(b) === 16).length} mesures complètes sur 8`)))),
      reminder(`composer/${kind()}`));
    speak(t);
  }
  function remove(m, text) {
    let armed = false;
    const b = button(text, () => {
      if (!armed) { armed = true; b.lastChild.textContent = 'Confirmer la suppression'; return; }
      save({ melodies: state.melodies.filter((x) => x?.id !== m.id) });
      location.hash = '#composer';
    }, { kind: 'quiet small' });
    return b;
  }

  /* ---------- Enfant ---------- */
  function choose(S, id) {
    const at = PARTS.indexOf(id), st = STEPS[id];
    let pick = -1, version = 0;
    title(`Choix ${at + 1} sur 3`);
    const strip = h('div', { class: 'parts' }), box = h('div', { class: 'pick' }), info = h('p', { class: 'lead say', role: 'status' });
    const more = button('Écouter d’autres débuts', () => { quiet(); version++; pick = -1; paint(); }, { kind: 'quiet small' });
    const go = button('Je garde', () => {
      S.p[id] = [...st.opts(S.p, version)[pick][1]];
      const next = PARTS.slice(at + 1).find((x) => !S.p[x]);
      if (next) choose(S, next); else { keep(S); song(S, true); }
    }, { kind: 'main go' });
    show(strip, h('h2', {}, st.ask), box, info, id === 'debut' && more, go, reminder('composer/chanson'));
    halt = quiet;
    paint();
    speak(st.ask);
    // On entend aussi le morceau d'avant : on juge l'enchaînement.
    function listen(p) {
      const list = at ? [[PARTS[at - 1], S.p[PARTS[at - 1]]], [id, p]] : [[id, p]];
      play((marks) => songSound(list, { voice: S.voice, marks }), list.length * 3.2, (i) => {
        [...strip.children].forEach((el, k) => light(el, i >= 0 && k === at - list.length + 1 + (i >> 3) ? i % 8 : -1));
        [...box.children].forEach((el, k) => light(el, k === pick && i >> 3 === list.length - 1 ? i % 8 : -1));
      });
    }
    function paint() {
      const opts = st.opts(S.p, version);
      redraw(strip, PARTS.map((x, i) => {
        const p = x === id ? opts[pick]?.[1] : S.p[x];
        return h('button', { type: 'button', class: x === id ? 'here' : '', disabled: x === id || !S.p[x], 'aria-label': `${STEPS[x].name}${p ? '' : ', à choisir'}`, onclick: () => choose(S, x) },
          p ? h('span', { html: tune(p) }) : h('b', {}, '?'), STEPS[x].name, h('small', {}, under(x, p).map((c) => chordName(c, 0)).join(' · ')));
      }));
      redraw(box, opts.map(([name, p], i) => h('button', { type: 'button', 'data-f': `o${i}`, 'aria-pressed': String(pick === i), onclick: () => { pick = i; paint(); listen(p); } }, h('i', { html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>' }), name, h('span', { html: tune(p) }))));
      info.textContent = pick < 0 ? 'Touche une carte pour l’écouter.' : opts[pick][2];
      go.disabled = pick < 0;
    }
  }
  function song(S, first = false) {
    let busy = false;
    title(`Chanson ${S.no}`);
    const pic = h('div', { html: picture(S.p) }), voices = h('div', { class: 'seg', role: 'group', 'aria-label': 'Instrument' });
    const strip = h('div', { class: 'parts' }, PARTS.map((id) => h('button', { type: 'button', 'aria-label': `Changer : ${STEPS[id].name}`, onclick: () => choose(S, id) }, STEPS[id].name, h('small', {}, under(id, S.p[id]).map((c) => chordName(c, 0)).join(' · ')))));
    const stop = () => { quiet(); busy = false; light(pic, -1); paint(); };
    const start = () => {
      busy = true;
      paint();
      play((marks) => songSound(PARTS.map((id) => [id, S.p[id]]), { voice: S.voice, marks }), 9.8, (i) => {
        light(pic, i);
        [...strip.children].forEach((b, k) => b.classList.toggle('here', i >= 0 && i >> 3 === k));
        if (i < 0) { busy = false; paint(); recordStars('composer/chanson', Math.min(3, mine().length)); }
      });
    };
    const go = button('', () => { if (busy) stop(); else start(); }, { kind: 'main go' });
    const t = first ? 'Bravo, c’est toi qui l’as inventée !' : 'Voici ta chanson.';
    show(pic, h('p', { class: 'lead say' }, `${t} Touche un morceau pour le changer.`), strip, voices, go, h('div', { class: 'row center' }, mine().length < MAX && button('Une autre chanson', () => { location.hash = '#composer/nouveau'; }, { kind: 'quiet small' }), remove(S, 'Supprimer')));
    halt = stop;
    paint();
    if (first) start();
    function paint() {
      redraw(voices, Object.entries(VOICES).map(([k, [name]]) => h('button', { type: 'button', 'data-f': k, 'aria-pressed': String(S.voice === k), onclick: () => { S.voice = k; keep(S); start(); } }, name)));
      go.lastChild.textContent = busy ? 'Arrêter' : 'Écouter ma chanson';
    }
  }

  /* ---------- Adulte ---------- */
  function write(S) {
    const bars = S.bars;
    let cur = Math.max(0, bars.findIndex((b) => filled(b) < 16)), sel = null, want = 4, busy = false;
    if (S.no) title(`Mélodie ${S.no}`);
    const group = (cls, label) => h('div', { class: cls, role: 'group', 'aria-label': label });
    const chips = group('mesures', 'Mesures'), staff = h('div', { class: 'staff duo' }), info = h('p', { class: 'note tell', role: 'status' });
    const lengths = group('lengths', 'Durée'), keys = group('degrees', 'Note'), tools = group('tools', 'Outils'), which = h('p', { class: 'note' }), chord = group('seg', 'Accord de la mesure'), plays = h('div', { class: 'two' });
    const tail = h('div', { class: 'row center' });
    const past = [];
    let last = JSON.stringify(bars);
    const changed = () => { past.push(last); last = JSON.stringify(bars); keep(S); title(`Mélodie ${S.no}`); };
    const undo = () => { quiet(); const old = JSON.parse(past.at(-1)); cur = Math.max(0, bars.findIndex((b, i) => JSON.stringify(b) !== JSON.stringify(old[i]))); last = past.pop(); bars.splice(0, 8, ...old); sel = null; keep(S); paint(); };
    const ring = (p, c = null) => hit(p === null ? [] : [[0, (t) => playInstrument('clar', SCALE[p], { when: t, duration: 0.4, velocity: 0.78 })]], c === null ? [] : backing(c, 0, 0.5).slice(0, 4));
    const stop = () => { quiet(); busy = false; paint(); };
    function start(from, count) {
      busy = true; sel = null; cur = from;
      paint();
      play((marks) => themeSound(bars.slice(from, from + count), { marks }), (count * 240) / 86, (i) => {
        if (i < 0) {
          busy = false;
          const n = bars.filter((b) => filled(b) === 16).length;
          if (count === 8) recordStars('composer/theme', n < 8 ? 1 : review(bars)[0] ? 3 : 2);
          paint();
          return;
        }
        const b = from + (i >> 4);
        if (b !== cur) { cur = b; score(); info.textContent = telling(); }
        light(staff.querySelector(`[data-bar="${b}"]`), i % 16);
      });
    }
    show(chips, staff, info, lengths, keys, tools, which, chord, plays, tail);
    halt = stop;
    paint();

    function telling() {
      const b = bars[cur], room = 16 - filled(b);
      if (busy) return `Mesure ${cur + 1}, accord de ${chordName(b.c, 0)}.`;
      if (sel !== null) return 'Note choisie : changez sa durée ou sa hauteur.';
      if (room) return `Mesure ${cur + 1} : il reste ${beats(room)}. Choisissez une durée, puis une note.`;
      return bars.every((x) => filled(x) === 16) ? review(bars)[1] : `Mesure ${cur + 1} complète. Touchez une note pour la changer.`;
    }
    // Les mesures et la portée : la seule partie redessinée pendant l'écoute.
    function score() {
      redraw(chips, bars.map((b, i) => h('button', { type: 'button', 'data-f': `m${i}`, 'aria-pressed': String(i === cur), 'aria-label': `Mesure ${i + 1}, accord de ${chordName(b.c, 0)}`, onclick: () => { cur = i; sel = null; busy = false; paint(); ring(null, b.c); } }, chordName(b.c, 0), h('i', { style: `--w:${filled(b) / 0.16}%` }))));
      const first = cur - (cur % 2), w = 155;
      let s = [0, 1, 2, 3, 4].map((i) => `<path d="M2 ${92 - i * 9 + 0.5}H338" stroke="currentColor" opacity=".45"/>`).join('') + `<path d="${CLEF}" transform="translate(4 44) scale(.75)" fill="currentColor"/>`, hits = '';
      for (const i of [first, first + 1]) {
        const x = 30 + (i - first) * w, on = i === cur, D = drawBar(bars[i], x, w, on ? sel : null), name = chordName(bars[i].c, 0);
        s = `${on ? `<rect x="${x}" y="2" width="${w - 2}" height="126" rx="10" class="now"/>` : ''}${s}<text x="${x + 8}" y="19" font-size="17" font-weight="750" ${on ? 'class="here"' : 'fill="currentColor"'}>${name}</text><text x="${x + w - 9}" y="19" text-anchor="end" font-size="12" fill="currentColor" opacity=".8">${members(bars[i].c)}</text><g data-bar="${i}">${D.s}</g><path d="M${x + w - 1} 56V92.500" stroke="currentColor" stroke-width="1.300"/>`;
        if (on && !busy && sel === null && D.t < 16) s += `<path d="M${D.x} 46V106" class="cursor"/>`;
        hits += `<rect data-b="${i}" x="${x}" y="0" width="${w}" height="130"/>${D.notes.map((n) => `<rect data-b="${i}" data-n="${n.i}" role="button" tabindex="0" aria-label="${n.h === null ? 'Silence' : noteName(SCALE[n.h])}, mesure ${i + 1}" x="${n.x - 9}" y="26" width="${Math.max(9, n.d * (w - 20) / 16)}" height="96"/>`).join('')}`;
      }
      staff.innerHTML = `<svg viewBox="0 0 340 130">${s}<g class="hits">${hits}</g></svg>`;
      for (const r of staff.querySelectorAll('[data-b]')) {
        const act = () => { if (busy) { quiet(); busy = false; } cur = Number(r.dataset.b); sel = r.dataset.n === undefined ? null : Number(r.dataset.n); if (sel !== null) ring(bars[cur].n[sel].h); paint(); };
        r.addEventListener('click', act);
        r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); staff.querySelector(`[data-b="${cur}"][data-n="${sel}"]`)?.focus(); } });
      }
    }
    function paint() {
      const b = bars[cur], chosen = sel === null ? null : b.n[sel];
      const room = 16 - filled(b) + (chosen ? chosen.d : 0);
      const d = chosen ? chosen.d : want <= room ? want : LENGTHS.find((x) => x <= room) || 0, dt = dotted(d), base = dt ? d / 1.5 : d;
      const off = (yes) => busy || !yes;
      score();
      info.textContent = telling();
      const setLength = (v) => { if (chosen) { chosen.d = v; changed(); } else want = v; paint(); };
      const other = dt ? base : d * 1.5;
      redraw(lengths, DURATIONS.map(([v, n]) => h('button', { type: 'button', 'data-f': `d${v}`, 'aria-pressed': String(base === v), disabled: off(v <= room), onclick: () => setLength(v) }, h('span', { html: glyph(v) }), n)),
        h('button', { type: 'button', 'data-f': 'dot', 'aria-pressed': String(dt), disabled: off(LENGTHS.includes(other) && other <= room), onclick: () => setLength(other) }, h('b', {}, '.'), 'Pointée'));
      redraw(keys, [0, 1, 2, 3, 4, 5, 6, 7, null].map((p) => h('button', { type: 'button', 'data-f': `n${p}`, class: p !== null && inside(p, b.c) ? 'fit' : '', 'aria-pressed': String(!!chosen && chosen.h === p), disabled: off(d), onclick: () => {
        ring(p);
        if (chosen) chosen.h = p;
        else { b.n.push({ d, h: p }); if (filled(b) === 16 && cur < 7 && filled(bars[cur + 1]) < 16) cur++; }
        changed(); paint();
      } }, p === null ? 'silence' : noteName(SCALE[p]), p === 7 && h('small', {}, '\u00a0aigu'))));
      const tool = (id, name, on, f) => h('button', { type: 'button', 'data-f': id, disabled: off(on), onclick: () => { f(); sel = null; changed(); paint(); } }, name);
      redraw(tools, tool('idea', 'Une idée', true, () => { b.n = idea(b.c); hit(themeSound([b])); }),
        h('button', { type: 'button', 'data-f': 'undo', disabled: off(past.length), onclick: undo }, 'Annuler'),
        tool('copy', 'Recopier la mesure d’avant', cur && bars[cur - 1].n.length, () => { b.n = bars[cur - 1].n.map((x) => ({ ...x })); }),
        tool('del', chosen ? 'Supprimer la note' : 'Effacer la dernière', b.n.length, () => { b.n.splice(chosen ? sel : -1, 1); }));
      which.textContent = `Accord de la mesure ${cur + 1}`;
      redraw(chord, [0, 1, 2, 3, 4, 5].map((c) => h('button', { type: 'button', 'data-f': `a${c}`, 'aria-pressed': String(b.c === c), disabled: busy, onclick: () => { b.c = c; changed(); paint(); ring(null, c); } }, chordName(c, 0))));
      const end = bars.reduce((a, x, i) => (x.n.length ? i : a), 0);
      redraw(plays, busy ? h('button', { type: 'button', class: 'btn main', 'data-f': 'go', onclick: stop }, 'Arrêter')
        : [h('button', { type: 'button', class: 'btn', 'data-f': 'one', onclick: () => start(cur, 1) }, 'Cette mesure'), h('button', { type: 'button', class: 'btn main', 'data-f': 'go', onclick: () => start(0, end + 1) }, 'Tout écouter')]);
      if (!tail.children.length || (S.id && tail.children.length < 2)) fill(tail, reminder('composer/theme'), S.id && remove(S, 'Supprimer cette mélodie'));
    }
  }
}
