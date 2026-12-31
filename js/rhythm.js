import { h, fill, header, icon, stars, speak, reminder } from './ui.js';
import { kid, state, starsFor, recordStars } from './store.js';
import { rhythmLoop } from './loop.js';
import { calibrationPanel } from './calibration.js';

// Chaque niveau ajoute une seule difficulté et propose quatre motifs différents.
export const LEVELS = {
  enfant: [
    { id: 'pas', nom: 'Je marche', desc: 'Des frappes régulières', bpm: 72, bars: ['q q q q', 'h q q', 'q q h', 'h h'] },
    { id: 'chut', nom: 'Chut !', desc: 'Attention aux silences', bpm: 72, bars: ['q q r q', 'q r q r', 'r q q q', 'h r q'] },
    { id: 'cours', nom: 'Je cours', desc: 'Lent et rapide', bpm: 72, bars: ['q q ee q', 'ee q ee q', 'ee ee q q', 'h ee q'] },
    { id: 'courschut', nom: 'Je cours, et chut !', desc: 'Rapide, puis silence', bpm: 72, bars: ['ee q r q', 'q r ee q', 'r ee q r', 'ee q R'] },
    { id: 'melange', nom: 'Grand mélange', desc: 'Tout, un peu plus vite', bpm: 80, bars: ['ee ee ee q', 'h ee ee', 'ee r ee r', 'r ee r ee'] },
    { id: 'valse', nom: 'Un, deux, trois', desc: 'Comme une danse qui tourne', bpm: 84, bars: ['q q q', 'h q', 'q ee q', 'd'] },
  ],
  adulte: [
    { id: 'noires', nom: 'Noires et blanches', desc: 'Un temps, deux temps.', bpm: 80, bars: ['q q q q', 'h q q', 'q h q', 'h h'] },
    { id: 'croches', nom: 'Croches', desc: 'Une croche dure un demi-temps.', bpm: 84, bars: ['q ee q q', 'ee ee q q', 'q ee ee q', 'h ee ee'] },
    { id: 'silences', nom: 'Soupirs et demi-pauses', desc: 'Le silence se compte comme une note.', bpm: 84, bars: ['q r q ee', 'ee r q q', 'r q r ee', 'ee q R'] },
    { id: 'contretemps', nom: 'Demi-soupirs et contretemps', desc: 'La frappe tombe entre deux temps.', bpm: 80, bars: ['q er q er', 'er er q q', 'q re q re', 're re re q'] },
    { id: 'syncopes', nom: 'Syncopes', desc: 'La note enjambe le temps.', bpm: 80, bars: ['eqe q q', 'q eqe q', 'eqe eqe', 're eqe q'] },
    { id: 'doubles', nom: 'Doubles croches', desc: 'Quatre frappes par temps.', bpm: 63, bars: ['ssss q ssss q', 'ess q ess q', 'sse q sse q', 'ess sse ee q'] },
    { id: 'tout', nom: 'Tout ensemble', desc: 'Les six niveaux mélangés.', bpm: 69, bars: ['ssss r ess q', 'eqe ssss q', 'sse re q er', 're ess eqe'] },
    { id: 'valse', nom: 'À trois temps', desc: 'La mesure à 3/4 : un temps fort, deux légers.', bpm: 100, bars: ['q q q', 'h q', 'q ee q', 'ee q ee'] },
    { id: 'triolets', nom: 'Triolets', desc: 'Trois frappes égales dans un temps.', bpm: 66, bars: ['q ttt q ttt', 'ttt ttt q q', 'q ttt ee q', 'ttt r ttt q'] },
    { id: 'sixhuit', nom: 'La mesure à 6/8', desc: 'Deux grands temps, chacun divisé en trois.', bpm: 54, bars: ['Q Q', 'eee Q', 'qe qe', 'eee qe'] },
  ],
};
let tempo = null; // tempo choisi par l'adulte, gardé tant que l'application est ouverte

export function rhythmScreen(root, arg) {
  const list = LEVELS[kid() ? 'enfant' : 'adulte'];
  const i = list.findIndex((l) => l.id === arg);
  const body = h('div', { class: 'game rhythm' });
  let stop = () => {};
  root.append(header(kid() ? 'Jeu de rythme' : 'Rythme', i < 0 ? '#jouer' : '#rythme'), body);
  if (i < 0) menu(); else if (state.calibrated) play(); else fill(body, calibrationPanel(() => { fill(body); play(); }));
  return () => stop();

  function menu() {
    fill(body, h('p', { class: 'lead' }, kid() ? 'Le rythme tourne. Écoute, puis tape pareil.' : 'Le motif tourne en boucle. Écoutez, puis entrez quand vous êtes prêt.'),
      h('div', { class: 'levels' }, list.map((l) => h('a', { class: 'level', href: `#rythme/${l.id}`, style: 'text-decoration:none' }, h('strong', {}, l.nom), h('span', {}, l.desc), stars(starsFor(`rythme/${l.id}`))))),
      !kid() && tempoRow(),
      h('p', { class: 'note' }, h('a', { href: '#reglages' }, state.calibrated ? `Retard corrigé : ${Math.round(state.offset * 1000)} ms` : 'Régler le retard du son')));
    if (kid()) speak('Écoute, puis tape pareil.');
  }
  function tempoRow() {
    const text = () => (tempo ? `${tempo} à la noire` : 'celui du niveau');
    const out = h('output', {}, text());
    return h('label', { class: 'tempo' }, 'Tempo ', h('input', { type: 'range', min: 50, max: 130, value: tempo || 80, 'aria-label': 'Tempo', oninput: (e) => { tempo = Number(e.target.value); out.textContent = text(); } }), out);
  }
  function play() {
    const level = list[i], next = list[i + 1];
    const chips = h('nav', { class: `seg lv${list.length > 7 ? ' many' : ''}`, 'aria-label': 'Niveaux' }, list.map((l, k) => {
      const ok = starsFor(`rythme/${l.id}`) > 0;
      return h('a', { href: `#rythme/${l.id}`, class: ok ? 'fini' : '', 'aria-current': k === i ? 'page' : null, 'aria-label': `Niveau ${k + 1}, ${l.nom}${ok ? ', réussi' : ''}` }, String(k + 1), ok && icon('check'));
    }));
    const loop = rhythmLoop({ bpm: (!kid() && tempo) || level.bpm, motifs: level.bars, aids: true, finish(r) {
      recordStars(`rythme/${level.id}`, r.stars, r.stars === 3 ? r.spread : null);
      const msg = kid() ? (r.stars === 3 ? 'Super rythme !' : 'Bravo, niveau réussi !') : `Niveau réussi. ${r.trend}`;
      speak(msg);
      return { msg: [stars(r.stars), h('span', {}, msg)], label: next ? 'Niveau suivant' : kid() ? 'Encore !' : 'Recommencer', act: next && (() => { location.hash = `rythme/${next.id}`; }) };
    } });
    stop = loop.stop;
    fill(body, chips, h('h2', {}, level.nom), loop.el, reminder(`rythme/${level.id}`));
    speak(level.nom);
  }
}
