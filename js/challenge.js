// Défi : répondre vite et enchaîner. Une erreur remet la série à zéro, jamais les points.
import { h, fill, header, button, speak } from './ui.js';
import { kid, result } from './store.js';
import { audioReady, loadPiano, now, playNote, playSynth } from './audio.js';

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const two = (r, d) => { const t = now() + 0.05; playNote(r, { when: t, duration: 0.32 }); playNote(r + d, { when: t + 0.36, duration: 0.5 }); };
const chord = (r, third) => { const t = now() + 0.05; [0, third, 7].forEach((s) => playNote(r + s, { when: t, duration: 0.8, velocity: 0.6 })); };
const contour = (labels, title, lo, hi) => ({ title, choices: [['a', labels[0], 'n7'], ['b', labels[1], 'n0']], play: (ans) => { const d = rnd(lo, hi); two(rnd(62, 69), ans === 'a' ? d : -d); } });
const KID = contour(['Ça monte', 'Ça descend'], 'Ça monte ou ça descend ?', 5, 9);
// Le défi adulte change chaque jour.
const ADULT = [
  contour(['Montant', 'Descendant'], 'Montant ou descendant ?', 1, 4),
  { title: 'Majeur ou mineur ?', choices: [['a', 'Majeur', 'n4'], ['b', 'Mineur', 'n9']], play: (ans) => chord(rnd(55, 64), ans === 'a' ? 4 : 3) },
  { title: 'Tierce ou quinte ?', choices: [['a', 'Tierce majeure', 'n7'], ['b', 'Quinte juste', 'n11']], play: (ans) => two(rnd(57, 65), ans === 'a' ? 4 : 7) },
];
const SECONDS = 45;
const QUESTIONS = 10;

export function challengeScreen(root) {
  const child = kid();
  const d = new Date();
  const quiz = child ? KID : ADULT[Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % ADULT.length];
  const body = h('div', { class: 'game defi' });
  root.append(header(child ? 'Défi des notes' : 'Défi du jour', '#'), body);
  loadPiano();
  let alive = true;
  let timers = [];
  const later = (f, ms) => { timers.push(setTimeout(() => { if (alive) f(); }, ms)); };
  const clear = () => { timers.forEach(clearTimeout); timers = []; };

  function intro() {
    fill(body, h('div', { class: 'end' }, h('h2', {}, quiz.title),
      h('p', { class: 'lead' }, child ? 'Dix questions. Enchaîne les bonnes réponses !' : `${SECONDS} secondes. Chaque bonne réponse d’affilée vaut plus de points, jusqu’à cinq fois.`),
      button(child ? 'C’est parti !' : 'Commencer', start, { kind: 'main' })));
    speak(`${quiz.title} Dix questions.`);
  }

  async function start() {
    clear();
    await Promise.all([audioReady(), loadPiano()]);
    if (!alive) return;
    let combo = 0, top = 0, score = 0, asked = 0, good = 0, ans = '', locked = true;
    const end = performance.now() + SECONDS * 1000;
    const bar = h('b', { style: `width:${child ? 0 : 100}%` });
    const word = h('div', { class: 'combo', role: 'status' });
    const tally = h('p', { class: 'note' }, child ? '' : '0 point');
    const btns = quiz.choices.map(([id, label, c]) => h('button', { type: 'button', class: `choice ${c}`, 'data-id': id, onclick: () => choose(id) }, label));
    fill(body, h('div', { class: 'meter' }, bar), word, h('h2', {}, quiz.title), h('div', { class: 'choices k2' }, btns), tally);
    const ask = () => { ans = Math.random() < 0.5 ? 'a' : 'b'; body.dataset.ans = ans; locked = false; quiz.play(ans); };
    const choose = (id) => {
      if (locked) return;
      locked = true; asked++;
      const ok = id === ans;
      if (ok) {
        good++; combo++; top = Math.max(top, combo); score += 10 * Math.min(5, combo);
        playSynth(72 + Math.min(12, combo * 2), { duration: 0.12, type: 'triangle', volume: 0.18 });
        word.textContent = combo > 1 ? `× ${Math.min(5, combo)}` : child ? 'Oui !' : 'Juste';
      } else { combo = 0; word.textContent = child ? 'Presque !' : 'On repart'; }
      word.classList.remove('up'); void word.offsetWidth; if (ok) word.classList.add('up');
      tally.textContent = child ? `${good} bonne${good > 1 ? 's' : ''} réponse${good > 1 ? 's' : ''}` : `${score} points, meilleure série ${top}`;
      if (child) bar.style.width = `${(asked / QUESTIONS) * 100}%`;
      if (child && asked >= QUESTIONS) later(finish, 800); else later(ask, ok ? 520 : 950);
    };
    const finish = () => {
      clear();
      locked = true;
      if (!asked) { intro(); return; }
      result({ id: 'defi', n: 0, pts: child ? Math.max(1, good) : Math.max(5, Math.round(score / 10)), mesure: child ? null : score });
      const msg = child ? `${good} sur ${QUESTIONS} !` : `${score} points`;
      fill(body, h('div', { class: 'end' }, h('h2', {}, msg), h('p', { class: 'lead' }, child ? 'Des étoiles pour ton orchestre !' : `${good} bonnes réponses sur ${asked}, meilleure série ${top}.`),
        h('div', { class: 'row center' }, button(child ? 'Encore !' : 'Recommencer', start, { kind: 'main' }), h('a', { class: 'btn quiet', href: '#', style: 'text-decoration:none' }, 'Accueil'))));
      speak(`${msg} Des étoiles pour ton orchestre !`);
    };
    if (!child) {
      const tick = () => { const left = end - performance.now(); bar.style.width = `${Math.max(0, left / SECONDS / 10)}%`; if (left <= 0) finish(); else later(tick, 200); };
      tick();
    }
    later(ask, 400);
  }
  intro();
  return () => { alive = false; clear(); };
}
