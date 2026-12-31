import { h, button, icon, speak } from './ui.js';
import { kid, save } from './store.js';
import { audioReady, playDrum, schedule, now, heardAt } from './audio.js';

const CLICKS = 12;
const BEAT = 0.6;

// Médiane des écarts entre clics et frappes ; null si les frappes sont trop irrégulières.
export function estimateOffset(devs) {
  if (devs.length < 6) return null;
  const s = [...devs].sort((a, b) => a - b);
  const med = s[Math.floor(s.length / 2)];
  const spread = s.map((d) => Math.abs(d - med)).sort((a, b) => a - b)[Math.floor(s.length / 2)];
  return spread > 0.06 ? null : med;
}

export function calibrationPanel(done) {
  const child = kid();
  const text = h('p', { class: 'lead' }, child
    ? 'D’abord, on règle le son. Tape sur le grand bouton en même temps que chaque clic.'
    : 'Chaque téléphone ajoute un petit retard au son. Frappez en même temps que les 12 clics pour le mesurer.');
  const pad = h('button', { type: 'button', class: 'tap', 'aria-label': 'Frapper' }, icon('hand'), h('span', {}, 'Commencer'));
  const status = h('p', { class: 'note', role: 'status' }, child ? '' : 'Gardez la même sortie audio ensuite : un casque Bluetooth change le retard.');
  const box = h('div', { class: 'calib' }, text, pad, status,
    button(child ? 'Passer' : 'Passer cette étape', () => { stop(); done(); }, { kind: 'quiet small' }));
  let running = false;
  let clicks = [];
  let devs = [];
  let cancel = () => {};
  let timer = 0;
  function stop() { cancel(); clearTimeout(timer); running = false; }

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!running) { start(); return; }
    const t = heardAt(e.timeStamp || performance.now());
    pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit');
    const d = clicks.map((c) => t - c).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), 9);
    if (Math.abs(d) < BEAT / 2) devs.push(d);
    pad.lastChild.textContent = String(devs.length);
  });
  pad.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !running) start(); });

  async function start() {
    running = true;
    devs = [];
    await audioReady();
    const t0 = now() + 0.7;
    clicks = Array.from({ length: CLICKS }, (_, i) => t0 + i * BEAT);
    pad.lastChild.textContent = child ? 'Tape !' : 'Frappez avec le clic';
    cancel = schedule(clicks.map((t) => ({ t, play: (w) => playDrum('tock', w, 1) })));
    timer = setTimeout(() => {
      if (!box.isConnected) return;
      running = false;
      // Les deux premières frappes servent à se caler.
      const off = estimateOffset(devs.slice(2));
      if (off === null) {
        status.textContent = child ? 'On recommence : tape avec chaque clic.' : 'Mesure trop irrégulière. Recommencez en suivant bien le clic.';
        pad.lastChild.textContent = 'Recommencer';
        return;
      }
      save({ offset: off, calibrated: true });
      status.textContent = child ? 'C’est réglé !' : `Retard mesuré : ${Math.round(off * 1000)} ms. Il est maintenant corrigé.`;
      pad.replaceWith(button('Continuer', done, { kind: 'main' }));
    }, (0.7 + CLICKS * BEAT + 0.3) * 1000);
  }
  speak('Tape sur le grand bouton en même temps que chaque clic.');
  return box;
}
