import { h, header, button, icon, stars, speak, reminder, choiceGrid } from './ui.js';
import { kid, starsFor, recordStars, recordAnswer, errorWeight } from './store.js';
import { noteName, noteClass } from './notes.js';
import { audioReady, loadPiano, playNote, playDrum, now, wait } from './audio.js';

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const seq = (...notes) => (t) => notes.forEach((m, i) => playNote(m, { when: t + i * 0.75, duration: 0.8 }));
const chord = (root, steps) => (t) => {
  steps.forEach((s) => playNote(root + s, { when: t, duration: 1.7, velocity: 0.6 }));
  steps.forEach((s, i) => playNote(root + s, { when: t + 1.9 + i * 0.32, duration: 0.6, velocity: 0.6 }));
};

const INTERVALS = {
  2: 'Seconde majeure', 3: 'Tierce mineure', 4: 'Tierce majeure', 5: 'Quarte juste', 7: 'Quinte juste', 9: 'Sixte majeure', 12: 'Octave',
};
const interval = (id, list, desc) => ({
  id, nom: 'Intervalles', desc,
  question: 'Quel intervalle entendez-vous ?',
  choices: list.map((n) => ({ id: String(n), label: INTERVALS[n] })),
  gen: (c) => { const r = rnd(55, 65); return seq(r, r + Number(c)); },
});
const CHORDS = { maj: ['Majeur', [0, 4, 7]], min: ['Mineur', [0, 3, 7]], dim: ['Diminué', [0, 3, 6]], dom: ['Septième de dominante', [0, 4, 7, 10]] };
const chords = (id, list, desc) => ({
  id, nom: 'Accords', desc,
  question: 'Quel accord entendez-vous ?',
  choices: list.map((c) => ({ id: c, label: CHORDS[c][0] })),
  gen: (c) => chord(rnd(53, 62), CHORDS[c][1]),
});
const melody = (id, childVersion) => ({
  id, nom: childVersion ? 'Ça monte ou ça descend ?' : 'Montant ou descendant',
  desc: childVersion ? 'Deux notes de piano' : 'La seconde note est-elle plus aiguë ou plus grave ? Les écarts sont petits.',
  question: childVersion ? 'Est-ce que ça monte, ou est-ce que ça descend ?' : 'Dans quel sens va la mélodie ?',
  choices: [{ id: 'up', label: childVersion ? 'Ça monte' : 'Elle monte', icon: 'up', c: 'n7' }, { id: 'down', label: childVersion ? 'Ça descend' : 'Elle descend', icon: 'down', c: 'n0' }],
  gen: (c) => { const r = rnd(60, 70); const d = childVersion ? rnd(5, 10) : rnd(1, 3); return seq(r, c === 'up' ? r + d : r - d); },
});

// Deux sons à distinguer, mode enfant.
const pair = (id, nom, desc, question, choices, gen) => ({ id, nom, desc, question, choices, gen });
const INVERSIONS = { fond: [0, 4, 7], r1: [4, 7, 12], r2: [7, 12, 16] };
const CADENCES = { parfaite: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7, 12]], demi: [[0, 4, 7], [5, 9, 12], [2, 5, 9], [7, 11, 14]], rompue: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16]] };
const SCALES = { maj: [0, 2, 4, 5, 7, 9, 11, 12], min: [0, 2, 3, 5, 7, 8, 10, 12], harm: [0, 2, 3, 5, 7, 8, 11, 12], penta: [0, 3, 5, 7, 10, 12] };

const LEVELS = {
  enfant: [
    melody('monte', true),
    pair('sauts', 'Petit pas ou grand saut ?', 'Deux notes voisines, ou loin l’une de l’autre', 'Est-ce un petit pas, ou un grand saut ?',
      [{ id: 'pas', label: 'Petit pas', c: 'n5' }, { id: 'saut', label: 'Grand saut', c: 'n2' }],
      (c) => { const r = rnd(62, 68); const d = (c === 'pas' ? 2 : rnd(7, 10)) * (Math.random() < 0.5 ? 1 : -1); return seq(r, r + d); }),
    pair('nuances', 'Fort ou doux ?', 'La même note, deux façons', 'Est-ce fort, ou est-ce doux ?',
      [{ id: 'fort', label: 'Fort', c: 'n0' }, { id: 'doux', label: 'Doux', c: 'n9' }],
      (c) => { const r = rnd(60, 69); return (t) => [0, 4, 7].forEach((s, i) => playNote(r + s, { when: t + i * 0.4, duration: 0.5, velocity: c === 'fort' ? 1 : 0.16 })); }),
    pair('durees', 'Long ou court ?', 'Écoute quand le son s’arrête', 'Est-ce que le son est long, ou court ?',
      [{ id: 'long', label: 'Long', c: 'n7' }, { id: 'court', label: 'Court', c: 'n2' }],
      (c) => { const r = rnd(58, 67); return (t) => playNote(r, { when: t, duration: c === 'long' ? 2.2 : 0.18 }); }),
    pair('humeur', 'Joyeux ou triste ?', 'Deux couleurs d’accord', 'Cet accord est plutôt joyeux, ou plutôt triste ?',
      [{ id: 'joyeux', label: 'Joyeux', c: 'n4' }, { id: 'triste', label: 'Triste', c: 'n9' }],
      (c) => chord(rnd(57, 64), c === 'joyeux' ? [0, 4, 7] : [0, 3, 7])),
    {
      id: 'timbres', nom: 'Qui joue ?', desc: 'Quatre sons à reconnaître', question: 'Quel instrument entends-tu ?',
      choices: [
        { id: 'piano', label: 'Piano', icon: 'piano', c: 'n9' }, { id: 'tambour', label: 'Tambour', icon: 'drum', c: 'n0' },
        { id: 'cymbale', label: 'Cymbale', icon: 'cymbal', c: 'n4' }, { id: 'mains', label: 'Mains', icon: 'clap', c: 'n7' }],
      gen: (c) => (t) => {
        const r = rnd(58, 70);
        if (c === 'piano') [0, 4, 7].forEach((s, i) => playNote(r + s, { when: t + i * 0.35, duration: 0.6 }));
        else [0, 0.35, 0.7].forEach((d) => playDrum({ tambour: 'floor', cymbale: 'crash', mains: 'clap' }[c], t + d));
      },
    },
    {
      id: 'couleurs', nom: 'La note mystère', desc: 'Do, mi ou sol', question: 'Écoute le do, puis trouve la deuxième note.',
      choices: [60, 64, 67].map((m) => ({ id: String(m), note: m, c: noteClass(m) })),
      gen: (c) => seq(60, Number(c)),
    },
  ],
  adulte: [
    melody('contour', false),
    interval('int1', [4, 7, 12], 'Tierce majeure (4 demi-tons), quinte (7), octave (12).'),
    interval('int2', [2, 3, 4, 5, 7, 9, 12], 'Sept intervalles, de la seconde à l’octave.'),
    chords('acc1', ['maj', 'min'], 'Seule la tierce change : 4 demi-tons en majeur, 3 en mineur.'),
    pair('gammes', 'Gammes', 'Gamme majeure ou gamme mineure naturelle.', 'Quelle gamme entendez-vous ?',
      [{ id: 'maj', label: 'Majeure' }, { id: 'min', label: 'Mineure' }],
      (c) => { const r = rnd(55, 62); return (t) => SCALES[c].forEach((s, i) => playNote(r + s, { when: t + i * 0.3, duration: 0.4 })); }),
    pair('gammes2', 'Quatre gammes', 'Majeure, deux mineures et la pentatonique.', 'Quelle gamme entendez-vous ?',
      [{ id: 'maj', label: 'Majeure' }, { id: 'min', label: 'Mineure naturelle' }, { id: 'harm', label: 'Mineure harmonique' }, { id: 'penta', label: 'Pentatonique' }],
      (c) => { const r = rnd(55, 62); return (t) => SCALES[c].forEach((s, i) => playNote(r + s, { when: t + i * 0.32, duration: 0.42 })); }),
    pair('renv', 'Renversements', 'Le même accord majeur, avec une basse différente.', 'Quelle position entendez-vous ?',
      [{ id: 'fond', label: 'Position fondamentale' }, { id: 'r1', label: 'Premier renversement' }, { id: 'r2', label: 'Deuxième renversement' }],
      (c) => { const r = rnd(52, 57); return (t) => { INVERSIONS[c].forEach((s) => playNote(r + s, { when: t, duration: 1.7, velocity: 0.6 })); INVERSIONS[c].forEach((s, i) => playNote(r + s, { when: t + 1.9 + i * 0.35, duration: 0.6, velocity: 0.6 })); }; }),
    pair('cadences', 'Cadences', 'Comment la phrase se termine-t-elle ?', 'Quelle cadence entendez-vous ?',
      [{ id: 'parfaite', label: 'Parfaite' }, { id: 'demi', label: 'Demi-cadence' }, { id: 'rompue', label: 'Rompue' }],
      (c) => { const r = rnd(55, 59); return (t) => CADENCES[c].forEach((ch, i) => { const d = i === 3 ? 1.8 : 0.75; playNote(r + ch[0] - 12, { when: t + i * 0.8, duration: d, velocity: 0.6 }); ch.forEach((s) => playNote(r + s, { when: t + i * 0.8, duration: d, velocity: 0.45 })); }); }),
    chords('acc2', ['maj', 'min', 'dim', 'dom'], 'Avec l’accord diminué et la septième de dominante.'),
  ],
};

export function earScreen(root, arg) {
  let alive = true;
  let token = 0;
  const body = h('div', { class: 'game' });
  root.append(header(kid() ? 'Jeu d’oreille' : 'Oreille'), body);
  loadPiano();

  function menu() {
    token++;
    body.replaceChildren(
      h('p', { class: 'lead' }, kid() ? 'Choisis un jeu.' : 'Choisissez un exercice. Vos réponses ratées reviennent plus souvent.'),
      h('div', { class: 'levels' }, LEVELS[kid() ? 'enfant' : 'adulte'].map((l) => h('button', { type: 'button', class: 'level', onclick: () => start(l) },
        h('strong', {}, l.nom), h('span', {}, l.desc), stars(starsFor(`oreille/${l.id}`))))));
    if (kid()) speak('Choisis un jeu.');
  }

  async function start(level) {
    const my = ++token;
    const total = kid() ? 5 : 8;
    let good = 0;
    await Promise.all([audioReady(), loadPiano()]);
    for (let q = 0; q < total; q++) {
      if (!alive || my !== token) return;
      good += (await ask(level, q, total, my)) ? 1 : 0;
    }
    if (!alive || my !== token) return;
    const n = good === total ? 3 : good >= total * 0.75 ? 2 : good >= total * 0.5 ? 1 : 0;
    recordStars(`oreille/${level.id}`, n);
    const msg = kid() ? (n ? 'Bravo !' : 'Tes oreilles s’entraînent. On réessaie ?') : `${good} bonnes réponses sur ${total}`;
    body.replaceChildren(h('div', { class: 'end' }, stars(n), h('h2', {}, msg),
      h('div', { class: 'row center' }, button(kid() ? 'Encore !' : 'Recommencer', () => start(level), { kind: 'main' }), button('Autres exercices', menu, { kind: 'quiet' }))));
    speak(msg);
  }

  function pick(level) {
    const w = level.choices.map((c) => errorWeight(level.id, c.id));
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    return level.choices[w.findIndex((v) => (x -= v) < 0)] || level.choices[0];
  }

  function ask(level, q, total, my) {
    return new Promise((resolve) => {
      const answer = pick(level);
      const sound = level.gen(answer.id);
      let done = false;
      const wave = h('button', { type: 'button', class: 'listen', 'aria-label': 'Réécouter' }, icon('voice'));
      const replay = () => {
        sound(now() + 0.06);
        wave.classList.remove('ping'); void wave.offsetWidth; wave.classList.add('ping');
      };
      wave.addEventListener('click', replay);
      const info = h('div', { class: 'feedback', role: 'status' });
      const btns = level.choices.map((c) => h('button', { type: 'button', class: `choice ${c.c || ''}`, 'data-id': c.id, onclick: () => choose(c) },
        c.icon && icon(c.icon), h('span', {}, c.note ? noteName(c.note) : c.label)));

      async function choose(c) {
        if (done) return;
        done = true;
        const ok = c === answer;
        recordAnswer(level.id, answer.id, ok);
        btns.forEach((b) => { b.disabled = true; if (b.dataset.id === answer.id) b.classList.add('right'); else if (b.dataset.id === c.id) b.classList.add('wrong'); });
        if (ok) {
          info.textContent = kid() ? 'Oui !' : 'Juste';
          await wait(kid() ? 1300 : 850);
          resolve(true);
          return;
        }
        const name = answer.note ? noteName(answer.note) : answer.label;
        info.replaceChildren(h('span', {}, kid() ? `C’était : ${name}. Réécoute bien.` : `C’était : ${name.toLowerCase()}.`),
          button('Suivant', () => resolve(false), { kind: 'main small' }));
        replay();
      }

      body.replaceChildren(
        h('div', { class: 'dots', 'aria-label': `Question ${q + 1} sur ${total}` }, Array.from({ length: total }, (_, i) => h('i', { class: i < q ? 'past' : i === q ? 'cur' : '' }))),
        h('h2', {}, level.question), wave,
        h('div', { class: choiceGrid(level.choices) }, btns), info, reminder(`oreille/${level.id}`) || '');
      const first = q === 0 ? speak(level.question) : Promise.resolve();
      first.then(() => { if (alive && my === token && !done) replay(); });
    });
  }

  const wanted = LEVELS[kid() ? 'enfant' : 'adulte'].find((l) => l.id === arg);
  if (wanted) start(wanted); else menu();
  return () => { alive = false; token++; };
}
