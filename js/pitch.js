// Hauteur d'une voix (méthode YIN). Fonction pure, testée dans tests/hauteur.mjs.
const LOW = 65; // Hz, voix grave
const HIGH = 1100; // Hz, voix d'enfant aiguë
const WIDTH = 10;
let diff = new Float32Array(0);
let soft = new Float32Array(0);

// Renvoie une note MIDI avec décimales, ou null si aucune voix nette.
export function detect(raw, rate, floor = 0.004) {
  let power = 0;
  for (let i = 0; i < raw.length; i++) power += raw[i] * raw[i];
  if (Math.sqrt(power / raw.length) < floor) return null;

  // Adoucit le souffle et divise par deux le nombre de points : plus stable, quatre fois moins de calcul.
  const size = Math.floor((raw.length - WIDTH) / 2);
  if (soft.length !== size) soft = new Float32Array(size);
  let acc = 0;
  for (let i = 0; i < WIDTH; i++) acc += raw[i];
  for (let i = 0; i < size; i++) { soft[i] = acc; acc += raw[2 * i + WIDTH] + raw[2 * i + WIDTH + 1] - raw[2 * i] - raw[2 * i + 1]; }
  const buf = soft;
  rate /= 2;

  const max = Math.min(Math.floor(rate / LOW), Math.floor(buf.length * 0.45));
  const min = Math.floor(rate / HIGH);
  const win = buf.length - max;
  if (diff.length < max + 1) diff = new Float32Array(max + 1);

  let sum = 0;
  diff[0] = 1;
  for (let tau = 1; tau <= max; tau++) {
    let d = 0;
    for (let i = 0; i < win; i++) { const x = buf[i] - buf[i + tau]; d += x * x; }
    sum += d;
    diff[tau] = sum ? (d * tau) / sum : 1;
  }
  let best = -1;
  for (let tau = Math.max(2, min); tau < max; tau++) {
    if (diff[tau] < 0.16) {
      while (tau + 1 < max && diff[tau + 1] < diff[tau]) tau++;
      best = tau;
      break;
    }
  }
  if (best < 0) return null;
  const a = diff[best - 1], b = diff[best], c = diff[best + 1];
  const curve = a - 2 * b + c;
  const tau = best + (curve > 0 ? (0.5 * (a - c)) / curve : 0);
  return 69 + 12 * Math.log2(rate / tau / 440);
}
