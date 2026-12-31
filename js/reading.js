import { h, fill, header, button, stars, icon, speak, reminder, choiceGrid } from './ui.js';
import { kid, starsFor, recordStars, recordAnswer, errorWeight } from './store.js';
import { noteName, noteClass } from './notes.js';
import { audio, loadPiano, playNote, wait } from './audio.js';
import { staff, sheet, midiOf, miniKeyboard, silence, run } from './parts.js';

const plain = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ d: from + i, acc: 0 }));
// Écouter une mesure et retrouver sa partition parmi deux.
const TUNES = {
  premiere: [['0q 1q 2h', '2q 1q 0h'], ['0q 0q 4h', '0q 2q 4h'], ['4q 3q 2q 1q', '1q 2q 3q 4q'], ['0q 2q 0q 2q', '0h 2h'], ['0q rq 2q rq', '0q 2q 4q rq'], ['4h 0h', '4q 4q 0h']],
  partition: [['0q 2q 4q 2q', '0q 2q 4q 7q'], ['4e 5e 4q 2h', '4q 5q 4q 2q'], ['7q 6q 5q 4q', '7q 5q 6q 4q'], ['2e 3e 4e 5e 4h', '2e 3e 4e 3e 2h'], ['0q rq 4q rq', '0q 4q rq 4q'], ['4q 7q 6e 5e 4q', '4q 7q 5e 6e 4q'], ['2h rh', '2q 2q rh'], ['0e 2e 4q 0e 2e 4q', '0q 2e 4e 0q 2e 4e'], ['5q 4e 3e 2h', '5q 3e 4e 2h'], ['1q 5q 4h', '1q 4q 5h']],
};
const whichScore = (id) => (q) => {
  const list = TUNES[id];
  const pair = list[(q + whichScore.shift) % list.length];
  const ans = Math.random() < 0.5 ? 0 : 1;
  const draw = pair.map((t) => sheet(t, { small: true, colored: id === 'premiere' }));
  // On joue sans montrer la bonne réponse : la note jouée n'est mise en valeur qu'ensuite.
  const quiet = sheet(pair[ans], { small: true });
  return { key: pair[0].replace(/\W/g, ''), ans: String(ans), title: kid() ? 'Quelle partition entends-tu ?' : 'Quelle partition entendez-vous ?', sound: () => quiet.sounds(kid() ? 80 : 92), after: () => draw[ans].sounds(kid() ? 80 : 92),
    choices: draw.map((el, i) => ({ id: String(i), draw: () => el, aria: `Partition ${i + 1}` })), said: 'Regardez la bonne partition pendant qu’elle joue.' };
};
whichScore.shift = 0;
const NUMBERS = { 1: 'Seconde', 2: 'Tierce', 3: 'Quarte', 4: 'Quinte', 5: 'Sixte', 6: 'Septième', 7: 'Octave' };
const seen = (q) => {
  const gap = 1 + ((q * 3 + whichScore.shift) % 7);
  const low = Math.floor(Math.random() * (11 - gap));
  const near = [gap, gap > 1 ? gap - 1 : 3, gap < 7 ? gap + 1 : 5, gap > 4 ? gap - 3 : gap + 3];
  return { key: String(gap), ans: String(gap), title: 'Quel intervalle voyez-vous ?', view: staff([{ d: low }, { d: low + gap }], { width: 240 }),
    after: () => [[0, (t) => playNote(midiOf({ d: low }), { when: t, duration: 0.8 })], [0.7, (t) => playNote(midiOf({ d: low + gap }), { when: t, duration: 1 })]],
    choices: [...new Set(near)].sort((a, b) => a - b).map((n) => ({ id: String(n), label: NUMBERS[n] })), said: `${NUMBERS[gap]} : ${gap + 1} notes en comptant les deux extrémités.` };
};
// Tonalités majeures, de quatre bémols à quatre dièses.
const TONICS = { '-4': [69, '♭'], '-3': [64, '♭'], '-2': [71, '♭'], '-1': [65, ''], 0: [60, ''], 1: [67, ''], 2: [62, ''], 3: [69, ''], 4: [64, ''] };
export const tonic = (n) => `${noteName(TONICS[n][0])}${TONICS[n][1]}`;
const armure = (q) => {
  const list = [1, -1, 2, -2, 3, -3, 0, 4, -4], key = list[(q * 2 + whichScore.shift) % 9], others = list.filter((x) => x !== key).sort(() => Math.random() - 0.5).slice(0, 3), root = TONICS[key][0] - (key < -1 ? 1 : 0);
  return { key: `k${key}`, ans: String(key), title: 'Quelle est cette tonalité majeure ?', view: staff([], { width: 220, key }), after: () => [0, 4, 7, 12].map((s, i) => [i * 0.22, (t) => playNote(root + s - (root > 66 ? 12 : 0), { when: t, duration: 1.1 - i * 0.2, velocity: 0.6 })]),
    choices: [key, ...others].sort((a, b) => a - b).map((k) => ({ id: String(k), label: tonic(k) })), said: key > 0 ? `${tonic(key)} majeur : un demi-ton au-dessus du dernier dièse.` : key < -1 ? `${tonic(key)} majeur : l’avant-dernier bémol donne son nom.` : key ? `Un seul bémol : ${tonic(key)} majeur.` : `Ni dièse ni bémol : ${tonic(0)} majeur.` };
};
const LEVELS = {
  enfant: [
    { id: 'couleurs', nom: 'Notes en couleurs', desc: 'De do à sol, avec les couleurs', notes: plain(0, 4), colored: true },
    { id: 'portee', nom: 'Notes sur la portée', desc: 'De do à sol, sans les couleurs', notes: plain(0, 4) },
    { id: 'premiere', nom: 'Trouve la partition', desc: 'Écoute, puis choisis le bon dessin', make: whichScore('premiere') },
  ],
  adulte: [
    { id: 'cle', nom: 'Clé de sol, premiers repères', desc: 'De do à si, sur la portée.', notes: plain(0, 6) },
    { id: 'cle2', nom: 'Toute la portée', desc: 'Du do central au la aigu.', notes: plain(0, 12) },
    { id: 'alterations', nom: 'Dièses et bémols', desc: 'Lisez la note, puis jouez-la au clavier.', keys: true,
      notes: [{ d: 0, acc: 1 }, { d: 1, acc: 1 }, { d: 1, acc: -1 }, { d: 2, acc: -1 }, { d: 3, acc: 1 }, { d: 4, acc: 1 }, { d: 4, acc: -1 }, { d: 5, acc: -1 }, { d: 5, acc: 1 }, { d: 6, acc: -1 }] },
    { id: 'intervalles', nom: 'Intervalles sur la portée', desc: 'De la seconde à l’octave, d’un coup d’œil.', make: seen },
    { id: 'partition', nom: 'Suivre une partition', desc: 'Écoutez une mesure et retrouvez sa partition.', make: whichScore('partition') },
    { id: 'fa', nom: 'Clé de fa', desc: 'La main gauche et les instruments graves.', notes: plain(-10, -2), clef: 'fa' },
    { id: 'armures', nom: 'Les armures', desc: 'De quatre bémols à quatre dièses, trouvez la tonalité.', make: armure },
  ],
};

export function readingScreen(root, arg) {
  let token = 0;
  const body = h('div', { class: 'game' });
  root.append(header(kid() ? 'Je lis les notes' : 'Lecture'), body);
  loadPiano();
  const levels = LEVELS[kid() ? 'enfant' : 'adulte'];

  function menu() {
    token++;
    fill(body,
      h('p', { class: 'lead' }, kid() ? 'Regarde la note et trouve son nom.' : 'Regardez la note, puis trouvez-la le plus vite possible.'),
      h('div', { class: 'levels' }, levels.map((l) => h('button', { type: 'button', class: 'level', onclick: () => start(l) },
        h('strong', {}, l.nom), h('span', {}, l.desc), stars(starsFor(`lecture/${l.id}`))))));
  }

  async function start(level) {
    const my = ++token;
    audio();
    const total = kid() ? 6 : 10;
    let good = 0;
    let last = null;
    whichScore.shift = Math.floor(Math.random() * 6);
    const t0 = performance.now();
    for (let q = 0; q < total; q++) {
      if (level.make) {
        const right = await askMade(level, q, total, my);
        if (my !== token) return;
        good += right ? 1 : 0;
        continue;
      }
      const pool = level.notes.filter((n) => n !== last);
      const w = pool.map((n) => errorWeight(`lecture/${level.id}`, `${n.d}_${n.acc}`));
      let x = Math.random() * w.reduce((a, b) => a + b, 0);
      last = pool[Math.max(0, w.findIndex((v) => (x -= v) < 0))];
      const ok = await ask(level, last, q, total);
      if (my !== token) return;
      good += ok ? 1 : 0;
    }
    const n = good === total ? 3 : good >= total * 0.75 ? 2 : good >= total * 0.5 ? 1 : 0;
    const pace = Math.round((performance.now() - t0) / 100 / total) / 10;
    recordStars(`lecture/${level.id}`, n, good === total && level.id.startsWith('cle') ? pace : null);
    const msg = kid() ? (n ? 'Bravo, tu sais lire !' : 'On réessaie ?') : `${good} notes justes sur ${total}`;
    fill(body, h('div', { class: 'end' }, stars(n), h('h2', {}, msg),
      !kid() && !level.make && h('p', { class: 'note' }, `${pace.toFixed(1).replace('.', ',')} secondes par note`),
      h('div', { class: 'row center' }, button(kid() ? 'Encore !' : 'Recommencer', () => start(level), { kind: 'main' }), button('Autres exercices', menu, { kind: 'quiet' }))));
    speak(msg);
  }

  function askMade(level, q, total, my) {
    return new Promise((resolve) => {
      const m = level.make(q);
      const info = h('div', { class: 'feedback', role: 'status' });
      const again = m.sound && h('button', { type: 'button', class: 'listen', 'aria-label': 'Réécouter', onclick: () => play() }, icon('voice'));
      const play = () => { run(m.sound()); again.classList.remove('ping'); void again.offsetWidth; again.classList.add('ping'); };
      const btns = m.choices.map((c) => h('button', { type: 'button', class: `choice${c.draw ? ' drawn' : ''}`, 'data-id': c.id, 'aria-label': c.aria, onclick: async (e) => {
        const ok = c.id === m.ans;
        btns.forEach((b) => { b.disabled = true; if (b.dataset.id === m.ans) b.classList.add('right'); });
        if (!ok) e.currentTarget.classList.add('wrong');
        recordAnswer(`lecture/${level.id}`, m.key, ok);
        run(m.after());
        if (ok) { info.textContent = kid() ? 'Oui !' : 'Juste'; await wait(m.sound ? 1500 : 1300); resolve(true); return; }
        fill(info, h('span', {}, kid() ? 'Regarde : c’était celle-ci.' : m.said), button('Suivant', () => resolve(false), { kind: 'main small' }));
      } }, c.draw ? c.draw() : c.label));
      fill(body,
        h('div', { class: 'dots', 'aria-label': `Question ${q + 1} sur ${total}` }, Array.from({ length: total }, (_, i) => h('i', { class: i < q ? 'past' : i === q ? 'cur' : '' }))),
        h('h2', {}, m.title), again, m.view, h('div', { class: choiceGrid(m.choices) }, btns), info, reminder(`lecture/${level.id}`));
      if (m.sound) (q === 0 ? speak(m.title) : Promise.resolve()).then(() => { if (my === token && info.isConnected && !info.textContent) play(); });
    });
  }

  function ask(level, note, q, total) {
    return new Promise((resolve) => {
      const midi = midiOf(note);
      let done = false;
      const info = h('div', { class: 'feedback', role: 'status' });
      const answer = async (ok) => {
        done = true;
        recordAnswer(`lecture/${level.id}`, `${note.d}_${note.acc}`, ok);
        if (!level.keys) playNote(midi, { duration: 0.8 });
        if (ok) { info.textContent = kid() ? 'Oui !' : 'Juste'; await wait(kid() ? 900 : 550); resolve(true); return; }
        const full = level.keys ? `${noteName(midi - note.acc)}${note.acc > 0 ? '♯' : '♭'}` : noteName(midi);
        fill(info, h('span', {}, `C’était : ${full}.`), button('Suivant', () => resolve(false), { kind: 'main small' }));
      };
      let input;
      if (level.keys) {
        input = miniKeyboard(60, 71, (m) => { if (done) return; input.mark([midi]); answer(m === midi); });
      } else {
        const names = [...new Set(level.notes.map((n) => midiOf(n) % 12))].sort((a, b) => a - b);
        input = h('div', { class: 'names', style: `--cols:${names.length > 5 ? 4 : names.length}` }, names.map((pc) => h('button', { type: 'button', class: `choice ${kid() ? noteClass(pc) : ''}`, 'data-pc': pc, onclick: (e) => {
          if (done) return;
          const ok = pc === midi % 12;
          for (const b of input.children) { b.disabled = true; if (Number(b.dataset.pc) === midi % 12) b.classList.add('right'); }
          if (!ok) e.currentTarget.classList.add('wrong');
          answer(ok);
        } }, noteName(pc))));
      }
      fill(body,
        h('div', { class: 'dots', 'aria-label': `Question ${q + 1} sur ${total}` }, Array.from({ length: total }, (_, i) => h('i', { class: i < q ? 'past' : i === q ? 'cur' : '' }))),
        h('h2', {}, level.keys ? 'Jouez cette note' : 'Quelle est cette note ?'),
        staff([note], { colored: level.colored, width: 220, clef: level.clef }), input, info, reminder(`lecture/${level.id}`));
      if (q === 0) speak('Quelle est cette note ?');
    });
  }

  const wanted = levels.find((l) => l.id === arg);
  if (wanted) start(wanted); else menu();
  return () => { token++; silence(); };
}
