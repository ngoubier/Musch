// Précision de la mesure de hauteur sur des voix synthétiques. Lancer : node tests/hauteur.mjs
import { detect } from '../js/pitch.js';
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
// Harmoniques affaiblies de façon différente : grave et sourd, brillant, fondamentale faible.
const VOICES = { flute: [1, 0.05], voix: [1, 0.7, 0.4, 0.3, 0.2, 0.1], nasale: [0.35, 1, 0.8, 0.3, 0.4] };
const make = (midi, rate, h, noise, level = 0.1) => {
  const f = 440 * 2 ** ((midi - 69) / 12);
  return Float32Array.from({ length: 2048 }, (_, i) => level * (h.reduce((a, v, k) => a + v * Math.sin(2 * Math.PI * f * (k + 1) * i / rate + k), 0) + noise * (Math.random() * 2 - 1)));
};
let worst = 0;
for (const rate of [44100, 48000]) for (const [nom, h] of Object.entries(VOICES)) for (let m = 38; m <= 82; m += 0.37) {
  const d = detect(make(m, rate, h, 0.15), rate);
  const gap = d === null ? 99 : Math.abs(d - m) * 100;
  worst = Math.max(worst, gap);
  ok(gap < 8, `${nom} ${rate} Hz note ${m.toFixed(2)} : ${d === null ? 'rien' : `${gap.toFixed(1)} cents`}`);
}
for (let i = 0; i < 40; i++) ok(detect(make(60, 48000, [0], 1), 48000) === null, 'un souffle ne doit pas donner de note');
ok(detect(new Float32Array(2048), 48000) === null, 'silence');
const b = make(57, 48000, VOICES.voix, 0.1); const t = performance.now(); for (let i = 0; i < 100; i++) detect(b, 48000);
console.log(`écart maximal ${worst.toFixed(1)} cents, ${((performance.now() - t) / 100).toFixed(2)} ms par lecture, échecs ${bad}`);
process.exit(bad ? 1 : 0);
