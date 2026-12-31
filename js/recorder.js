// Enregistrer le son de l'application ou du micro, le garder sur l'appareil et le rendre en WAV.
import { audioReady, output, openMic } from './audio.js';

export const MAX_SECONDS = 180, MAX_TAKES = 20;
let current = null, loaded = null;
export const recording = () => current;

// from : 'app' ou 'micro'. onlevel(niveau, secondes), onfull() quand la durée maximale est atteinte.
export async function startRecording(from, { onlevel = () => {}, onfull = () => {} } = {}) {
  if (current) throw new Error('Déjà en cours');
  const job = (current = { from, chunks: [], length: 0, rate: 0, cancelled: false });
  let mic = null;
  try {
    const c = await audioReady();
    job.rate = c.sampleRate;
    if (!c.audioWorklet) throw new DOMException('Enregistrement non pris en charge', 'NotSupportedError');
    await (loaded ||= c.audioWorklet.addModule('js/capture.js').catch((e) => { loaded = null; throw e; }));
    if (from === 'micro') mic = await openMic();
    if (job.cancelled) { mic?.close(); return null; }
    const node = new AudioWorkletNode(c, 'capture'), source = mic ? mic.source : output();
    let full = false;
    node.port.onmessage = ({ data }) => {
      if (data === null) { job.end?.(); return; }
      job.chunks.push(data); job.length += data.length;
      let top = 0;
      for (const x of data) top = Math.max(top, Math.abs(x));
      onlevel(top, job.length / job.rate);
      if (!full && job.length > MAX_SECONDS * job.rate) { full = true; onfull(); }
    };
    source.connect(node);
    node.connect(c.destination); // muet : le processeur n'écrit rien en sortie
    job.close = () => new Promise((done) => { job.end = done; node.port.postMessage('fin'); setTimeout(done, 400); }).then(() => { source.disconnect(node); node.disconnect(); mic?.close(); });
    return job;
  } catch (e) { mic?.close(); if (current === job) current = null; throw e; }
}
// Renvoie { wav, secs }, ou null si rien n'a été enregistré.
export async function stopRecording() {
  const job = current;
  if (!job || job.stopping) return null;
  if (!job.close) { job.cancelled = true; current = null; return null; }
  job.stopping = true;
  await job.close();
  current = null;
  let top = 0;
  for (const b of job.chunks) for (const x of b) top = Math.max(top, Math.abs(x));
  if (top < 0.003) return null; // que du silence
  return { wav: toWav(job, job.from === 'micro' ? Math.min(8, 0.85 / top) : 1), secs: job.length / job.rate };
}
function toWav({ chunks, length, rate }, gain) {
  const v = new DataView(new ArrayBuffer(44 + length * 2));
  const text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + length * 2, true); text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, length * 2, true);
  let at = 44;
  for (const b of chunks) for (const x of b) { v.setInt16(at, Math.max(-1, Math.min(1, x * gain)) * 32767, true); at += 2; }
  return v.buffer;
}

/* ---------- Prises gardées sur l'appareil ---------- */
let base = null;
function db() {
  return (base ||= new Promise((ok, ko) => {
    const r = indexedDB.open('ecole-de-musique', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('prises', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { base = null; ko(r.error); };
  }));
}
async function run(mode, f) {
  const t = (await db()).transaction('prises', mode), q = f(t.objectStore('prises'));
  return new Promise((ok, ko) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ko(t.error); });
}
export const takes = async (who) => (await run('readonly', (s) => s.getAll())).filter((x) => x.who === who).sort((a, b) => b.date - a.date);
export const keepTake = (take) => run('readwrite', (s) => s.put(take));
export const dropTake = (id) => run('readwrite', (s) => s.delete(id));
export async function dropTakesOf(who) { for (const x of await takes(who)) await dropTake(x.id); }
