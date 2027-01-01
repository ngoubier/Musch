// Improviser : cinq notes qui vont toujours bien sur un accompagnement. Jeu libre, ou questions et réponses.
import { h, fill, header, button, icon, stars, speak, reminder } from './ui.js';
import { kid, starsFor, recordStars } from './store.js';
import { noteName, noteClass } from './notes.js';
import { playNote, playInstrument, playString, loadStrings, playSynth, playDrum, now, heard } from './audio.js';
import { listenMidi } from './midi.js';
import { pickSound } from './sound.js';
import { player } from './parts.js';

const MINOR = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79], MAJOR = [60, 62, 64, 67, 69, 72];
// Un accord par mesure. home : la note où l'on se pose.
const STYLES = {
  adulte: [
    { id: 'pop', nom: 'Pop', bpm: 92, beats: 4, chords: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], home: 9, pads: MINOR, beat: 'pop' },
    { id: 'blues', nom: 'Blues', bpm: 84, beats: 4, chords: [[45, 57, 61, 67], [50, 57, 60, 66], [45, 57, 61, 67], [40, 56, 59, 62]], home: 9, pads: MINOR, beat: 'swing' },
    { id: 'valse', nom: 'Valse', bpm: 112, beats: 3, chords: [[45, 57, 60, 64], [50, 57, 62, 65], [40, 55, 59, 64], [45, 57, 60, 64]], home: 9, pads: MINOR, beat: 'valse' },
  ],
  enfant: [
    { id: 'doux', nom: 'Tout doux', bpm: 80, beats: 4, chords: [[48, 60, 64, 67], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 67]], home: 0, pads: MAJOR, beat: 'doux' },
    { id: 'fete', nom: 'La fête', bpm: 104, beats: 4, chords: [[48, 60, 64, 67], [41, 60, 65, 69], [43, 59, 62, 67], [48, 60, 64, 67]], home: 0, pads: MAJOR, beat: 'pop' },
  ],
};
function backing(s, k) {
  const b = 60 / s.bpm, [bass, ...up] = s.chords[k % 4], e = [];
  const low = (d, m = bass, len = 0.9) => e.push([d * b, (t) => playSynth(m, { when: t, duration: len * b, type: 'triangle', volume: 0.3, cut: 900 })]);
  const chord = (d, len, v = 0.24) => up.forEach((m) => e.push([d * b, (t) => playNote(m, { when: t, duration: len * b, velocity: v })]));
  const drum = (d, n, v) => e.push([d * b, (t) => playDrum(n, t, v)]);
  if (s.beat === 'valse') { low(0); chord(1, 0.8); chord(2, 0.8); drum(0, 'kick', 0.45); drum(1, 'hat', 0.4); drum(2, 'hat', 0.4); }
  else if (s.beat === 'doux') { low(0, bass, 1.8); low(2, bass, 1.8); chord(0, 3.8); [0, 1, 2, 3].forEach((i) => drum(i, 'hat', 0.25)); }
  else {
    const late = s.beat === 'swing' ? 2 / 3 : 0.5;
    low(0); low(2); low(3 + late, bass + 7 > 55 ? bass - 5 : bass + 7, 0.3); chord(0, 1.8); chord(2, 1.8);
    drum(0, 'kick', 0.6); drum(2, 'kick', 0.6); drum(1, 'snare', 0.35); drum(3, 'snare', 0.35);
    for (let i = 0; i < 4; i++) { drum(i, 'hat', 0.4); drum(i + late, 'hat', 0.25); }
  }
  return e;
}
// Une question de deux mesures : elle part de la note de repos et reste en suspens.
const RHYTHMS = { 4: [[0, 1, 2, 3, 4, 5], [0, 1.5, 2, 3, 4], [0, 0.5, 1, 2, 4, 5], [0, 2, 2.5, 3, 4]], 3: [[0, 1, 2, 3], [0, 2, 3, 4], [0, 1, 2, 3, 4]] };
export function question(s, n, rnd = Math.random) {
  const list = RHYTHMS[s.beats][n % RHYTHMS[s.beats].length], home = s.pads.findIndex((m) => m % 12 === s.home && m >= 60) % s.pads.length;
  let i = Math.max(0, home);
  return list.map((at, k) => {
    if (k) i = Math.min(s.pads.length - 1, Math.max(0, i + (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.8 ? 1 : 2)));
    if (k === list.length - 1 && s.pads[i] % 12 === s.home) i = i ? i - 1 : 1;
    return { at, m: s.pads[i] };
  });
}
const ROUNDS = 4;

export function improviseScreen(root, arg) {
  const child = kid(), list = STYLES[child ? 'enfant' : 'adulte'], body = h('div', { class: 'game impro' });
  let style = list[0], stop = () => {};
  root.append(header(child ? 'J’invente' : 'Improviser', arg ? '#improviser' : '#jouer'), body);
  if (arg === 'libre' || arg === 'question') play(arg === 'question'); else menu();
  return () => stop();

  function menu() {
    const card = (id, nom, desc) => h('a', { class: 'level', href: `#improviser/${id}`, style: 'text-decoration:none' }, h('strong', {}, nom), h('span', {}, desc), stars(starsFor(`improviser/${id}`)));
    fill(body, h('p', { class: 'lead' }, child ? 'Ces notes vont toujours bien ensemble. Tu ne peux pas te tromper !' : 'Une gamme de cinq notes sur un accompagnement : aucune ne sonne faux. Le travail porte sur le rythme, les silences et la fin des phrases.'),
      h('div', { class: 'levels' }, card('libre', child ? 'Je joue librement' : 'Jeu libre', child ? 'Invente ton air' : 'L’accompagnement tourne, vous jouez'), card('question', child ? 'Je réponds' : 'Question, réponse', child ? 'Le piano parle, puis c’est à toi' : 'Deux mesures écoutées, deux mesures à vous')));
    if (child) speak('Tu ne peux pas te tromper ! Choisis un jeu.');
  }

  function play(answering) {
    const id = `improviser/${answering ? 'question' : 'libre'}`, out = player();
    let on = false, bar = -1, hits = [], calls = [], t0 = 0;
    let voice = 'piano';
    loadStrings();
    const unplug = listenMidi((m, v) => { if (v) tap(m, pads.querySelector(`[data-midi="${m}"]`), 0.2 + 0.8 * v); });
    const choose = pickSound([['piano', 'Piano'], ['guitare', 'Guitare']], voice, (x) => { voice = x; }) || h('label', { class: 'monson' }, child ? 'Qui joue l’air ?' : 'Mélodie jouée par', h('select', { onchange: (e) => { voice = e.target.value; } }, h('option', { value: 'piano' }, 'Piano'), h('option', { value: 'guitare' }, 'Guitare')));
    const say = h('p', { class: 'lead say', role: 'status' }), turn = h('div', { class: 'tours' }), pads = h('div', { class: 'padgrid' });
    const go = button('Commencer', () => (on ? end() : start()), { kind: 'main go' });
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Style' });
    const mine = () => !answering || bar % 4 >= 2;
    const sound = (m, v) => (voice === 'piano' ? playNote(m, { duration: 1.1, velocity: v }) : voice === 'guitare' ? playString('guitare', m, { velocity: v }) : playInstrument(voice, m, { duration: 0.6, velocity: v }));
    const tap = (m, el, v = 0.85) => {
      const cut = sound(m, v);
      el?.classList.remove('hit'); void el?.offsetWidth; el?.classList.add('hit');
      if (on && bar >= 0) hits.push({ m, t: heard(performance.now()) - t0, mine: mine(), round: Math.floor(bar / 4) });
      return cut;
    };
    const paint = () => {
      seg.replaceChildren(...list.map((s) => h('button', { type: 'button', 'aria-pressed': String(s === style), onclick: () => { halt(); style = s; paint(); ready(); } }, s.nom)));
      pads.style.setProperty('--n', style.pads.length / 2);
      pads.replaceChildren(...style.pads.map((m, i) => { const el = h('button', { type: 'button', class: `ipad ${child ? noteClass(m) : ''}${m % 12 === style.home ? ' maison' : ''}`, 'data-midi': m, onpointerdown: (e) => { e.preventDefault(); tap(m, el); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) tap(m, el); } } }, noteName(m), m % 12 === style.home && icon('home')); return el; }));
    };
    const key = (e) => { const i = '1234567890'.indexOf(e.key), el = i >= 0 && !e.repeat && !e.target.closest?.('input') && pads.children[i]; if (el) tap(Number(el.dataset.midi), el); };
    window.addEventListener('keydown', key);
    const lamps = (k) => { turn.replaceChildren(...(answering ? Array.from({ length: ROUNDS }, (_, i) => h('i', { class: i < k ? 'ok' : i === k ? 'cur' : '' })) : [])); };
    const ready = () => { say.textContent = answering ? (child ? 'Écoute, puis réponds avec tes notes.' : 'Écoutez deux mesures, puis répondez pendant deux mesures.') : child ? 'La maison, c’est la note pour finir.' : 'La note marquée d’une maison est celle où l’on se pose.'; lamps(-1); };
    function halt() { out.quiet(); on = false; bar = -1; go.lastChild.textContent = 'Commencer'; body.classList.remove('atoi'); pads.querySelectorAll('.demo').forEach((x) => x.classList.remove('demo')); }
    const hidden = () => { if (document.hidden && on) { halt(); ready(); } };
    document.addEventListener('visibilitychange', hidden);
    stop = () => { halt(); unplug(); window.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hidden); };

    function start() {
      halt(); on = true; hits = []; calls = Array.from({ length: ROUNDS }, (_, n) => question(style, n));
      const b = 60 / style.bpm, len = style.beats * b;
      go.lastChild.textContent = 'Terminer'; say.textContent = '…'; t0 = 0;
      // Une mesure de compte, puis la musique.
      out.loop((k) => {
        if (!k) return Array.from({ length: style.beats }, (_, i) => [i * b, (t) => playDrum(i ? 'tick' : 'tock', t)]);
        const n = k - 1, e = answering && n >= ROUNDS * 4 ? [] : backing(style, n);
        if (answering && n % 4 === 0 && calls[n / 4]) for (const q of calls[n / 4]) e.push([q.at * b, (t) => { flash(q.m, t); return playNote(q.m, { when: t, duration: 0.8 * b, velocity: 0.8 }); }]);
        return e;
      }, len, (k) => {
        if (!on) return;
        if (k === 1) t0 = heard(performance.now());
        bar = k - 1;
        if (bar < 0) { say.textContent = child ? 'Prépare-toi…' : 'Un compte…'; return; }
        if (answering && bar >= ROUNDS * 4) { end(); return; }
        if (answering) lamps(Math.floor(bar / 4));
        body.classList.toggle('atoi', mine());
        say.textContent = !answering ? (child ? 'À toi, invente !' : 'À vous. Laissez aussi des silences.') : mine() ? (child ? 'À toi !' : 'À vous.') : child ? 'Écoute…' : 'Écoutez…';
      });
    }
    const flash = (m, t) => { setTimeout(() => { const el = pads.querySelector(`[data-midi="${m}"]`); if (!on || !el) return; el.classList.add('demo'); setTimeout(() => el.classList.remove('demo'), 260); }, Math.max(0, (t - heard(performance.now())) * 1000)); };

    function end() {
      const played = bar + 1, total = heard(performance.now()) - t0;
      halt();
      const own = hits.filter((x) => x.mine);
      if (own.length < 4) { ready(); say.textContent = child ? 'Joue encore quelques notes !' : 'Jouez au moins quelques notes pour avoir un retour.'; return; }
      const home = own.at(-1).m % 12 === style.home, tips = [];
      let n = 1;
      if (answering) {
        const rounds = new Set(own.map((x) => x.round)).size, over = hits.length - own.length, ends = [...new Set(own.map((x) => x.round))].filter((r) => own.filter((x) => x.round === r).at(-1).m % 12 === style.home).length;
        n = rounds === ROUNDS && over <= 2 && ends >= 2 ? 3 : rounds >= 3 && over <= 6 ? 2 : 1;
        tips.push(`${rounds} réponse${rounds > 1 ? 's' : ''} sur ${ROUNDS}`, over > 2 ? 'laissez finir la question avant de répondre' : ends >= 2 ? 'vos phrases se posent bien' : 'finissez plus souvent sur la note de repos');
      } else {
        // Silence : plus d'un temps et demi sans note.
        const gap = (60 / style.bpm) * 1.5, rests = own.filter((x, i) => i && x.t - own[i - 1].t > gap).length;
        n = 1 + (rests >= 2 ? 1 : 0) + (home ? 1 : 0);
        if (played < 4 || total < 8) n = Math.min(n, 2);
        tips.push(`${own.length} notes`, rests >= 2 ? 'des silences qui laissent respirer' : 'laissez davantage de silences', home ? 'une fin bien posée' : 'terminez sur la note de repos');
      }
      recordStars(id, n);
      const kidTip = answering ? (n === 3 ? 'Quelle belle conversation !' : 'Bravo ! Finis tes réponses à la maison.') : home ? 'Bravo ! Tu as fini à la maison.' : 'Joli ! Et si tu finissais à la maison ?';
      fill(say, stars(n), h('span', {}, child ? kidTip : ` ${tips.join(', ')}.`));
      go.lastChild.textContent = child ? 'Encore !' : 'Recommencer';
      if (child) speak(kidTip);
    }
    paint(); ready();
    fill(body, seg, choose, turn, say, pads, go, reminder(id));
    if (child) speak(say.textContent);
  }
}
