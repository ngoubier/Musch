// Partition qui défile sous une barre fixe : une ligne, au format du téléphone.
import { h } from './ui.js';
import { kid } from './store.js';
import { noteName } from './notes.js';
import { CLEF } from './parts.js';

/* ---------- Partition ---------- */
const X0 = 104; // abscisse de la barre de lecture
const Y = (d) => 96 - (d - 2) * 6;
export const SIGN = ['M-7 0l5 5 9-11', 'M-8 2q4-8 8-2t8-2', 'M-7 0h14', 'M-6-6l12 12m0-12l-12 12'];
export function drawScore(s) {
  const px = s.px || 64, line = (d, w = 2) => `<path d="${d}" stroke="currentColor" stroke-width="${w}" fill="none"/>`;
  const x = (at) => at * px;
  let g = '';
  for (let b = 0; b <= s.bars; b++) { const X = x(b * s.beats) - 17; g += line(`M${X} 48V96`, 1.5); if (b < s.bars) g += `<text class="bn" x="${X + 4}" y="40">${b + 1}</text>`; }
  g += line(`M${x(s.bars * s.beats) - 12} 48V96`, 4);
  // Croches et doubles d'un même temps, reliées par une barre.
  const groups = []; let prev = null;
  s.notes.forEach((n) => {
    if (n.dur >= 1 || n.rest) { prev = null; return; }
    const k = Math.floor(n.at / s.group + .001);
    if (prev === k) groups.at(-1).push(n); else groups.push([n]);
    prev = k;
  });
  s.notes.forEach((n) => { n.beam = null; });
  for (const list of groups) if (list.length > 1) list.forEach((n) => { n.beam = list; });
  let acc = {}, bar = null;
  s.notes.forEach((n, i) => {
    const X = x(n.at), b = Math.floor(n.at / s.beats + .001);
    if (b !== bar) { bar = b; acc = {}; }
    if (n.rest) {
      if (n.dur >= 1) g += `<path d="M${X - 4} 53l8 11c-6 5-5 9 1 16-7-3-10 1-5 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
      else for (let k = 0; k < (n.dur < .5 ? 2 : 1); k++) g += `<circle cx="${X - 3 - k * 2}" cy="${64 + k * 9}" r="3" fill="currentColor"/><path d="M${X - 3 - k * 2} ${67 + k * 9}c4 1 8-1 10-5${k ? '' : 'l-6 24'}" fill="none" stroke="currentColor" stroke-width="2"/>`;
      return;
    }
    const y = Y(n.d), list = n.beam, up = list ? list.reduce((a, q) => a + q.d, 0) / list.length < 6 : n.d < 6, sx = X + (up ? 6.6 : -6.6);
    const ends = (list || [n]).map((q) => Y(q.d)), tip = up ? Math.min(...ends) - 32 : Math.max(...ends) + 32, sg = up ? 1 : -1;
    let q = '';
    for (let l = 0; l >= n.d; l -= 2) q += line(`M${X - 12} ${Y(l)}h24`, 1.5);
    for (let l = 12; l <= n.d; l += 2) q += line(`M${X - 12} ${Y(l)}h24`, 1.5);
    const want = n.sharp ? 1 : 0, have = acc[n.d] ?? (s.key === 'G' && (n.d % 7 + 7) % 7 === 3 ? 1 : 0);
    if (want !== have) { acc[n.d] = want; q += want ? line(`M${X - 18} ${y - 9}v20M${X - 13} ${y - 11}v20M${X - 21} ${y - 1}l11-3M${X - 21} ${y + 6}l11-3`, 1.7) : line(`M${X - 18} ${y - 12}v18l7-2M${X - 11} ${y + 12}v-18l-7 2`, 1.7); }
    const open = n.dur >= 2;
    q += `<ellipse class="hd${open ? ' open' : ''}" cx="${X}" cy="${y}" rx="7.400" ry="5.500" transform="rotate(-20 ${X} ${y})"/>`;
    if ([3, 1.5, .75].includes(n.dur)) q += `<circle cx="${X + 13}" cy="${y - (n.d % 2 ? 0 : 5)}" r="2.200" fill="currentColor"/>`;
    if (n.dur < 4) q += line(`M${sx} ${y + (up ? -2 : 2)}V${tip}`);
    if (list) {
      const k = list.indexOf(n), nx = list[k + 1], pv = list[k - 1];
      if (nx) q += line(`M${sx - 1} ${tip}H${x(nx.at) + (up ? 7.600 : -5.600)}`, 5);
      if (n.dur < .5) { if (nx?.dur < .5) q += line(`M${sx - 1} ${tip + 8 * sg}H${x(nx.at) + (up ? 7.600 : -5.600)}`, 4.5); else if (!(pv?.dur < .5)) q += line(`M${sx} ${tip + 8 * sg}h${pv ? -9 : 9}`, 4.5); }
    } else if (n.dur < 1) for (let k = 0; k < (n.dur < .5 ? 2 : 1); k++) q += `<path d="M${sx} ${tip + k * 8 * sg}${up ? 'c2 9 12 10 8 24 0-8-4-11-8-13z' : 'c2-9 12-10 8-24 0 8-4 11-8 13z'}" fill="currentColor"/>`;
    if (n.finger) q += `<text class="fg" x="${X}" y="24">${n.finger}</text>`;
    q += `<text class="nm" x="${X}" y="${160}">${kid() ? noteName(n.m) : ''}</text><path class="sg" transform="translate(${X} ${142})"/>`;
    g += `<g class="n n${n.m % 12}" data-i="${i}">${q}</g>`;
  });
  const node = h('div', { class: 'roller', html: `<svg role="img" aria-label="Partition de ${s.titre}"><rect class="halo" x="${X0 - 15}" width="30" height="168"/>${[48, 60, 72, 84, 96].map((y) => `<path d="M0 ${y}H2000" stroke="currentColor" stroke-width="1.300" opacity=".55"/>`).join('')}<g class="roll">${g}</g><path class="head" d="M${X0} 6V162" opacity=".55"/><rect width="78" height="168" style="fill:var(--surface)"/>${[48, 60, 72, 84, 96].map((y) => `<path d="M0 ${y}H78" stroke="currentColor" stroke-width="1.300" opacity=".55"/>`).join('')}<path d="${CLEF}" transform="translate(8 32)" fill="currentColor"/>${s.key === 'G' ? '<path d="M44 38v20M49 36v20M41 46l11-3M41 53l11-3" stroke="currentColor" stroke-width="1.700"/>' : ''}<g font-size="26" font-weight="800" text-anchor="middle"><text x="${s.key ? 64 : 56}" y="70">${s.sig[0]}</text><text x="${s.key ? 64 : 56}" y="95">${s.sig[1]}</text></g></svg>` });
  const roll = node.querySelector('.roll'), heads = new Map([...node.querySelectorAll('.n')].map((q) => [Number(q.dataset.i), q]));
  let pos = 0;
  const it = { node, px, get pos() { return pos; },
    at(p) { pos = p; roll.setAttribute('transform', `translate(${X0 - p * px} 0)`); },
    mark(i, v) { const q = heads.get(i); if (!q) return; q.setAttribute('class', `n n${s.notes[i].m % 12}${v === null ? '' : ` m${v}`}`); q.querySelector('.sg').setAttribute('d', v === null ? '' : SIGN[v]); },
    glide(p) { const a = pos, t0 = performance.now(); it.stop?.(); let on = true; it.stop = () => { on = false; }; const f = () => { if (!on) return; const k = Math.min(1, (performance.now() - t0) / 180); it.at(a + (p - a) * (1 - (1 - k) ** 2)); if (k < 1) requestAnimationFrame(f); }; f(); } };
  return it;
}

