// Orchestre. L'enfant dirige huit musiciens, l'adulte distribue quatre rôles. Musique : l'Ode à la joie.
import { h, fill, header, button, icon, stars, speak, reminder } from './ui.js';
import { state, save, kid, starsFor, recordStars, result } from './store.js';
import { noteName } from './notes.js';
import { audioReady, loadOrchestra, now, heard, orchestraLevel, playInstrument } from './audio.js';
import { run, silence } from './parts.js';
import { mySounds } from './sound.js';
import { animal } from './band.js';

/* ---------- Instruments ---------- */
const W = 'stroke="#17202e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const fiddle = (big) => `<g transform="rotate(${big ? 0 : 28} 40 40)"><path d="M40 4v32" ${W}/><path d="M40 28c12 0 15 8 11 16 9 6 9 28-11 28s-20-22-11-28c-4-8-1-16 11-16z" fill="#b5652b" ${W}/><path d="M33 50v10M47 50v10M40 30v34" ${W}/></g><path d="M${big ? '8 58L74 50' : '6 26L74 58'}" stroke="#fffdf6" stroke-width="3"/>`;
const BARS = [[8, 22, 40, '#e5484d'], [20, 25, 34, '#f3c62f'], [32, 28, 28, '#7fbf3f'], [44, 30, 24, '#4a7fe0'], [56, 32, 20, '#b765d3']];
// f : famille. lo, hi : tessiture courante, en sons réels. a : animal qui le joue.
export const I = {
  violon: { nom: 'Violon', le: 'le violon', f: 0, lo: 55, hi: 100, a: 4, art: fiddle(false), son: 'L’archet frotte les cordes.' },
  cello: { nom: 'Violoncelle', le: 'le violoncelle', f: 0, lo: 36, hi: 76, a: 0, art: fiddle(true), son: 'Un archet aussi, mais plus grave et plus chaud.' },
  flute: { nom: 'Flûte', le: 'la flûte', f: 1, lo: 60, hi: 96, a: 5, son: 'Un son clair, avec un peu de souffle.', art: `<g transform="rotate(-22 40 40)"><rect x="2" y="34" width="76" height="11" rx="5" fill="#dfe6ee" ${W}/><circle cx="16" cy="39" r="2.500"/><circle cx="38" cy="39" r="3"/><circle cx="49" cy="39" r="3"/><circle cx="60" cy="39" r="3"/></g>` },
  clar: { nom: 'Clarinette', le: 'la clarinette', f: 1, lo: 50, hi: 91, a: 7, son: 'Un son rond et boisé.', art: `<g transform="rotate(32 40 40)"><path d="M36 4h8l3 54 9 16H24l9-16z" fill="#2c3646" ${W}/><path d="M34 26h12M33 38h14M33 50h14" stroke="#dfe6ee" stroke-width="3"/></g>` },
  trompette: { nom: 'Trompette', le: 'la trompette', f: 2, lo: 52, hi: 82, a: 9, son: 'Un son brillant, qui éclate.', art: `<path d="M4 34h48c10 0 14-8 24-14v36c-10-6-14-14-24-14H4z" fill="#fff0b0" ${W}/><path d="M22 34v18h26V34M29 24v10M36 24v10M43 24v10" fill="none" ${W}/>` },
  cor: { nom: 'Cor', le: 'le cor', f: 2, lo: 41, hi: 77, a: 3, son: 'Un cuivre doux, rond et lointain.', art: `<circle cx="38" cy="36" r="22" fill="none" stroke="#17202e" stroke-width="13"/><circle cx="38" cy="36" r="22" fill="none" stroke="#e5a52a" stroke-width="7"/><path d="M46 50l28 6-14 22-22-18z" fill="#e5a52a" ${W}/>` },
  xylo: { nom: 'Xylophone', le: 'le xylophone', f: 3, lo: 65, hi: 96, a: 2, son: 'Des lames de bois frappées, très courtes.', art: `${BARS.map(([x, y, l]) => `<path d="M${x} ${y}v${l}" stroke="#17202e" stroke-width="12" stroke-linecap="round"/>`).join('')}${BARS.map(([x, y, l, c]) => `<path d="M${x} ${y}v${l}" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`).join('')}<path d="M74 10L46 40" ${W}/><circle cx="46" cy="40" r="6" fill="#fffdf6" ${W}/>` },
  timb: { nom: 'Timbales', le: 'les timbales', f: 3, lo: 40, hi: 55, a: 6, son: 'De gros tambours graves.', art: `<path d="M10 32c0 24 12 36 30 36s30-12 30-36z" fill="#d98b4a" ${W}/><ellipse cx="40" cy="32" rx="30" ry="9" fill="#fffdf6" ${W}/><path d="M74 4L48 28M10 4l20 24" ${W}/>` },
};
const FAMILIES = ['Cordes', 'Bois', 'Cuivres', 'Percussions'];
export const picture = (k) => `<svg class="ins" viewBox="0 0 80 80" aria-hidden="true">${I[k].art}</svg>`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/* ---------- Partition : [temps, durée, notes] ---------- */
const BEAT = 0.5, LENGTH = 32;
function line(text) {
  let at = 0;
  return text.split(' ').map((x) => { const [n, d] = x.split(':'); const e = [at, Number(d || 1), [Number(n)]]; at += e[1]; return e; });
}
const CHORDS = [...'CCCGCCCGCCCGCCGC']; // un accord par blanche
const onChords = (f) => CHORDS.flatMap((c, i) => f(c === 'C', i * 2));
const TUNE = line('76 76 77 79 79 77 76 74 72 72 74 76 76:1.5 74:.5 74:2 76 76 77 79 79 77 76 74 72 72 74 76 74:1.5 72:.5 72:2');
const ROLES = {
  mel: { nom: 'Mélodie', la: 'la mélodie', ev: TUNE, v: 0.85 },
  con: { nom: 'Contre-chant', la: 'le contre-chant', ev: line('60:2 67:2 67:2 65:2 64:2 67:2 67:2 65:2 60:2 67:2 67:2 65:2 64:2 67:2 65:2 64:2'), v: 0.5 },
  har: { nom: 'Harmonie', la: 'l’harmonie', ev: onChords((C, t) => [[t, 2, C ? [55, 60, 64] : [55, 59, 62]]]), v: 0.26 },
  bas: { nom: 'Basse', la: 'la basse', ev: onChords((C, t) => [[t, 2, [C ? 48 : 43]]]), v: 0.75 },
};
const move = (ev, n) => ev.map(([t, d, ms]) => [t, d, ms.map((m) => m + n)]);
// Ce que joue chaque animal, et sa force.
const KID = {
  violon: [move(TUNE, -12), 0.6], flute: [TUNE, 0.6], clar: [ROLES.con.ev, 0.5], cello: [ROLES.bas.ev, 0.75],
  cor: [onChords((C, t) => [[t, 2, C ? [55, 60] : [55, 59]]]), 0.32],
  trompette: [onChords((C, t) => (t % 4 ? [[t, 0.5, [67]], [t + 0.5, 0.5, [67]], [t + 1, 1, [67]]] : [[t, 1, [67]]])), 0.32],
  xylo: [onChords((C, t) => (C ? [72, 76, 79, 76] : [71, 74, 79, 74]).map((m, i) => [t + i / 2, 0.5, [m]])), 0.3],
  timb: [onChords((C, t) => [[t, 1, [C ? 48 : 43]], ...(t % 8 === 6 ? [[t + 1, 0.5, [43]], [t + 1.5, 0.5, [43]]] : [])]), 0.48],
};
// Pour les leçons et les jeux : un rôle joué par un instrument, prêt pour run().
export const solo = (k, role, { beats = LENGTH, up = 0, beat = BEAT, v = ROLES[role].v } = {}) => ROLES[role].ev.filter(([t]) => t < beats)
  .flatMap(([t, d, ms]) => ms.map((m) => [t * beat, (at) => playInstrument(k, m + up, { when: at, duration: d * beat, velocity: v })]));
export const tone = (k, m, d = 0, duration = 1.2) => [d, (at) => playInstrument(k, m, { when: at, duration, velocity: 0.8 })];

/* ---------- Boucle : parts() est relu à chaque demi-temps, l'orchestre change pendant qu'il joue ---------- */
let timer = 0, raf = 0, token = 0, ringing = [];
function quiet() {
  token++;
  clearInterval(timer); cancelAnimationFrame(raf);
  timer = 0;
  silence();
  ringing.forEach(([, stop]) => stop());
  ringing = [];
}
async function loop(parts, onbeat) {
  quiet();
  const mine = token;
  await Promise.all([audioReady(), loadOrchestra()]);
  if (mine !== token) return;
  const t0 = now() + 0.1;
  const marks = [];
  let half = 0;
  const pump = () => {
    const c = now();
    if (t0 + (half / 2) * BEAT < c - 0.3) half = Math.ceil(((c - t0) / BEAT) * 2); // l'appareil a pris du retard : on saute, sans rattraper
    while (t0 + (half / 2) * BEAT < c + 0.2) {
      const p = (half / 2) % LENGTH, at = t0 + (half / 2) * BEAT;
      for (const [k, ev, v] of parts()) for (const [t, d, ms] of ev) if (t >= p && t < p + 0.5) {
        const when = at + (t - p) * BEAT;
        for (const m of ms) if (m >= I[k].lo && m <= I[k].hi) ringing.push([when + d * BEAT + 1, playInstrument(k, m, { when, duration: d * BEAT, velocity: v })]);
        marks.push([when, k]);
      }
      half++;
    }
    ringing = ringing.filter(([end]) => end > c);
  };
  timer = setInterval(pump, 40);
  pump();
  const frame = () => { while (marks.length && marks[0][0] <= heard(performance.now())) { const [, k] = marks.shift(); onbeat?.(k); } raf = requestAnimationFrame(frame); };
  frame();
}

export function orchestraScreen(root, place) {
  const body = h('div', { class: 'game orc' });
  const show = (...parts) => { quiet(); fill(body, ...parts.flat()); window.scrollTo(0, 0); };
  const top = (title, back = '#orchestre') => root.append(header(title, back), body);
  loadOrchestra();
  let halt = quiet; // arrête la musique et remet les boutons en accord
  const hidden = () => { if (document.hidden) halt(); };
  document.addEventListener('visibilitychange', hidden);

  if (kid() && place === 'dirige') conduct();
  else if (kid() && place === 'qui') who();
  else if (!kid() && place === 'melodie') score();
  else if (!kid() && place === 'porte') carrier();
  else menu();
  return () => { quiet(); orchestraLevel(1); document.removeEventListener('visibilitychange', hidden); };

  function menu() {
    top(kid() ? 'Le petit orchestre' : 'Orchestration', '#jouer');
    const row = (id, name, text, starred = true) => h('a', { class: 'level', href: `#orchestre/${id}`, style: 'text-decoration:none' }, h('strong', {}, name), h('span', {}, text), starred && stars(starsFor(`orchestre/${id}`)));
    const t = kid() ? 'Prends la baguette, c’est toi le chef !' : 'La même musique, mille couleurs : à vous de choisir qui joue quoi.';
    show(h('p', { class: 'lead' }, t), h('div', { class: 'levels' }, kid()
      ? [row('dirige', 'Dirige l’orchestre', 'Huit musiciens t’attendent', false), row('qui', 'Qui joue ?', 'Reconnais l’instrument')]
      : [row('melodie', 'Orchestrer une mélodie', 'Quatre rôles, sept instruments'), row('porte', 'Qui porte la mélodie ?', 'À l’oreille, dans l’orchestre')]));
    speak(t);
  }

  /* ---------- Enfant : diriger ---------- */
  function conduct() {
    top('Dirige l’orchestre');
    const keys = ['xylo', 'timb', 'trompette', 'cor', 'violon', 'cello', 'flute', 'clar'];
    const on = new Set(['violon']);
    let playing = false, won = false;
    const info = h('p', { class: 'lead say', role: 'status' }, 'Touche un musicien pour qu’il joue. Touche encore pour qu’il se taise.');
    const seats = Object.fromEntries(keys.map((k) => [k, h('button', { type: 'button', class: `fam${I[k].f}`, 'data-k': k, onclick: () => { if (on.has(k)) on.delete(k); else on.add(k); if (!playing) start(); paint(k); } },
      h('span', { class: 'seat', html: animal(I[k].a, false) + picture(k) }), h('b', {}, I[k].nom))]));
    const groups = FAMILIES.map((name, f) => {
      const mine = keys.filter((k) => I[k].f === f);
      return [mine, h('button', { type: 'button', class: `fam${f}`, onclick: () => {
        const all = mine.every((k) => on.has(k));
        mine.forEach((k) => (all ? on.delete(k) : on.add(k)));
        if (!playing) start();
        paint();
        if (on.size < keys.length) info.textContent = `Les ${name.toLowerCase()} : ${mine.map((k) => I[k].le).join(' et ')}.`;
      } }, name)];
    });
    const go = button('', () => { if (playing) stop(); else start(); }, { kind: 'main go' });
    const force = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: 0.6, 'aria-label': 'Doux ou fort', oninput: () => orchestraLevel(Number(force.value) / 0.6) });
    const paint = (k) => {
      for (const x of keys) { seats[x].classList.toggle('plays', on.has(x)); seats[x].setAttribute('aria-pressed', String(on.has(x))); }
      for (const [mine, b] of groups) b.setAttribute('aria-pressed', String(mine.every((x) => on.has(x))));
      go.lastChild.textContent = playing ? 'Arrêter la musique' : 'Lever la baguette';
      if (on.size === keys.length) {
        info.textContent = 'Tout le monde joue : c’est un tutti !';
        if (!won) { won = true; result({ id: 'orchestre/dirige', n: 0 }); }
      } else if (k) info.textContent = !on.size ? 'Chut… plus personne ne joue.' : on.has(k) ? `Voilà ${I[k].le} !` : `${cap(I[k].le)} se ${k === 'timb' ? 'taisent' : 'tait'}.`;
    };
    const start = () => {
      playing = true;
      paint();
      loop(() => [...on].map((k) => [k, ...KID[k]]), (k) => { if (!on.has(k)) return; const s = seats[k].firstChild; s.classList.remove('hop'); void s.offsetWidth; s.classList.add('hop'); });
    };
    const stop = () => { quiet(); playing = false; paint(); };
    show(h('div', { class: 'pit' }, keys.map((k) => seats[k])), h('div', { class: 'families', role: 'group', 'aria-label': 'Familles' }, groups.map(([, b]) => b)),
      h('label', { class: 'force' }, h('span', {}, 'Doux'), force, h('span', {}, 'Fort')), info, go, reminder('orchestre/dirige'));
    halt = stop;
    paint();
    speak('Touche un musicien pour qu’il joue.');
  }

  /* ---------- Reconnaître un instrument ---------- */
  function quiz(id, ask, total, make) {
    let q = 0, good = 0;
    const next = () => {
      const { ans, choices, sound } = make(q);
      const play = () => { run(sound()); again.classList.remove('ping'); void again.offsetWidth; again.classList.add('ping'); };
      const again = h('button', { type: 'button', class: 'listen', 'aria-label': 'Réécouter', onclick: play }, icon('voice'));
      const info = h('div', { class: 'feedback', role: 'status' });
      const btns = choices.map((k) => h('button', { type: 'button', class: `choice fam${I[k].f}`, 'data-id': k, onclick: () => {
        const ok = k === ans;
        if (ok) good++;
        btns.forEach((b) => { b.disabled = true; if (b.dataset.id === ans) b.classList.add('right'); else if (b.dataset.id === k) b.classList.add('wrong'); });
        fill(info, h('span', {}, `${ok ? (kid() ? 'Oui !' : 'Juste.') : `Pas tout à fait : c’est ${I[ans].le}.`} ${I[ans].son}`), button(q < total - 1 ? 'Suivant' : 'Terminer', () => { q++; if (q < total) next(); else end(); }, { kind: 'main small' }));
      } }, h('span', { html: picture(k) }), I[k].nom));
      show(h('h2', {}, ask), h('p', { class: 'note' }, `Question ${q + 1} sur ${total}`), again, h('div', { class: `choices k${choices.length}` }, btns), info, reminder(id));
      body.dataset.but = ans; // réponse, lue par les tests
      if (q === 0) speak(ask).then(() => { if (info.isConnected && !info.textContent) play(); }); else play();
    };
    const end = () => {
      const n = good === total ? 3 : good >= total - 1 ? 2 : 1;
      const t = kid() ? (n === 3 ? 'Tu as une oreille de chef d’orchestre !' : 'Bien écouté ! On recommence ?') : n === 3 ? 'Vous reconnaissez les timbres dans la masse.' : 'Réécoutez le début des notes : c’est là que les timbres se distinguent le mieux.';
      delete body.dataset.but;
      show(h('div', { class: 'end' }, stars(n), h('h2', {}, `${good} sur ${total}`), h('p', { class: 'lead' }, t)), h('div', { class: 'row center' }, button('Recommencer', () => quiz(id, ask, total, make), { kind: 'main' }), h('a', { class: 'btn quiet', href: '#orchestre', style: 'text-decoration:none' }, kid() ? 'Autres jeux' : 'Autres exercices')));
      recordStars(id, n);
      speak(t);
    };
    next();
  }
  function who() {
    top('Qui joue ?');
    const up = { violon: 0, flute: 0, xylo: 0, clar: -12, trompette: -12, cor: -12, cello: -24 }, all = Object.keys(up);
    let order = [];
    quiz('orchestre/qui', 'Qui joue cet air ?', 4, (q) => {
      if (!q) order = shuffle(all);
      return { ans: order[q], choices: shuffle([order[q], ...shuffle(all.filter((k) => k !== order[q])).slice(0, 2)]), sound: () => solo(order[q], 'mel', { beats: 8, up: up[order[q]], beat: 0.42, v: 0.8 }) };
    });
  }
  function carrier() {
    top('Qui porte la mélodie ?');
    const all = ['violon', 'flute', 'clar', 'trompette'];
    let order = [];
    quiz('orchestre/porte', 'Quel instrument joue la mélodie ?', 4, (q) => {
      if (!q) order = shuffle(all);
      return { ans: order[q], choices: all, sound: () => [...solo(order[q], 'mel', { beats: 16 }), ...solo('cor', 'har', { beats: 16, v: 0.22 }), ...solo('cello', 'bas', { beats: 16, v: 0.6 })] };
    });
  }

  /* ---------- Adulte : orchestrer ---------- */
  function score() {
    top('Orchestrer une mélodie');
    const P = saved();
    let role = 'mel', playing = false, changed = false, best = 0;
    const tabsRow = h('div', { class: 'seg roles', role: 'group', 'aria-label': 'Rôles' }), ranges = h('div', { class: 'ranges' }), from = h('span'), tip = h('div', { class: 'advice', role: 'status' });
    const shift = (n) => () => { P[role].o += n; change(); };
    const lower = button('− 8', shift(-1), { kind: 'small', 'aria-label': 'Une octave plus bas' }), higher = button('+ 8', shift(1), { kind: 'small', 'aria-label': 'Une octave plus haut' });
    const go = button('', () => { if (playing) stop(); else start(); }, { kind: 'main go' });
    const change = () => { changed = true; save({ orchestre: P }); paint(); if (playing) reward(); };
    // Une orchestration équilibrée et écoutée vaut 2 étoiles, 3 avec une doublure à la mélodie.
    const reward = () => { const [ok] = advice(P); const n = !ok ? 0 : P.mel.on.length > 1 ? 3 : 2; if (changed && n > best) { best = n; recordStars('orchestre/melodie', n); } };
    const pos = (m) => ((m - 34) / 68) * 100;
    const place8 = (m) => `${noteName(m)}${Math.floor(m / 12) - 2}`;
    function paint() {
      const [a, b] = span(P, role);
      fill(tabsRow, ...Object.keys(ROLES).map((r) => h('button', { type: 'button', 'aria-pressed': String(r === role), onclick: () => { role = r; paint(); } }, ROLES[r].nom, h('small', {}, P[r].on.length > 1 ? `${P[r].on.length} instr.` : P[r].on.length ? I[P[r].on[0]].nom : 'personne'))));
      const was = document.activeElement?.dataset?.k;
      fill(ranges, ...players().map((k) => {
        const f = misfit(P, k, role);
        return h('button', { type: 'button', class: `range fam${I[k].f}`, 'data-k': k, 'aria-pressed': String(P[role].on.includes(k)), 'aria-label': `${I[k].nom}${f ? `, ligne trop ${f}` : ''}`, onclick: () => { const s = P[role].on; if (s.includes(k)) s.splice(s.indexOf(k), 1); else { if (s.length > 1) s.shift(); s.push(k); } change(); } },
          h('span', {}, h('i'), I[k].nom), h('span', { class: `reach${f ? ' bad' : ''}` }, h('u', { style: `left:${pos(I[k].lo)}%;width:${pos(I[k].hi) - pos(I[k].lo)}%` }), h('em', { style: `left:${pos(a)}%;width:${Math.max(1.5, pos(b) - pos(a))}%` })));
      }));
      if (was) ranges.querySelector(`[data-k=${was}]`)?.focus({ preventScroll: true });
      from.textContent = `De ${place8(a)} à ${place8(b)}`;
      lower.disabled = P[role].o < 0; higher.disabled = P[role].o > 0;
      const [ok, t, why] = advice(P);
      tip.className = `advice ${ok ? 'fine' : 'todo'}`;
      fill(tip, h('strong', {}, t), h('span', {}, why));
      go.lastChild.textContent = playing ? 'Arrêter' : 'Écouter l’orchestre';
    }
    const start = () => { playing = true; paint(); reward(); loop(() => Object.keys(P).flatMap((r) => P[r].on.map((k) => [k, move(ROLES[r].ev, P[r].o * 12), ROLES[r].v * (P[r].on.length > 1 ? 0.75 : 1)]))); };
    const stop = () => { quiet(); playing = false; paint(); };
    show(tabsRow, ranges, h('div', { class: 'scale', 'aria-hidden': 'true' }, h('i'), h('div', {}, [36, 48, 60, 72, 84, 96].map((m) => h('span', { style: `left:${pos(m)}%` }, place8(m))))),
      h('div', { class: 'octaves' }, from, lower, higher), tip, go, reminder('orchestre/melodie'));
    halt = stop;
    paint();
  }
}
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

/* ---------- Conseils ---------- */
// Les sons de l'atelier rejoignent l'orchestre, avec une tessiture large.
const players = () => {
  for (const k of Object.keys(I)) if (/^son/.test(k)) delete I[k];
  for (const [k, nom] of mySounds()) I[k] = { nom, le: `votre son « ${nom} »`, f: 3, lo: 36, hi: 96, art: '', son: '' };
  return [...PLAYERS, ...mySounds().map(([k]) => k)];
};
const PLAYERS = ['flute', 'violon', 'clar', 'trompette', 'cor', 'cello', 'xylo'];
const START = { mel: { on: ['violon'], o: 0 }, con: { on: [], o: 0 }, har: { on: ['trompette'], o: 0 }, bas: { on: [], o: 0 } };
// L'orchestration gardée dans le profil, si elle est lisible.
const saved = (all = players()) => Object.fromEntries(Object.keys(START).map((r) => {
  const p = state.orchestre?.[r] || START[r];
  return [r, { on: (Array.isArray(p.on) ? p.on : []).filter((k) => all.includes(k)).slice(0, 2), o: [-1, 0, 1].includes(p.o) ? p.o : 0 }];
}));
const span = (P, r) => { const ms = ROLES[r].ev.flatMap((e) => e[2]); return [Math.min(...ms) + P[r].o * 12, Math.max(...ms) + P[r].o * 12]; };
const misfit = (P, k, r) => { const [a, b] = span(P, r); return a < I[k].lo ? 'grave' : b > I[k].hi ? 'aiguë' : ''; };
// [équilibré, titre, explication] : un seul conseil à la fois, le plus utile d'abord.
export function advice(P) {
  const roles = Object.keys(ROLES);
  for (const r of roles) for (const k of P[r].on) { const f = misfit(P, k, r); if (f) return [false, `${cap(I[k].le)} ne peut pas tout jouer`, `${ROLES[r].nom} : certaines notes sont trop ${f === 'grave' ? 'graves' : 'aiguës'}. ${f === 'grave' ? 'Montez d’une octave' : 'Descendez d’une octave'}, ou changez d’instrument.`]; }
  for (const r of roles) if (!P[r].on.length) return [false, `Personne ne joue ${ROLES[r].la}`, { mel: 'Choisissez l’instrument qu’on doit entendre en premier.', con: 'Une seconde ligne, plus lente, qui répond à la mélodie. La clarinette s’y fond bien.', har: 'Des notes tenues qui remplissent le milieu. Le cor lie bien l’orchestre.', bas: 'Sans basse, l’ensemble flotte. Cherchez un instrument grave.' }[r]];
  for (const k of players()) { const rs = roles.filter((r) => P[r].on.includes(k)); if (rs.length > 1) return [false, `${cap(I[k].le)} a plusieurs rôles`, `Un même musicien ne peut pas tenir ${rs.map((r) => ROLES[r].la).join(' et ')} en même temps.`]; }
  if (P.har.on.includes('trompette')) return [false, 'La trompette couvre la mélodie', 'Brillante même en accompagnement, elle attire l’oreille. Essayez le cor, ou confiez-lui la mélodie.'];
  if (P.har.on.includes('xylo') || P.bas.on.includes('xylo')) return [false, 'Le xylophone ne tient pas ses notes', 'Il s’éteint aussitôt. L’harmonie et la basse demandent un instrument qui dure.'];
  if (span(P, 'bas')[0] > span(P, 'har')[0]) return [false, 'La basse n’est plus en bas', 'Descendez-la d’une octave, ou montez l’harmonie.'];
  if (span(P, 'mel')[0] <= span(P, 'har')[1]) return [false, 'La mélodie se noie', 'Elle partage ses notes avec l’harmonie. Montez-la d’une octave, ou descendez l’harmonie.'];
  if (P.mel.on.length > 1) return [true, 'Équilibré, avec une doublure', `${cap(P.mel.on.map((k) => I[k].le).join(' et '))} jouent la même ligne : les timbres se mélangent en une couleur nouvelle.`];
  return [true, 'Équilibré', 'Chaque rôle s’entend. Pour aller plus loin, ajoutez un second instrument à la mélodie : c’est une doublure.'];
}
