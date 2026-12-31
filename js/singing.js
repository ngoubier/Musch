// Chant : écouter, chanter, voir où va sa voix. Le son du micro est analysé sur l'appareil, jamais enregistré.
import { h, fill, header, button, icon, stars, speak, reminder } from './ui.js';
import { kid, state, save, starsFor, recordStars } from './store.js';
import { noteName, isBlack } from './notes.js';
import { audioReady, now, playTone, openMic } from './audio.js';
import { detect } from './pitch.js';

const COLORS = ['do', 'do', 're', 're', 'mi', 'fa', 'fa', 'sol', 'sol', 'la', 'la', 'si'];
const VOICE_DELAY = 0.07; // le micro et l'analyse arrivent un peu après la voix
const GRACE = 0.22; // temps laissé pour atteindre la note
const pickFrom = (list) => list[Math.floor(Math.random() * list.length)];
const up = (list, by) => list.map((part) => part.map(([m, d, to]) => [m + by, d, to === undefined ? undefined : to + by]));

// parts() : des parties à écouter puis à chanter. Une note = [hauteur, durée, hauteur d'arrivée].
const GAMES = {
  enfant: [
    { id: 'sirene', nom: 'La sirène', desc: 'Fais glisser ta voix', dire: 'Écoute la sirène, puis fais pareil avec ta voix.', parts: () => [[[60, 1.8, 72]], [[72, 1.8, 60]], [[60, 1.4, 67], [67, 1.4, 60]]] },
    { id: 'attrape', nom: 'Attrape la note', desc: 'Tiens la note longtemps', dire: 'Écoute la note, puis chante « la » et garde-la.', parts: () => [[[64, 2.2]], [[67, 2.2]], [[62, 2.2]]] },
    { id: 'perroquet', nom: 'Le perroquet', desc: 'Répète la petite chanson', dire: 'Écoute la chanson, puis chante pareil.', parts: () => [[[60, 0.7], [60, 0.7], [60, 0.7], [62, 0.7], [64, 1.3], [62, 1.3]], [[60, 0.7], [64, 0.7], [62, 0.7], [62, 0.7], [60, 1.6]]] },
  ],
  adulte: [
    { id: 'voix', nom: 'Trouver votre voix', desc: 'Pour adapter les exercices à vos notes.' },
    { id: 'tenue', nom: 'Tenir une note', desc: 'Attaquer juste, puis garder la hauteur.', dire: 'Écoutez la note, puis tenez-la sur « la ».', parts: () => [[[53, 3]], [[57, 3]], [[50, 3]]] },
    { id: 'interv', nom: 'Chanter un intervalle', desc: 'Préparez la seconde note dans votre tête.', dire: 'Écoutez les deux notes, puis chantez-les.',
      parts: () => [7, pickFrom([4, 5]), pickFrom([3, 9])].map((n) => [[50, 1.4], [50 + n, 1.8]]) },
    { id: 'phrase', nom: 'Suivre une phrase', desc: 'Début de « Au clair de la lune ».', dire: 'Écoutez la phrase, puis chantez-la.', parts: () => [[[50, 0.7], [50, 0.7], [50, 0.7], [52, 0.7], [54, 1.3], [52, 1.3]], [[50, 0.7], [54, 0.7], [52, 0.7], [52, 0.7], [50, 1.7]]] },
  ],
};

// Place l'exercice au milieu de la voix mesurée.
function fit(parts) {
  if (kid() || !state.range) return parts;
  const all = parts.flat().flatMap(([m, , to]) => [m, to ?? m]);
  const lo = Math.min(...all), hi = Math.max(...all);
  const middle = (state.range.lo + state.range.hi) / 2 - 1;
  const by = Math.round(Math.max(middle - (hi - lo) / 2, state.range.lo)) - lo;
  // À un ton près, on préfère la position qui évite les dièses.
  const sharps = (k) => all.filter((m) => isBlack(m + k)).length;
  return up(parts, [by, by + 1, by - 1, by + 2, by - 2].reduce((a, k) => (sharps(k) < sharps(a) ? k : a)));
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

export function singingScreen(root, arg) {
  let mic = null;
  let stop = () => {};
  let token = 0; // change à chaque écran : ce qui était en attente s'arrête
  const body = h('div', { class: 'game singing' });
  root.append(header('Chant'), body);

  const release = () => { mic?.close(); mic = null; };
  const enter = (...parts) => { stop(); stop = () => {}; token++; body.classList.remove('mine'); fill(body, ...parts); window.scrollTo(0, 0); };
  const hidden = () => { if (document.hidden && mic) { release(); menu(); } };
  document.addEventListener('visibilitychange', hidden);

  function menu() {
    release();
    enter(h('p', { class: 'lead' }, kid() ? 'On chante ! Choisis un jeu.' : 'Écoutez, chantez, puis voyez où votre voix s’écarte.'),
      h('div', { class: 'levels' }, GAMES[kid() ? 'enfant' : 'adulte'].map((x) => h('button', { type: 'button', class: 'level', onclick: () => open(x) },
        h('strong', {}, x.nom),
        h('span', {}, x.id === 'voix' && state.range ? `Votre voix va de ${label(state.range.lo)} à ${label(state.range.hi)}. Touchez pour la mesurer à nouveau.` : x.desc),
        x.id !== 'voix' ? stars(starsFor(`chant/${x.id}`)) : !state.range && h('em', {}, 'À faire')))),
      h('p', { class: 'note' }, kid() ? 'Demande à un grand d’autoriser le micro.' : 'Votre voix est analysée sur cet appareil. Elle n’est ni enregistrée, ni envoyée.'));
  }

  async function open(x) {
    if (!mic) {
      enter(h('div', { class: 'end' }, icon('mic', 'huge'), h('p', { class: 'lead', role: 'status' }, kid() ? 'Autorise le micro pour chanter.' : 'Autorisez le micro pour commencer.')), reminder(`chant/${x.id}`));
      const my = token;
      try {
        const m = await openMic();
        if (my !== token) { m.close(); return; }
        mic = m;
      } catch (e) {
        if (my === token) refused(x, e);
        return;
      }
    }
    if (x.id === 'voix') range(); else play(x);
  }

  function refused(x, e) {
    const why = e.name === 'NotAllowedError' || e.name === 'SecurityError'
      ? 'Le micro est bloqué. Touchez l’icône à gauche de l’adresse du site, ou ouvrez les réglages de l’application, puis autorisez le micro.'
      : e.name === 'NotFoundError' ? 'Aucun micro n’a été trouvé sur cet appareil.'
        : 'Le micro ne répond pas. Fermez les autres applications qui l’utilisent, puis réessayez.';
    enter(h('div', { class: 'end' }, icon('mic', 'huge'), h('h2', {}, 'Pas de micro'), h('p', { class: 'lead', role: 'status' }, why),
      h('div', { class: 'row center' }, button('Réessayer', () => open(x), { kind: 'main' }), button('Retour', menu, { kind: 'quiet' }))), reminder(`chant/${x.id}`));
  }

  // Lit la voix environ 35 fois par seconde. Une médiane de trois lectures efface les sauts isolés.
  function listener() {
    const buf = new Float32Array(mic.analyser.fftSize);
    let last = [];
    let at = 0;
    return () => {
      const t = performance.now();
      if (t - at < 26) return undefined;
      at = t;
      mic.analyser.getFloatTimeDomainData(buf);
      const m = detect(buf, mic.rate);
      if (m === null) { last = []; return null; }
      last = [...last.slice(-2), m];
      return median(last);
    };
  }

  /* ---------- Étendue de la voix ---------- */
  function range() {
    const found = { lo: null, hi: null };
    const title = h('h2');
    const text = h('p', { class: 'lead' });
    const info = h('div', { class: 'live', role: 'status' });
    const keys = [];
    for (let m = 36; m <= 84; m++) if (!isBlack(m)) keys.push([m, h('i')]);
    const next = button('Suivant', () => { if (step === 'lo') begin('hi'); else done(); }, { kind: 'main go' });
    let step = 'lo';
    let raf = 0;
    let held = [];
    const read = listener();
    const paint = () => { const a = found.lo ?? found.hi, b = found.hi ?? found.lo; keys.forEach(([m, el]) => el.classList.toggle('in', a !== null && m >= a && m <= b)); };
    const begin = (s) => {
      step = s; held = [];
      title.textContent = s === 'lo' ? 'Votre note la plus grave' : 'Votre note la plus aiguë';
      text.textContent = s === 'lo' ? 'Chantez « la », puis descendez doucement, sans forcer. Tenez chaque note un instant.' : 'Chantez « la », puis montez doucement, sans crier. Tenez chaque note un instant.';
      info.textContent = 'À vous';
      next.disabled = true;
    };
    const done = () => {
      if (found.hi - found.lo < 7) {
        found.lo = found.hi = null;
        begin('lo'); paint();
        info.textContent = 'L’écart est trop petit. On recommence, en allant un peu plus loin.';
        return;
      }
      save({ range: { lo: found.lo, hi: found.hi } });
      release();
      enter(h('div', { class: 'end' }, h('h2', {}, `Votre voix va de ${label(found.lo)} à ${label(found.hi)}`),
        h('p', { class: 'lead' }, `${found.hi - found.lo} demi-tons${found.hi - found.lo >= 12 ? ', plus d’une octave' : ''}. Les exercices resteront dans cette zone.`),
        button('Tenir une note', () => open(GAMES.adulte[1]), { kind: 'main' }), button('Tous les exercices', menu, { kind: 'quiet' })));
    };
    const loop = () => {
      const m = read();
      if (m === null) held = [];
      else if (m !== undefined) {
        held.push(m);
        if (held.length > 9) held.shift();
        // Une note compte si elle est tenue environ un quart de seconde.
        if (held.length === 9 && Math.max(...held) - Math.min(...held) < 0.9) {
          const n = Math.round(median(held));
          if (step === 'lo') { found.lo = found.lo === null ? n : Math.min(found.lo, n); found.hi = Math.max(found.hi ?? n, n); } else found.hi = Math.max(found.hi ?? n, n);
          info.textContent = `${label(n)}. ${step === 'lo' ? 'Plus grave' : 'Plus aiguë'} : ${label(found[step])}`;
          next.disabled = false;
          paint();
        }
      }
      raf = requestAnimationFrame(loop);
    };
    enter(title, text, h('div', { class: 'voicekeys', 'aria-hidden': 'true' }, keys.map(([, el]) => el)), info, next);
    stop = () => cancelAnimationFrame(raf);
    begin('lo');
    loop();
  }

  /* ---------- Exercices ---------- */
  async function play(x) {
    const parts = fit(x.parts());
    const tol = kid() ? 0.5 : 0.3;
    const cue = h('div', { class: 'cue', role: 'status' }, kid() ? 'Écoute' : 'Écoutez');
    const canvas = h('canvas', { role: 'img', 'aria-label': 'Hauteur de la voix par rapport aux notes' });
    const live = h('div', { class: 'live', role: 'status' }, x.dire);
    const dots = h('div', { class: 'dots' }, parts.map(() => h('i')));
    enter(dots, cue, canvas, live, h('div', { class: 'row center' }, button('Arrêter', menu, { kind: 'quiet small' }), reminder(`chant/${x.id}`)));
    const my = token;
    await Promise.all([audioReady(), speak(x.dire)]);
    if (my !== token) return;

    const cx = canvas.getContext('2d');
    const W = canvas.clientWidth, H = canvas.clientHeight, ratio = Math.min(3, devicePixelRatio || 1);
    canvas.width = W * ratio; canvas.height = H * ratio; cx.scale(ratio, ratio);
    const css = getComputedStyle(document.body);
    const ink = css.getPropertyValue('--ink'), line = css.getPropertyValue('--line'), okc = css.getPropertyValue('--ok');
    const color = (m) => css.getPropertyValue(`--${COLORS[m % 12]}`);
    const every = parts.flat().flatMap(([m, , to]) => [m, to ?? m]);
    const lo = Math.min(...every) - 4, hi = Math.max(...every) + 4;
    const Y = (m) => H - 14 - ((Math.max(lo, Math.min(hi, m)) - lo) / (hi - lo)) * (H - 34);
    const nowX = W * 0.3, PX = 82;

    const read = listener();
    const all = [];
    const tones = [];
    let raf = 0, shift = 0, recent = [];
    stop = () => { cancelAnimationFrame(raf); tones.forEach((f) => f()); };

    let k = 0;
    const startPart = () => {
      [...dots.children].forEach((d, i) => { d.className = i < k ? 'past' : i === k ? 'cur' : ''; });
      let t = 0;
      const notes = parts[k].map(([m, d, to]) => { const n = { m, to: to ?? m, a: t, b: t + d, frames: 0, hit: 0, off: [] }; t += d; return n; });
      all.push(...notes);
      const end = t;
      const trace = [];
      let phase = 'demo', t0 = now() + 0.6, word = '', wordAt = -9, heard = 0;
      cue.textContent = kid() ? 'Écoute' : 'Écoutez';
      body.classList.remove('mine');
      for (const n of notes) tones.push(playTone(n.m, { when: t0 + n.a, duration: n.b - n.a - 0.04, to: n.to }));

      const say = (w, s) => { if (w !== word && s - wordAt > 0.5) { word = w; wordAt = s; live.textContent = w; } };
      const frame = () => {
        const s = now() - t0;
        const n = notes.find((q) => s >= q.a && s < q.b);
        const mine = phase === 'voix';
        if (!mine && s > end + 0.25) {
          phase = 'voix'; t0 = now() + 1; heard = 0;
          cue.textContent = kid() ? 'À toi !' : 'À vous';
          body.classList.add('mine');
          live.textContent = kid() ? 'Prends ton souffle…' : 'Inspirez…';
        } else if (mine) {
          canvas.dataset.note = n ? String(at(n, s)) : ''; // hauteur attendue, lue par les tests
          const raw = read();
          if (raw !== undefined) hear(raw, s - VOICE_DELAY);
          if (s > end + 0.35) {
            canvas.dataset.note = '';
            k++;
            if (k < parts.length) startPart(); else result(x, all);
            return;
          }
        }
        draw(notes, trace, n, s, mine);
        raf = requestAnimationFrame(frame);
      };
      const hear = (raw, s) => {
        const n = notes.find((q) => s >= q.a && s < q.b);
        if (!n) { if (raw === null) trace.push(null); return; }
        const want = at(n, s);
        const judged = s - n.a > GRACE;
        if (raw === null) {
          trace.push(null);
          // Une consonne ou une courte coupure ne compte pas comme une erreur.
          if (judged && s - heard > 0.18) { n.frames++; if (s - Math.max(heard, 0) > 0.9) say(kid() ? 'Je n’entends pas ta voix' : 'Je n’entends pas votre voix', s); }
          return;
        }
        heard = s;
        // Chanter la même note une octave plus haut ou plus bas est juste.
        recent = [...recent.slice(-11), raw - want];
        const gap = median(recent);
        if (Math.abs(gap - shift) > 7.5) shift = 12 * Math.round(gap / 12);
        const v = raw - shift, d = v - want, ok = Math.abs(d) <= (n.to === n.m ? tol : tol * 3); // une glissade se suit de moins près
        trace.push({ s, v, ok });
        if (!judged) return;
        n.frames++; n.off.push(d);
        if (ok) n.hit++;
        say(ok ? (kid() ? 'Oui, comme ça !' : 'Juste') : d < 0 ? 'Un peu plus haut' : 'Un peu plus bas', s);
      };
      raf = requestAnimationFrame(frame);
    };
    const at = (n, s) => n.m + (n.to - n.m) * Math.min(1, Math.max(0, (s - n.a) / (n.b - n.a)));

    function draw(notes, trace, cur, s, mine) {
      cx.clearRect(0, 0, W, H);
      cx.strokeStyle = line; cx.globalAlpha = 0.5; cx.lineWidth = 1;
      for (let m = lo; m <= hi; m++) if (!isBlack(m)) { cx.beginPath(); cx.moveTo(0, Y(m)); cx.lineTo(W, Y(m)); cx.stroke(); }
      cx.globalAlpha = 1;
      const thick = Math.max(kid() ? 24 : 14, Y(lo) - Y(lo + 2 * tol));
      cx.lineCap = 'round'; cx.font = `700 ${kid() ? 15 : 13}px Bricolage, sans-serif`; cx.textBaseline = 'middle';
      for (const n of notes) {
        const xa = nowX + (n.a - s) * PX + thick / 2, xb = nowX + (n.b - s) * PX - thick / 2 - 3;
        if (xb < -40 || xa > W + 40) continue;
        cx.strokeStyle = color(n.m); cx.lineWidth = thick; cx.globalAlpha = n === cur ? 1 : 0.6;
        cx.beginPath(); cx.moveTo(xa, Y(n.m)); cx.lineTo(Math.max(xa, xb), Y(n.to)); cx.stroke();
        cx.globalAlpha = 1; cx.fillStyle = ink;
        cx.fillText(noteName(n.m), xa - 6, Y(n.m) - thick / 2 - 11);
      }
      cx.strokeStyle = ink; cx.globalAlpha = 0.35; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(nowX, 6); cx.lineTo(nowX, H - 6); cx.stroke(); cx.globalAlpha = 1;
      cx.lineWidth = 4; cx.lineJoin = 'round'; cx.beginPath();
      let pen = false;
      for (const p of trace) {
        if (!p) { pen = false; continue; }
        const X = nowX + (p.s - s) * PX;
        if (pen) cx.lineTo(X, Y(p.v)); else cx.moveTo(X, Y(p.v));
        pen = true;
      }
      cx.stroke();
      const p = trace.at(-1);
      if (mine && p) (kid() ? bird : dot)(nowX, Y(p.v), p.ok, s);
    }
    function dot(X, y, ok) { cx.fillStyle = ok ? okc : '#ff9f57'; cx.strokeStyle = ink; cx.lineWidth = 3; cx.beginPath(); cx.arc(X, y, 9, 0, 7); cx.fill(); cx.stroke(); }
    function bird(X, y, ok, s) {
      const oval = (c, a, b, rx, ry, r = 0) => { cx.fillStyle = c; cx.beginPath(); cx.ellipse(a, b, rx, ry, r, 0, 7); cx.fill(); };
      const tri = (c, ...p) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(p[2], p[3]); cx.lineTo(p[4], p[5]); cx.fill(); };
      cx.save(); cx.translate(X, y);
      tri('#17324a', -16, 0, -32, -7, -30, 7);
      oval('#17324a', 0, 0, 19, 15);
      oval(ok ? '#7fbf3f' : '#b9cbd6', -4, 1, 11, 6 + 4 * Math.sin(s * 14), -0.4);
      tri('#f0862b', 17, -6, 32, ok ? -6 : -1, 17, 0); tri('#f0862b', 17, 0, 29, 5, 15, 6);
      oval('#fff', 8, -5, 4.5, 4.5); oval('#17324a', 9.5, -5, 2.2, 2.2);
      cx.restore();
    }
    startPart();
  }

  function result(x, notes) {
    release();
    const frames = notes.reduce((a, n) => a + n.frames, 0);
    const voiced = notes.reduce((a, n) => a + n.off.length, 0);
    const again = h('div', { class: 'row center' }, button(kid() ? 'Encore !' : 'Recommencer', () => open(x), { kind: 'main' }), button(kid() ? 'Autres jeux' : 'Autres exercices', menu, { kind: 'quiet' }));
    if (voiced < frames * 0.2 || !voiced) {
      const msg = kid() ? 'Je n’ai pas entendu ta voix' : 'Je n’ai pas entendu votre voix';
      enter(h('div', { class: 'end' }, icon('mic', 'huge'), h('h2', {}, msg), h('p', { class: 'lead' }, kid() ? 'Rapproche-toi du téléphone et chante « la » bien fort.' : 'Rapprochez l’appareil et chantez un « la » franc. Évitez le casque Bluetooth, dont le micro coupe la voix.'), again));
      speak(msg);
      return;
    }
    const pc = Math.round((100 * notes.reduce((a, n) => a + n.hit, 0)) / frames);
    const n = pc >= 70 ? 3 : pc >= 45 ? 2 : pc >= 20 ? 1 : 0;
    const off = notes.filter((q) => q.to === q.m).flatMap((q) => q.off.map(Math.abs));
    recordStars(`chant/${x.id}`, n, n === 3 && off.length ? Math.round((100 * off.reduce((a, d) => a + d, 0)) / off.length) : null);
    // Bilan par note, les répétitions réunies.
    const byNote = new Map();
    for (const q of notes) {
      const g = byNote.get(q.m) || { frames: 0, hit: 0, off: [] };
      g.frames += q.frames; g.hit += q.hit; g.off.push(...q.off);
      byNote.set(q.m, g);
    }
    const verdict = (off) => { if (!off.length) return 'pas entendue'; const c = Math.round(100 * median(off)); return Math.abs(c) < 15 ? 'bien centrée' : `${Math.abs(c)} cents trop ${c < 0 ? 'bas' : 'haut'}`; };
    const msg = kid() ? (n === 3 ? 'Quelle belle voix !' : n ? 'Bien chanté !' : 'On écoute encore, et on réessaie ?') : `Juste ${pc} % du temps`;
    enter(h('div', { class: 'end wide' }, stars(n), h('h2', {}, msg),
      !kid() && h('div', { class: 'notesheard' }, [...byNote].map(([m, g]) => h('div', { class: `n${m % 12}` }, h('strong', {}, noteName(m)), h('span', { class: 'meter' }, h('b', { style: `width:${Math.max(3, Math.round((100 * g.hit) / Math.max(1, g.frames)))}%` })), h('i', {}, verdict(g.off))))),
      !kid() && h('p', { class: 'note' }, 'Un demi-ton vaut 100 cents.'), again));
    speak(msg);
  }

  const wanted = GAMES[kid() ? 'enfant' : 'adulte'].find((x) => x.id === arg);
  if (wanted) {
    // Arrivée depuis une leçon : le micro ne s'ouvre qu'après un geste.
    enter(h('div', { class: 'end' }, icon('mic', 'huge'), h('h2', {}, wanted.nom), h('p', { class: 'lead' }, wanted.dire || wanted.desc), button(kid() ? 'Chanter !' : 'Chanter', () => open(wanted), { kind: 'main' }), button(kid() ? 'Autres jeux' : 'Autres exercices', menu, { kind: 'quiet' })), reminder(`chant/${wanted.id}`));
  } else { menu(); if (kid()) speak('On chante ! Choisis un jeu.'); }
  return () => { stop(); token++; release(); document.removeEventListener('visibilitychange', hidden); };
}
// « ré3 » : le chiffre d'octave évite de confondre deux ré.
const label = (m) => `${noteName(m)}${Math.floor(m / 12) - (state.names === 'en' ? 1 : 2)}`;
