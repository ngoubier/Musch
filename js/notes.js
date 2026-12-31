import { state } from './store.js';
const FR = ['do', 'do♯', 'ré', 'ré♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'];
const EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
export const noteName = (m) => (state.names === 'en' ? EN : FR)[m % 12];
// Une couleur fixe par note, la même partout dans l'application.
export const noteClass = (m) => `n${m % 12}`;
