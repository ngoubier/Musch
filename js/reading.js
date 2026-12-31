import { h, fill, header, button, stars, speak, reminder } from './ui.js';
import { kid, starsFor, recordStars, recordAnswer, errorWeight } from './store.js';
import { noteName, noteClass } from './notes.js';
import { audio, loadPiano, playNote, wait } from './audio.js';
import { staff, midiOf, miniKeyboard, silence } from './parts.js';

const plain = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ d: from + i, acc: 0 }));
const LEVELS = {
  enfant: [
    { id: 'couleurs', nom: 'Notes en couleurs', desc: 'De do à sol, avec les couleurs', notes: plain(0, 4), colored: true },
    { id: 'portee', nom: 'Notes sur la portée', desc: 'De do à sol, sans les couleurs', notes: plain(0, 4) },
  ],
  adulte: [
    { id: 'cle', nom: 'Clé de sol, premiers repères', desc: 'De do à si, sur la portée.', notes: plain(0, 6) },
    { id: 'cle2', nom: 'Toute la portée', desc: 'Du do central au la aigu.', notes: plain(0, 12) },
    { id: 'alterations', nom: 'Dièses et bémols', desc: 'Lisez la note, puis jouez-la au clavier.', keys: true,
      notes: [{ d: 0, acc: 1 }, { d: 1, acc: 1 }, { d: 1, acc: -1 }, { d: 2, acc: -1 }, { d: 3, acc: 1 }, { d: 4, acc: 1 }, { d: 4, acc: -1 }, { d: 5, acc: -1 }, { d: 5, acc: 1 }, { d: 6, acc: -1 }] },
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
    const t0 = performance.now();
    for (let q = 0; q < total; q++) {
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
    recordStars(`lecture/${level.id}`, n, good === total ? pace : null);
    const msg = kid() ? (n ? 'Bravo, tu sais lire !' : 'On réessaie ?') : `${good} notes justes sur ${total}`;
    fill(body, h('div', { class: 'end' }, stars(n), h('h2', {}, msg),
      !kid() && h('p', { class: 'note' }, `${pace.toFixed(1).replace('.', ',')} secondes par note`),
      h('div', { class: 'row center' }, button(kid() ? 'Encore !' : 'Recommencer', () => start(level), { kind: 'main' }), button('Autres exercices', menu, { kind: 'quiet' }))));
    speak(msg);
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
        staff([note], { colored: level.colored, width: 220 }), input, info, reminder(`lecture/${level.id}`));
      if (q === 0) speak('Quelle est cette note ?');
    });
  }

  const wanted = levels.find((l) => l.id === arg);
  if (wanted) start(wanted); else menu();
  return () => { token++; silence(); };
}
