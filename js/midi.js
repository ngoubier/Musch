// Clavier MIDI branché à l'appareil. Une fois l'accès donné, il est retrouvé tout seul aux ouvertures suivantes.
import { h, button } from './ui.js';

const ears = new Set();
let access = null, asking = null;
const told = new Set();
const changed = () => told.forEach((f) => f());
export const midiPossible = () => typeof navigator.requestMIDIAccess === 'function';
const names = () => (access ? [...access.inputs.values()].filter((i) => i.state !== 'disconnected').map((i) => i.name || 'Clavier MIDI') : []);

// f(note, force de 0 à 1, instant) ; force nulle quand la touche est relâchée. Renvoie de quoi arrêter.
export function listenMidi(f) { ears.add(f); return () => ears.delete(f); }
export function midiMessage({ data, timeStamp }) {
  const kind = data[0] & 0xf0;
  if (kind !== 0x90 && kind !== 0x80) return;
  const v = kind === 0x90 ? data[2] / 127 : 0;
  ears.forEach((f) => f(data[1], v, timeStamp || performance.now()));
}
function plug() { for (const i of access.inputs.values()) i.onmidimessage = midiMessage; changed(); }
export async function connectMidi() {
  if (access || !midiPossible()) return !!access;
  asking ||= navigator.requestMIDIAccess().finally(() => { asking = null; });
  access = await asking;
  access.onstatechange = plug;
  plug();
  return true;
}
// Sans rien demander : seulement si l'accès a déjà été accordé.
export async function resumeMidi() {
  try { if (midiPossible() && (await navigator.permissions.query({ name: 'midi' })).state === 'granted') await connectMidi(); } catch { /* inconnu de ce navigateur */ }
}
export function midiPanel() {
  const info = h('p', { class: 'note', role: 'status' });
  const go = button('Brancher un clavier', async () => {
    try { await connectMidi(); } catch { info.textContent = 'L’accès aux claviers est refusé. Autorisez-le dans les réglages du navigateur.'; return; }
    paint();
  }, { kind: 'small' });
  const el = h('div', { class: 'midi' }, go, info);
  const paint = () => {
    if (told.has(paint) && seen && !el.isConnected) { told.delete(paint); return; }
    seen ||= el.isConnected;
    const l = names();
    go.hidden = !!access || !midiPossible();
    info.textContent = !midiPossible() ? 'Ce navigateur ne lit pas les claviers MIDI. Sur Android et ordinateur, Chrome le permet ; sur iPhone et iPad, ce n’est pas possible.'
      : !access ? 'Par câble USB ou Bluetooth. Votre clavier joue alors les morceaux, le jeu libre et l’improvisation, avec la force de vos doigts.'
        : l.length ? `Branché : ${l.join(', ')}.` : 'Aucun clavier trouvé. Branchez-le, il apparaîtra ici.';
  };
  let seen = false;
  told.add(paint); paint();
  return el;
}
