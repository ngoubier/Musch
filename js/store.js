// Profils et progression, gardés sur l'appareil uniquement.
const KEY = 'ecole-de-musique:v1';
const FIELDS = ['nom', 'pic', 'mode', 'names', 'voice', 'range', 'best', 'errors', 'jeu', 'sons', 'orchestre', 'arrangement', 'accords', 'enrichis', 'melodies', 'revoir', 'niveau', 'pause'];
const blank = () => ({ nom: '', pic: 0, mode: 'enfant', names: 'do', voice: true, range: null, best: {}, errors: {}, jeu: {}, sons: [], orchestre: null, arrangement: null, accords: null, enrichis: null, melodies: [], revoir: {}, niveau: null, pause: 0 });

const data = load();
// state = réglages de l'appareil + profil en cours. id vaut null tant que personne n'a été choisi.
export const state = { id: null, ...blank(), mode: null, offset: data.offset, calibrated: data.calibrated };

function load() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* stockage illisible ou refusé */ }
  const profils = Array.isArray(raw.profils) ? raw.profils.filter((p) => p && p.id).map((p) => ({ ...blank(), ...p })) : fromOld(raw);
  return { profils, offset: raw.offset || 0, calibrated: !!raw.calibrated, effaces: Array.isArray(raw.effaces) ? raw.effaces : [] };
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
// Prévient quand l'appareil refuse d'enregistrer, puis quand tout rentre dans l'ordre.
let kept = true, onKeep = () => {};
const keep = (ok) => { if (ok !== kept) { kept = ok; onKeep(ok); } };
export function watchStorage(f) {
  onKeep = f;
  try { localStorage.setItem(`${KEY}:essai`, '1'); localStorage.removeItem(`${KEY}:essai`); } catch { keep(false); }
}
// Demande au navigateur de ne pas effacer la progression quand la place manque.
let asked = false;
function protect() {
  if (asked) return;
  asked = true;
  navigator.storage?.persist?.().catch(() => { /* refusé */ });
}
export function save(patch = {}) {
  Object.assign(state, patch);
  const p = data.profils.find((x) => x.id === state.id);
  if (p) for (const f of FIELDS) p[f] = state[f];
  data.offset = state.offset;
  data.calibrated = state.calibrated;
  try { localStorage.setItem(KEY, JSON.stringify(data)); keep(true); } catch { keep(false); }
}
// Renvoie de quoi annuler.
export function reset() {
  const id = state.id, before = structuredClone(data.profils.find((x) => x.id === id));
  save({ best: {}, errors: {}, range: null, jeu: {}, orchestre: null, arrangement: null, accords: null, enrichis: null, revoir: {}, niveau: null });
  return () => editProfile(id, before);
}

/* ---------- Sauvegarde ---------- */
const plain = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const numbers = (o, max = Infinity) => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([, v]) => Number.isFinite(v) && v >= 0 && v <= max));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const exportProfiles = () => ({ app: 'ecole-de-musique', format: 1, date: new Date().toISOString(), profils: data.profils });
// On ne garde que ce qui a la forme attendue : le fichier a pu être modifié.
function cleanProfile(p) {
  if (!plain(p) || !/^[\w-]{1,40}$/.test(p.id) || typeof p.nom !== 'string' || !['enfant', 'adulte'].includes(p.mode)) return null;
  const b = blank(), q = { ...b, id: p.id, nom: p.nom.slice(0, 14) || 'Profil', mode: p.mode, pic: Number.isInteger(p.pic) && p.pic >= 0 && p.pic < 10 ? p.pic : 0, names: p.names === 'en' ? 'en' : 'do', voice: p.voice !== false };
  if (plain(p.range) && Number.isFinite(p.range.lo) && Number.isFinite(p.range.hi)) q.range = { lo: p.range.lo, hi: p.range.hi };
  q.best = numbers(p.best, 3);
  q.errors = numbers(p.errors, 4);
  for (const m of ['enfant', 'adulte']) {
    const g = p.jeu?.[m];
    if (plain(g)) q.jeu[m] = { pts: Number.isFinite(g.pts) ? Math.max(0, g.pts) : 0, jours: Object.fromEntries(Object.entries(plain(g.jours) ? g.jours : {}).filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && plain(v))), joue: numbers(g.joue), records: numbers(g.records), vus: (Array.isArray(g.vus) ? g.vus : []).filter((x) => typeof x === 'string'), bonus: typeof g.bonus === 'string' ? g.bonus : '', temps: numbers(g.temps) };
  }
  for (const m of ['enfant', 'adulte']) q.revoir[m] = Object.fromEntries(Object.entries(plain(p.revoir?.[m]) ? p.revoir[m] : {}).filter(([, v]) => plain(v) && Number.isInteger(v.n) && (v.d === null || /^\d{4}-\d\d-\d\d$/.test(v.d))));
  if (Array.isArray(p.niveau)) q.niveau = p.niveau.filter((x) => typeof x === 'string');
  if ([15, 20, 30].includes(p.pause)) q.pause = p.pause;
  q.sons = (Array.isArray(p.sons) ? p.sons : []).filter((s) => plain(s) && Object.entries(s).every(([k, v]) => (k === 'nom' ? typeof v === 'string' : Number.isFinite(v)))).slice(0, 5);
  q.melodies = (Array.isArray(p.melodies) ? p.melodies : []).filter(plain);
  for (const f of ['orchestre', 'arrangement', 'accords', 'enrichis']) if (plain(p[f])) q[f] = p[f];
  return q;
}
// Même profil des deux côtés : on garde le meilleur de chacun, rien ne se perd.
function mergeProfile(a, b) {
  for (const [k, v] of Object.entries(b.best)) a.best[k] = Math.max(a.best[k] || 0, v);
  a.errors = { ...b.errors, ...a.errors };
  for (const [m, g] of Object.entries(b.jeu)) {
    const mine = a.jeu[m];
    if (!mine) { a.jeu[m] = g; continue; }
    const top = g.pts > mine.pts ? g : mine;
    a.jeu[m] = { ...top, jours: { ...g.jours, ...mine.jours }, vus: [...new Set([...(mine.vus || []), ...g.vus])], records: { ...mine.records, ...top.records } };
  }
  a.sons = [...a.sons, ...b.sons.filter((s) => !a.sons.some((x) => same(x, s)))].slice(0, 5);
  a.melodies = [...a.melodies, ...b.melodies.filter((s) => !a.melodies.some((x) => x?.id === s.id))];
  for (const m of ['enfant', 'adulte']) a.revoir[m] = { ...b.revoir[m], ...a.revoir?.[m] };
  for (const f of ['niveau', 'range', 'orchestre', 'arrangement', 'accords', 'enrichis']) a[f] ??= b[f];
}
export function importProfiles(file) {
  const list = plain(file) && file.app === 'ecole-de-musique' && Array.isArray(file.profils) ? file.profils.map(cleanProfile).filter(Boolean).slice(0, 30) : [];
  if (!list.length) return null;
  save();
  for (const p of list) { const old = data.profils.find((x) => x.id === p.id); if (old) mergeProfile(old, p); else data.profils.push(p); }
  if (state.id) pick(state.id);
  save();
  return { names: list.map((p) => p.nom) };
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
// Renvoie de quoi annuler. Ses enregistrements ne partent qu'ensuite, avec forgetTakes.
export function removeProfile(id) {
  const at = data.profils.findIndex((x) => x.id === id), p = data.profils[at];
  if (!p) return () => {};
  data.effaces.push(id);
  data.profils = data.profils.filter((x) => x.id !== id);
  if (state.id === id) pick(null);
  save();
  return () => {
    data.effaces = data.effaces.filter((x) => x !== id);
    if (!data.profils.some((x) => x.id === id)) data.profils.splice(at, 0, p);
    save();
  };
}
export async function forgetTakes(drop) {
  for (const id of [...data.effaces]) {
    if (!data.profils.some((x) => x.id === id)) await drop(id);
    data.effaces = data.effaces.filter((x) => x !== id);
    save();
  }
}
export const kid = () => state.mode === 'enfant';

export const starsFor = (id) => state.best[`${state.mode}/${id}`] || 0;
// Le jeu écoute chaque résultat pour donner points, missions et badges.
let listener = () => {};
export const onResult = (f) => { listener = f; };
export const result = (r) => listener(r);
export function recordStars(id, n, mesure = null) {
  protect();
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
