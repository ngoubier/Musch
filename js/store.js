// Profils et progression, gardés sur l'appareil uniquement.
const KEY = 'ecole-de-musique:v1';
const FIELDS = ['nom', 'pic', 'mode', 'names', 'voice', 'range', 'best', 'errors', 'jeu', 'sons', 'orchestre', 'arrangement', 'accords', 'enrichis', 'melodies'];
const blank = () => ({ nom: '', pic: 0, mode: 'enfant', names: 'do', voice: true, range: null, best: {}, errors: {}, jeu: {}, sons: [], orchestre: null, arrangement: null, accords: null, enrichis: null, melodies: [] });

const data = load();
// state = réglages de l'appareil + profil en cours. id vaut null tant que personne n'a été choisi.
export const state = { id: null, ...blank(), mode: null, offset: data.offset, calibrated: data.calibrated };

function load() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* stockage illisible ou refusé */ }
  const profils = Array.isArray(raw.profils) ? raw.profils.filter((p) => p && p.id).map((p) => ({ ...blank(), ...p })) : fromOld(raw);
  return { profils, offset: raw.offset || 0, calibrated: !!raw.calibrated };
}
// Avant la version 0.7.0, une seule progression par mode et pas de prénom.
function fromOld(raw) {
  if (!raw.mode) return [];
  const own = (o, m) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => k.startsWith(`${m}/`)));
  return ['enfant', 'adulte'].filter((m) => m === raw.mode || Object.keys(own(raw.best, m)).length || raw.jeu?.[m]?.pts).map((m) => ({
    ...blank(), id: m, nom: m === 'enfant' ? 'Enfant' : 'Adulte', mode: m, names: raw.names || 'do', voice: raw.voice !== false,
    range: m === 'adulte' ? raw.range || null : null, best: own(raw.best, m), errors: own(raw.errors, m), jeu: raw.jeu?.[m] ? { [m]: raw.jeu[m] } : {},
  }));
}
export function save(patch = {}) {
  Object.assign(state, patch);
  const p = data.profils.find((x) => x.id === state.id);
  if (p) for (const f of FIELDS) p[f] = state[f];
  data.offset = state.offset;
  data.calibrated = state.calibrated;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* stockage refusé */ }
}
export function reset() {
  save({ best: {}, errors: {}, range: null, jeu: {}, orchestre: null, arrangement: null, accords: null, enrichis: null });
}

/* ---------- Profils ---------- */
export const profiles = () => data.profils;
export function pick(id) {
  const p = data.profils.find((x) => x.id === id);
  Object.assign(state, blank(), { mode: null }, p || {}, { id: p ? p.id : null });
  // Le choix dure le temps de l'ouverture : au prochain lancement, on redemande qui joue.
  try { if (p) sessionStorage.setItem('joueur', p.id); else sessionStorage.removeItem('joueur'); } catch { /* refusé */ }
  return !!p;
}
export function lastPick() { try { return sessionStorage.getItem('joueur'); } catch { return null; } }
export function addProfile(values) {
  const p = { ...blank(), ...values, id: `p${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}` };
  data.profils.push(p);
  pick(p.id);
  save();
}
export function editProfile(id, values) {
  const p = data.profils.find((x) => x.id === id);
  if (!p) return;
  Object.assign(p, values);
  if (state.id === id) Object.assign(state, values);
  save();
}
export function removeProfile(id) {
  data.profils = data.profils.filter((x) => x.id !== id);
  if (state.id === id) pick(null);
  save();
}
export const kid = () => state.mode === 'enfant';

export const starsFor = (id) => state.best[`${state.mode}/${id}`] || 0;
// Le jeu écoute chaque résultat pour donner points, missions et badges.
let listener = () => {};
export const onResult = (f) => { listener = f; };
export const result = (r) => listener(r);
export function recordStars(id, n, mesure = null) {
  const k = `${state.mode}/${id}`;
  if (n > (state.best[k] || 0)) { state.best[k] = n; save(); }
  result({ id, n, mesure });
}
// Les réponses ratées reviennent plus souvent, puis s'effacent avec les réussites.
export function recordAnswer(level, choice, ok) {
  const k = `${state.mode}/${level}/${choice}`;
  state.errors[k] = Math.min(4, Math.max(0, (state.errors[k] || 0) + (ok ? -1 : 1)));
  save();
}
export const errorWeight = (level, choice) => 1 + 1.5 * (state.errors[`${state.mode}/${level}/${choice}`] || 0);
