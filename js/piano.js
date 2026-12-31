import { h, fill, header, button, icon, stars, speak } from './ui.js';
import { kid, starsFor, recordStars } from './store.js';
import { isBlack, noteName, noteClass } from './notes.js';
import { audioReady, loadPiano, playNote, playDrum, schedule, now, heardAt } from './audio.js';

// Mélodies du domaine public : [note MIDI, durée en temps]
const parse = (s) => s.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); return [Number(n), Number(d || 1)]; });
export const SONGS = [
  { id: 'clair-de-lune', titre: 'Au clair de la lune', info: '3 notes', notes: parse('60 60 60 62 64:2 62:2 60 64 62 62 60:4 60 60 60 62 64:2 62:2 60 64 62 62 60:4') },
  { id: 'ode-joie', titre: 'Ode à la joie', info: '5 notes', notes: parse('64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:0.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:0.5 60:2') },
  { id: 'maman', titre: 'Ah ! vous dirai-je, maman', info: '6 notes', notes: parse('60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2 67 67 65 65 64 64 62:2 67 67 65 65 64 64 62:2 60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2') },
];

// Touches de l'ordinateur, par position physique (AZERTY comme QWERTY).
const CODES = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon'];

export function pianoScreen(root, arg) {
  let octave = 0;
  let sustain = false;
  let song = null;
  let pos = 0;
  let missed = 0;
  let stopDemo = null;
  let raf = 0;
  const held = new Map(); // doigt ou touche -> { midi, stop }
  const keys = new Map(); // midi -> élément

  const board = h('div', { class: 'keyboard', role: 'group', 'aria-label': 'Clavier de piano' });
  const panel = h('div', { class: 'panel' });
  root.append(header('Piano'), h('div', { class: 'piano-screen' }, panel, board));

  function range() {
    const w = window.innerWidth;
    if (kid()) return w >= 900 ? [60, 76] : [60, 72];
    if (w >= 1000) { octave = 0; return [48, 84]; }
    if (w >= 560) return [48 + octave, 72 + octave];
    return [60 + octave, 72 + octave];
  }

  function build() {
    release();
    keys.clear();
    const [lo, hi] = range();
    const whites = [];
    for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
    board.style.setProperty('--n', whites.length);
    board.replaceChildren();
    for (let m = lo; m <= hi; m++) {
      const black = isBlack(m);
      const el = h('div', { class: `key ${black ? 'black' : 'white'} ${noteClass(m)}`, 'data-midi': m },
        !black && h('span', { class: 'label' }, noteName(m)));
      if (black) el.style.setProperty('--i', whites.indexOf(m - 1) + 1);
      keys.set(m, el);
      board.append(el);
    }
    hint();
  }

  function press(id, midi) {
    const old = held.get(id);
    if (old?.midi === midi) return;
    lift(id);
    if (midi === null) return;
    held.set(id, { midi, stop: playNote(midi) });
    keys.get(midi)?.classList.add('down');
    judge(midi);
  }
  function lift(id) {
    const o = held.get(id);
    if (!o) return;
    held.delete(id);
    if (!sustain) o.stop();
    if (![...held.values()].some((x) => x.midi === o.midi)) keys.get(o.midi)?.classList.remove('down');
  }
  function release() { for (const id of [...held.keys()]) lift(id); }

  const midiAt = (e) => {
    const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.key');
    return k && board.contains(k) ? Number(k.dataset.midi) : null;
  };
  board.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    press(e.pointerId, midiAt(e));
  });
  const move = (e) => { if (held.has(e.pointerId)) { const m = midiAt(e); if (m !== null) press(e.pointerId, m); } };
  const up = (e) => lift(e.pointerId);
  const kd = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = CODES.indexOf(e.code);
    if (i < 0) return;
    e.preventDefault();
    press(e.code, 60 + octave + i);
  };
  const ku = (e) => lift(e.code);
  let width = window.innerWidth;
  const resize = () => { if (window.innerWidth !== width) { width = window.innerWidth; build(); } };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  window.addEventListener('resize', resize);
  window.addEventListener('blur', release);

  /* ----- Morceau guidé ----- */
  function hint() {
    for (const el of keys.values()) el.classList.remove('next');
    if (song && pos < song.notes.length && !stopDemo) keys.get(song.notes[pos][0])?.classList.add('next');
  }
  function judge(midi) {
    if (!song || stopDemo || pos >= song.notes.length) return;
    if (midi !== song.notes[pos][0]) { missed++; return; }
    pos++;
    if (pos === song.notes.length) finish(); else { hint(); strip(); }
  }
  function strip() {
    const el = panel.querySelector('.strip');
    if (!el) return;
    [...el.children].forEach((c, i) => { c.classList.toggle('done', i < pos); c.classList.toggle('now', i === pos); });
    const cur = el.children[pos];
    if (cur) el.scrollTo({ left: cur.offsetLeft - el.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' });
  }
  function open(s) {
    song = s; pos = 0; missed = 0;
    if (octave) octave = 0;
    build();
    panel.replaceChildren(
      h('div', { class: 'row' },
        h('strong', { class: 'grow' }, s.titre),
        button('Écouter', demo, { kind: 'small', ic: 'play', class: 'btn small demo' }),
        button('Fermer', close, { kind: 'small quiet' })),
      h('div', { class: 'strip' }, s.notes.map(([m, d]) => {
        const el = h('span', { class: `pill ${noteClass(m)}` }, noteName(m));
        el.style.setProperty('--d', d);
        return el;
      })));
    strip();
    speak('Appuie sur la touche qui brille.');
  }
  async function demo() {
    if (stopDemo) { endDemo(); return; }
    await Promise.all([audioReady(), loadPiano()]);
    if (!song) return;
    const beat = 0.5;
    let t = now() + 0.15;
    const marks = song.notes.map(([m, d]) => { const x = { t, m, d: d * beat }; t += d * beat; return x; });
    const end = t;
    pos = 0; missed = 0;
    stopDemo = schedule(marks.map((x) => ({ t: x.t, play: (w) => playNote(x.m, { when: w, duration: x.d * 0.92 }) })));
    panel.querySelector('.demo span:last-child').textContent = 'Arrêter';
    hint();
    let last = -1;
    const draw = () => {
      if (!stopDemo) return;
      const ht = heardAt(performance.now());
      const i = marks.findLastIndex ? marks.findLastIndex((x) => x.t <= ht) : marks.filter((x) => x.t <= ht).length - 1;
      if (i !== last && i >= 0) {
        for (const k of keys.values()) k.classList.remove('demo');
        keys.get(marks[i].m)?.classList.add('demo');
        pos = i; strip(); last = i;
      }
      if (ht > end) endDemo(); else raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
  }
  function endDemo() {
    stopDemo?.();
    stopDemo = null;
    cancelAnimationFrame(raf);
    for (const k of keys.values()) k.classList.remove('demo');
    pos = 0; missed = 0;
    const b = panel.querySelector('.demo span:last-child');
    if (b) b.textContent = 'Écouter';
    hint(); strip();
  }
  function finish() {
    const n = missed <= 1 ? 3 : missed <= 5 ? 2 : 1;
    const s = song;
    recordStars(`piano/${s.id}`, n);
    song = null;
    hint();
    panel.replaceChildren(h('div', { class: 'row result' }, stars(n), h('strong', { class: 'grow' }, `Bravo, vous avez joué « ${s.titre} » !`.replace('vous avez', kid() ? 'tu as' : 'vous avez')),
      button('Rejouer', () => open(s), { kind: 'small' }), button('Autres morceaux', close, { kind: 'small quiet' })));
    speak('Bravo, tu as joué tout le morceau !');
  }
  function close() {
    if (stopDemo) endDemo();
    song = null;
    menu();
    hint();
  }
  function menu() {
    fill(panel,
      h('div', { class: 'songs' }, SONGS.map((s) => h('button', { type: 'button', class: 'song', onclick: () => open(s) },
        h('strong', {}, s.titre), h('span', {}, s.info), stars(starsFor(`piano/${s.id}`))))),
      !kid() && h('div', { class: 'row tools' },
        button('Octave −', () => shift(-12), { kind: 'small quiet octave' }),
        button('Octave +', () => shift(12), { kind: 'small quiet octave' }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: sustain, onchange: (e) => { sustain = e.target.checked; } }), 'Pédale')));
  }
  function shift(d) {
    const max = window.innerWidth >= 560 ? [0, 12] : [-12, 12];
    octave = Math.min(max[1], Math.max(max[0], octave + d));
    build();
  }

  loadPiano();
  menu();
  build();
  const wanted = SONGS.find((s) => s.id === arg);
  if (wanted) open(wanted); else if (kid()) speak('Joue ce que tu veux, ou choisis une chanson.');

  return () => {
    stopDemo?.();
    stopDemo = null;
    cancelAnimationFrame(raf);
    sustain = false;
    release();
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    window.removeEventListener('keydown', kd);
    window.removeEventListener('keyup', ku);
    window.removeEventListener('resize', resize);
    window.removeEventListener('blur', release);
  };
}

/* ---------- Batterie ---------- */
const PADS = [
  { id: 'crash', nom: 'Cymbale', code: 'KeyT', c: 'n4' },
  { id: 'open', nom: 'Charleston ouvert', court: 'Tchii', code: 'KeyY', c: 'n5' },
  { id: 'hat', nom: 'Charleston fermé', court: 'Tss', code: 'KeyU', c: 'n7' },
  { id: 'tom', nom: 'Tom aigu', court: 'Tom', code: 'KeyG', c: 'n9' },
  { id: 'floor', nom: 'Tom grave', court: 'Gros tom', code: 'KeyH', c: 'n11' },
  { id: 'clap', nom: 'Clap', court: 'Clap', code: 'KeyJ', c: 'n2' },
  { id: 'kick', nom: 'Grosse caisse', court: 'Boum', code: 'KeyV', c: 'n0' },
  { id: 'snare', nom: 'Caisse claire', court: 'Tac', code: 'KeyB', c: 'n2b' },
];

export function drumScreen(root) {
  const pads = PADS.filter((p) => !kid() || !['open', 'floor'].includes(p.id));
  const els = new Map();
  let timer = null;
  let bpm = kid() ? 80 : 90;

  const hit = (p) => {
    playDrum(p.id);
    const el = els.get(p.id);
    el.classList.remove('hit');
    void el.offsetWidth; // relance l'animation
    el.classList.add('hit');
  };
  const grid = h('div', { class: 'pads' }, pads.map((p) => {
    const el = h('button', {
      type: 'button', class: `pad ${p.c} pad-${p.id}`,
      onpointerdown: (e) => { e.preventDefault(); hit(p); },
      onkeydown: (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); hit(p); } },
    }, h('span', {}, kid() ? p.court || p.nom : p.nom));
    els.set(p.id, el);
    return el;
  }));

  const btn = button('Métronome', toggle, { kind: 'small', ic: 'play' });
  const out = h('output', {}, `${bpm}`);
  function toggle() {
    if (timer) { clearInterval(timer); timer = null; } else {
      let next = now() + 0.1;
      let i = 0;
      timer = setInterval(() => {
        while (next < now() + 0.15) { playDrum(i % 4 ? 'tick' : 'tock', next); next += 60 / bpm; i++; }
      }, 30);
    }
    btn.classList.toggle('on', !!timer);
    btn.setAttribute('aria-pressed', String(!!timer));
    btn.firstChild.replaceWith(icon(timer ? 'stop' : 'play'));
  }
  const kd = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    const p = pads.find((x) => x.code === e.code);
    if (p) hit(p);
  };
  window.addEventListener('keydown', kd);

  root.append(header('Batterie'), h('div', { class: 'drum-screen' },
    h('div', { class: 'row tools' }, btn,
      h('label', { class: 'tempo' }, h('input', { type: 'range', min: 50, max: 160, value: bpm, 'aria-label': 'Tempo', oninput: (e) => { bpm = Number(e.target.value); out.textContent = bpm; } }), out, kid() ? '' : ' à la noire')),
    grid));
  if (kid()) speak('Tape sur les tambours !');
  return () => { clearInterval(timer); window.removeEventListener('keydown', kd); };
}
