import { state } from './store.js';
const FR = ['do', 'do♯', 'ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'];
const EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const noteName = (m) => (state.names === 'en' ? EN : FR)[m % 12];
// Une couleur fixe par note, la même partout dans l'application.
export const noteClass = (m) => `n${m % 12}`;
// Même code d'après le nom écrit : si♭ garde la couleur de si, Do 7 celle de do.
const ROOT = { do: 0, c: 0, ré: 2, d: 2, mi: 4, e: 4, fa: 5, f: 5, sol: 7, g: 7, la: 9, a: 9, si: 11, b: 11 };
const PLAIN = /^(do|ré|mi|fa|sol|la|si|[A-G])[♯♭]?( m| mineur)?$/i;
// Une réponse n'a la couleur d'une note que si elle en est une.
export const answerClass = (label, c = '') => (typeof label === 'string' && PLAIN.test(label) ? `${nameClass(label)} note` : c);
export const nameClass = (name) => `n${ROOT[name.toLowerCase().match(/^(do|ré|mi|fa|sol|la|si|[a-g])/)[1]]}`;
