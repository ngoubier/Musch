// Écriture du rythme : une mesure à quatre temps en notes, ou en blocs pour l'enfant.
// Cellules rythmiques : longueur en temps et position des frappes.
const CELLS = {
  q: { len: 1, on: [0] }, h: { len: 2, on: [0] }, r: { len: 1, on: [] }, R: { len: 2, on: [] }, P: { len: 4, on: [] },
  ee: { len: 1, on: [0, 0.5] }, re: { len: 1, on: [0.5] }, er: { len: 1, on: [0] },
  eqe: { len: 2, on: [0, 0.5, 1.5] },
  ssss: { len: 1, on: [0, 0.25, 0.5, 0.75] }, ess: { len: 1, on: [0, 0.5, 0.75] }, sse: { len: 1, on: [0, 0.25, 0.5] },
};
export function parseBar(text) {
  let at = 0;
  const cells = text.split(' ').map((k) => { const c = { k, at, ...CELLS[k] }; at += c.len; return c; });
  return { cells, onsets: cells.flatMap((c) => c.on.map((o) => c.at + o)) };
}

/* Notation sur une ligne ; X(0..4) donne l'abscisse d'un temps. */
export const X = (b) => 28 + b * 90;
export function notation(bar) {
  let s = '';
  const y = 62;
  const head = (x, open) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="5.200" transform="rotate(-20 ${x} ${y})" ${open ? 'fill="none" stroke="currentColor" stroke-width="2.200"' : 'fill="currentColor"'}/>`;
  const stem = (x) => `<path d="M${x + 6.3} ${y - 2}V24" stroke="currentColor" stroke-width="2"/>`;
  const beam = (a, b, yy) => `<path d="M${a + 5.3} ${yy}H${b + 7.3}" stroke="currentColor" stroke-width="5"/>`;
  const flag = (x) => `<path d="M${x + 6.3} 24c2 9 12 10 8 24 0-8-4-11-8-13z" fill="currentColor"/>`;
  const rest4 = (x) => `<path d="M${x - 4} 32l8 10c-6 5-5 8 1 15-7-3-10 1-5 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rest8 = (x) => `<circle cx="${x - 3}" cy="40" r="3.500" fill="currentColor"/><path d="M${x - 3} 43c4 1 8-1 10-5l-6 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>`;
  for (const c of bar.cells) {
    const xs = c.on.map((o) => X(c.at + o));
    xs.forEach((x) => { s += head(x, c.k === 'h') + stem(x); });
    if (c.k === 'r') s += rest4(X(c.at));
    // Des tracés et non des rectangles : posée sur la ligne, ou suspendue dessous.
    if (c.k === 'R') s += `<path d="M${X(c.at + 0.5) - 20} 54h40" stroke="currentColor" stroke-width="1.300"/><path d="M${X(c.at + 0.5) - 9} 46h18v8h-18z" fill="currentColor"/>`;
    if (c.k === 'P') s += `<path d="M${X(1.5) - 20} 40h40" stroke="currentColor" stroke-width="1.300"/><path d="M${X(1.5) - 9} 40h18v8h-18z" fill="currentColor"/>`;
    if (c.k === 're') s += rest8(X(c.at)) + flag(xs[0]);
    if (c.k === 'er') s += flag(xs[0]) + rest8(X(c.at + 0.5));
    if (c.k === 'eqe') s += flag(xs[0]) + flag(xs[2]);
    if (['ee', 'ssss', 'ess', 'sse'].includes(c.k)) s += beam(xs[0], xs.at(-1), 26);
    if (c.k === 'ssss') s += beam(xs[0], xs[3], 34);
    if (c.k === 'ess') s += beam(xs[1], xs[2], 34);
    if (c.k === 'sse') s += beam(xs[0], xs[1], 34);
  }
  return s;
}
export function blocks(bar) {
  return bar.cells.map((c) => (!c.on.length
    ? `<text x="${X(c.at) - 14 + c.len * 45}" y="52" text-anchor="middle" font-size="19" class="shh">${c.len > 1 ? 'chuuut' : 'chut'}</text>`
    : c.on.map((o, i) => {
      const w = ((c.on[i + 1] ?? c.len) - o) * 90 - 8;
      return `<rect x="${X(c.at + o) - 10}" y="24" width="${w}" height="42" rx="12" class="${w > 60 ? 'long' : 'short'}"/>`;
    }).join(''))).join('');
}
