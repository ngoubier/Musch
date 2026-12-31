// Progression gardée sur l'appareil uniquement.
const KEY = 'ecole-de-musique:v1';
const defaults = { mode: null, names: 'do', offset: 0, calibrated: false, voice: true, range: null, best: {}, errors: {}, jeu: {} };

export const state = load();

function load() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...defaults }; }
}
export function save(patch = {}) {
  Object.assign(state, patch);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* stockage refusé */ }
}
export function reset() {
  save({ best: {}, errors: {}, offset: 0, calibrated: false, range: null, jeu: {} });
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
