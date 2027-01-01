// Mes enregistrements : le bouton rouge des instruments, le micro, écouter, partager. Et la sauvegarde des profils.
import { h, fill, header, button, icon, gate } from './ui.js';
import { state, kid, exportProfiles, importProfiles } from './store.js';
import { startRecording, stopRecording, recording, takes, keepTake, dropTake, MAX_TAKES, MAX_SECONDS } from './recorder.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const day = (ms) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const NAMES = { piano: 'Piano', batterie: 'Batterie', guitare: 'Guitare', basse: 'Basse', son: 'Mon son', orchestre: 'Orchestre', arrangement: 'Arrangement', accords: 'Accords', enrichis: 'Accords enrichis', composer: 'Ma mélodie', improviser: 'Improvisation', micro: 'Au micro' };

let timer = 0;
// link : [texte, adresse ou geste]. gone est appelé si le message part sans qu'on l'ait touché.
export function notice(text, link = null, { ms = 6000, gone = null } = {}) {
  document.querySelector('.toast')?.remove();
  clearTimeout(timer);
  const t = h('div', { class: 'toast', role: 'status' }, h('strong', {}, text), link && (typeof link[1] === 'function' ? h('button', { type: 'button', onclick: () => { clearTimeout(timer); t.remove(); link[1](); } }, link[0]) : h('a', { href: link[1], onclick: () => t.remove() }, link[0])));
  document.body.append(t);
  timer = setTimeout(() => { t.remove(); gone?.(); }, ms);
}
const why = (e) => ({ NotAllowedError: 'Le micro est refusé. Autorisez-le dans les réglages du navigateur.', NotFoundError: 'Aucun micro trouvé.', NotSupportedError: 'Cet appareil ne permet pas d’enregistrer.', QuotaExceededError: 'Il n’y a plus de place sur l’appareil.' }[e?.name] || 'L’enregistrement n’a pas démarré.');

// Garde la prise en cours. Appelé aussi quand on quitte l'écran : rien n'est perdu.
export async function endTake(source = null) {
  const who = state.id, what = source || job?.what;
  const got = await stopRecording();
  job = null;
  paintButton();
  if (!got) { if (what) notice('Aucun son enregistré'); return null; }
  try {
    const list = await takes(who), n = list.filter((x) => x.what === what).length + 1;
    const take = { id: `e${Date.now().toString(36)}`, who, what, nom: `${NAMES[what] || 'Prise'} ${n}`, date: Date.now(), ...got };
    await keepTake(take);
    for (const old of list.slice(MAX_TAKES - 1)) await dropTake(old.id);
    return take;
  } catch (e) { notice(why(e)); return null; }
}

/* ---------- Bouton rouge des instruments ---------- */
let job = null, dot = null;
function paintButton() {
  if (!dot) return;
  dot.classList.toggle('on', !!job);
  dot.setAttribute('aria-pressed', String(!!job));
  dot.setAttribute('aria-label', job ? 'Arrêter l’enregistrement' : 'Enregistrer');
  if (!job) dot.lastChild.textContent = '';
}
export function recButton(what) {
  dot = h('button', { type: 'button', class: 'iconbtn rec', onclick: async () => {
    if (job) { if (await finish()) notice(kid() ? 'C’est enregistré !' : 'Enregistré', ['Écouter', '#studio']); return; }
    job = { what }; paintButton();
    try {
      await startRecording('app', { onlevel: (_, s) => { if (dot && job) dot.lastChild.textContent = clock(s); }, onfull: async () => { if (await finish()) notice('Trois minutes, c’est enregistré', ['Écouter', '#studio']); } });
    } catch (e) { job = null; paintButton(); notice(why(e)); }
  } }, h('i'), h('b'));
  paintButton();
  return dot;
}
const finish = () => endTake();
export async function leaveTake() { if (job && await finish()) notice('Enregistré', ['Écouter', '#studio']); }
document.addEventListener('visibilitychange', () => { if (document.hidden) leaveTake(); });

/* ---------- Fichiers ---------- */
function download(file) {
  const url = URL.createObjectURL(file), a = h('a', { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const canShare = (file) => { try { return !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
async function give(file) {
  if (!canShare(file)) { download(file); return; }
  try { await navigator.share({ files: [file], title: file.name }); } catch (e) { if (e.name !== 'AbortError') download(file); }
}
const fileName = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'enregistrement';

/* ---------- Écran ---------- */
export function studioScreen(root) {
  const who = state.id;
  let playing = null, url = null, alive = true, live = false;
  const list = h('div', { class: 'takes' }), level = h('b'), meter = h('div', { class: 'meter', hidden: true }, level), msg = h('p', { class: 'note', role: 'status' });
  const quiet = () => { playing?.pause(); playing = null; if (url) URL.revokeObjectURL(url); url = null; list.querySelectorAll('.hear').forEach((b) => b.replaceChildren(icon('play'))); };
  const mic = button(kid() ? 'Enregistrer ma voix' : 'Enregistrer au micro', async () => {
    if (live) { mic.disabled = true; await endTake('micro'); live = false; label(); paint(); return; }
    quiet(); mic.disabled = true; msg.textContent = '';
    try {
      const ok = await startRecording('micro', { onlevel: (v, s) => { level.style.width = `${Math.min(100, v * 160)}%`; mic.lastChild.textContent = `Arrêter ${clock(s)}`; }, onfull: () => mic.click() });
      live = !!ok && alive;
    } catch (e) { msg.textContent = why(e); }
    label();
  }, { kind: 'main go', ic: 'mic' });
  const label = () => { mic.disabled = false; mic.classList.toggle('live', live); meter.hidden = !live; mic.lastChild.textContent = live ? 'Arrêter 0:00' : kid() ? 'Enregistrer ma voix' : 'Enregistrer au micro'; };

  function row(x) {
    const hear = h('button', { type: 'button', class: 'hear', 'aria-label': `Écouter ${x.nom}`, onclick: () => {
      const same = hear.classList.contains('on') && playing;
      quiet(); list.querySelectorAll('.hear').forEach((b) => b.classList.remove('on'));
      if (same) return;
      url = URL.createObjectURL(new Blob([x.wav], { type: 'audio/wav' }));
      playing = new Audio(url); hear.classList.add('on'); hear.replaceChildren(icon('stop'));
      playing.onended = () => { hear.classList.remove('on'); quiet(); };
      playing.play().catch(() => { hear.classList.remove('on'); quiet(); });
    } }, icon('play'));
    const name = h('input', { type: 'text', maxlength: 24, value: x.nom, 'aria-label': 'Nom', onchange: () => { x.nom = name.value.trim() || x.nom; name.value = x.nom; keepTake(x).catch((e) => { msg.textContent = why(e); }); } });
    const file = () => new File([x.wav], `${fileName(x.nom)}.wav`, { type: 'audio/wav' });
    const zone = h('div', { class: 'gatebox' });
    let armed = false;
    const share = button(canShare(file()) ? 'Partager' : 'Télécharger', () => (kid() ? gate(zone, () => give(file())) : give(file())), { kind: 'small' });
    const drop = button('Effacer', async () => { if (!armed) { armed = true; drop.lastChild.textContent = 'Vraiment ?'; return; } quiet(); await dropTake(x.id); paint(); }, { kind: 'quiet small' });
    return h('div', { class: 'take' }, hear, h('div', { class: 'grow' }, name, h('small', {}, `${clock(x.secs)}, ${day(x.date)}`)), h('div', { class: 'row' }, share, drop), zone);
  }
  async function paint() {
    let all = [];
    try { all = await takes(who); } catch (e) { msg.textContent = why(e); }
    if (!alive) return;
    quiet();
    fill(list, ...(all.length ? all.map(row) : [h('p', { class: 'lead' }, kid() ? 'Rien ici pour l’instant. À toi de jouer !' : 'Aucun enregistrement pour l’instant.')]));
  }
  root.append(header(kid() ? 'Mes enregistrements' : 'Enregistrements'), h('div', { class: 'game studio' },
    h('p', { class: 'lead' }, kid() ? 'Chante, ou joue d’un vrai instrument. Pour le piano et les autres, touche le rond rouge en haut de l’écran.' : 'Votre voix ou un vrai instrument, jusqu’à trois minutes. Pour les instruments de l’application, touchez le rond rouge en haut de leur écran.'),
    mic, meter, msg, list,
    h('p', { class: 'note' }, `Les ${MAX_TAKES} derniers sont gardés, sur cet appareil seulement.`)));
  paint();
  return () => { alive = false; quiet(); if (live || recording()?.from === 'micro') endTake('micro').then((x) => x && notice('Enregistré', ['Écouter', '#studio'])); };
}

/* ---------- Sauvegarde des profils ---------- */
export function saveProfiles() {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  // Le type texte est accepté par plus de téléphones au moment de partager.
  const file = new File([JSON.stringify(exportProfiles())], `ecole-de-musique-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`, { type: 'application/json' });
  return give(file);
}
// Bouton qui ouvre le choix du fichier. done(message) après lecture.
export function restoreButton(label, done, kind = 'small quiet') {
  const input = h('input', { type: 'file', accept: '.json,application/json,text/plain', hidden: true, onchange: async () => {
    const f = input.files[0];
    input.value = '';
    if (!f) return;
    let r = null;
    try { if (f.size < 4e6) r = importProfiles(JSON.parse(await f.text())); } catch { /* pas une sauvegarde */ }
    done(r ? `${r.names.join(', ')} : ${r.names.length > 1 ? 'progressions retrouvées' : 'progression retrouvée'}.` : 'Ce fichier n’est pas une sauvegarde de l’application.', !!r);
  } });
  return h('span', { class: 'restore' }, button(label, () => input.click(), { kind }), input);
}
