// L'image, le son et le jugement suivent la même horloge. Lancer : node tests/cale.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (mode, offset) => {
    const c = await b.newContext({ viewport: { width: 360, height: 700 }, serviceWorkers: 'block' });
    await c.addInitScript(({ KEY, mode, offset }) => {
      if (!localStorage[KEY]) localStorage[KEY] = JSON.stringify({ profils: [{ id: 'x', nom: 'Lou', mode, voice: false }], offset, calibrated: true }); sessionStorage.joueur ||= 'x';
      window.hit = (el) => el?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }));
      window.press = (k) => { const r = k.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 1, clientX: r.x + r.width / 2, clientY: r.bottom - 8 }; k.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => k.dispatchEvent(new PointerEvent('pointerup', o)), 60); };
    }, { KEY, mode, offset });
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', (e) => ok(false, `erreur ${e.message}`)); return p;
  };
  // Frappe quand la note s'allume : ce que fait quelqu'un qui suit l'écran.
  const eyes = (p, d = 0) => p.evaluate((d) => { let was = null; const f = () => { const l = document.querySelector('.loop ellipse.lit, .loop .long.lit, .loop .short.lit'); if (l && l !== was) setTimeout(() => window.hit(document.querySelector('.tap')), d); was = l; requestAnimationFrame(f); }; f(); }, d);
  const level = async (p, id) => { await p.goto(`${U}#rythme/${id}`); await eyes(p); await p.evaluate(() => { window.notes = [0, 0, 0, 0]; new MutationObserver((l) => l.forEach((x) => { const v = /\bm([0-3])\b/.exec(x.target.getAttribute('class') || ''), o = /\bm([0-3])\b/.exec(x.oldValue || ''); if (v && !o) window.notes[v[1]]++; })).observe(document.querySelector('.loop'), { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true }); }); await p.click('.tap.ready'); await p.waitForSelector('.pips .ok').catch(() => {}); return p.evaluate(() => ({ m0: window.notes[0], mauvais: window.notes[2] + window.notes[3] })); };
  const off = (p) => p.evaluate((K) => JSON.parse(localStorage[K]).offset, KEY);
  const jobs = [
    // 1. Téléphone avec 180 ms de retard mesuré : suivre la lumière doit donner « parfait ».
    ...['enfant', 'adulte'].map((m) => (async () => { const p = await open(m, 0.18); const r = await level(p, m === 'enfant' ? 'pas' : 'noires'); ok(r.m0 >= 3 && !r.mauvais, `${m} rythme, frappes sur la lumière : ${r.m0} parfaites, ${r.mauvais} mauvaises`); await p.context().close(); })()),
    // 2. Piano : jouer quand la note touche la barre.
    (async () => {
      const p = await open('adulte', 0.18); await p.goto(`${U}#piano/jacques`); await p.click('.modes button >> text=En rythme'); await p.evaluate(async () => (await import('./js/audio.js')).loadPiano()); await p.waitForSelector('.acts .main');
      await p.click('.acts .main'); await p.waitForSelector('.say .cpt');
      await p.evaluate(() => { const done = new Set(); const f = () => { const g = document.querySelector('.roll'), x = Number(/translate\((-?[\d.]+)/.exec(g?.getAttribute('transform') || '')?.[1]), k = document.querySelector('.key.next'); if (k) for (const n of document.querySelectorAll('.roll .n')) if (!done.has(n) && n.querySelector('.hd') && x + Number(n.querySelector('.hd').getAttribute('cx')) <= 104) { done.add(n); window.press(k); break; } requestAnimationFrame(f); }; f(); });
      await p.waitForSelector('.say .stars'); const t = await p.innerText('.say'); ok(await p.$('.say .stars[aria-label^="3"]') && !/trop/.test(t), `piano, notes jouées sur la barre : ${t}`); await p.screenshot({ path: path.join(__dirname, 'captures', 'cale-piano.png') });
      await p.context().close();
    })(),
    // 3. À l'oreille, sur un téléphone mal mesuré : proposer la correction, puis tout redevient juste.
    (async () => {
      const p = await open('adulte', 0); await p.goto(`${U}#rythme/noires`); await eyes(p, 85);
      for (let i = 0; i < 4; i++) { await p.waitForSelector('.tap.ready'); await p.waitForTimeout(i ? 1350 : 0); await p.click('.tap.ready'); await p.waitForSelector('.tap.count'); await p.waitForSelector('.tap.ready'); }
      ok(/corriger \d+ ms/.test(await p.innerText('.nudge')), `proposition : ${await p.innerText('.loop .lead')}`); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de débordement'); await p.screenshot({ path: path.join(__dirname, 'captures', 'cale-proposition.png'), fullPage: true });
      await p.click('.nudge'); const o = await off(p); ok(Math.abs(o - 0.1) < 0.04, `retard corrigé de ${Math.round(o * 1000)} ms`); await p.context().close();
    })(),
    // Le modèle (bois, 900 Hz) s'entend seul, se tait quand on joue, revient quand on s'arrête.
    (async () => {
      const p = await open('adulte', 0); await p.goto(`${U}#rythme/silences`); await p.click('.tap.ready');
      await p.evaluate(() => { window.bois = 0; const set = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (v, t) { if (v === 900) window.bois++; return set.call(this, v, t); }; });
      const bois = (ms) => p.evaluate(async (ms) => { const a = window.bois; await new Promise((r) => setTimeout(r, ms)); return window.bois - a; }, ms);
      await p.waitForFunction(() => window.bois > 2); ok(true, 'le modèle joue pendant l’écoute');
      await p.evaluate(() => { window.tape = setInterval(() => window.hit(document.querySelector('.tap')), 550); }); await p.waitForTimeout(700); const mute = await bois(5000); ok(mute === 0, `il se tait quand on joue (${mute})`);
      await p.evaluate(() => clearInterval(window.tape)); await p.waitForFunction(() => { window.avant ??= window.bois; return window.bois > window.avant + 1; }); ok(true, 'il revient quand on s’arrête'); await p.context().close();
    })(),
    // 4. Horloge de téléphone qui tremble : le jugement ne tremble pas.
    (async () => {
      const p = await open('adulte', 0); await p.goto(`${U}#jouer`);
      const sd = await p.evaluate(async () => { const get = AudioContext.prototype.getOutputTimestamp; AudioContext.prototype.getOutputTimestamp = function () { const t = get.call(this); return { contextTime: t.contextTime + (Math.random() - 0.5) * 0.05, performanceTime: t.performanceTime }; }; const A = await import('./js/audio.js'); await A.audioReady(); const e = []; for (let i = 0; i < 260; i++) { await new Promise(requestAnimationFrame); const q = performance.now(); e.push(A.heardAt(q) - q / 1000); } const x = e.slice(130), m = x.reduce((a, v) => a + v) / x.length; return 1000 * Math.max(...x.map((v) => Math.abs(v - m))); });
      ok(sd < 12, `horloge à ±25 ms : écart maximal ${sd.toFixed(1)} ms`); await p.context().close();
    })(),
  ];
  (await Promise.allSettled(jobs)).forEach((r) => { if (r.status === 'rejected') ok(false, r.reason.message.split('\n').slice(0, 4).join(' ')); });
  await b.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
})();
