import { h, header, button, icon, stars, speak } from './ui.js';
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

const LEVELS = {
  enfant: [
    melody('monte', true),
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
    chords('acc2', ['maj', 'min', 'dim', 'dom'], 'Avec l’accord diminué et la septième de dominante.'),
  ],
};

export function earScreen(root) {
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
        h('div', { class: `choices k${level.choices.length}` }, btns), info);
      const first = q === 0 ? speak(level.question) : Promise.resolve();
      first.then(() => { if (alive && my === token && !done) replay(); });
    });
  }

  menu();
  return () => { alive = false; token++; };
}
