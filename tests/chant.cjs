// Chant avec un faux micro : un robot chante la note attendue, plus ou moins juste. Lancer : node tests/chant.cjs [kid|adult]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`;
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const shot = (p, n) => p.screenshot({ path: path.join(__dirname, 'captures', `chant-${n}.png`), fullPage: true });
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (mode, hash, how, range, size = { width: 360, height: 700 }) => {
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block' });
    await c.addInitScript(({ mode, how, range }) => {
      localStorage['ecole-de-musique:v1'] = JSON.stringify({ mode, voice: false, range });
      window.micros = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        if (how === 'refus') throw new DOMException('non', 'NotAllowedError');
        const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(), out = a.createMediaStreamDestination();
        o.type = 'sawtooth'; g.gain.value = 0; o.connect(g).connect(out); o.start();
        window.sing = (m) => { g.gain.setTargetAtTime(m === null ? 0 : 0.12, a.currentTime, 0.005); if (m !== null) o.frequency.setTargetAtTime(440 * 2 ** ((m - 69) / 12), a.currentTime, 0.015); };
        const id = setInterval(() => { if (how === 'main') return; const n = document.querySelector('canvas')?.dataset.note; window.sing(n && how !== 'silence' ? Number(n) + how : null); }, 8);
        window.micros++;
        const t = out.stream.getTracks()[0], end = t.stop.bind(t);
        t.stop = () => { window.micros--; clearInterval(id); end(); a.close(); };
        return out.stream;
      };
    }, { mode, how, range });
    const p = await c.newPage(); p.on('pageerror', (e) => ok(false, `erreur ${e.message}`));
    await p.goto(U + hash);
    return p;
  };
  const clean = async (p, n) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText)), `écran propre ${n}`);
  const sing = async (mode, id, how, want, range = null) => {
    const n = `${mode}-${id}-${how}`;
    const p = await open(mode, `#chant/${id}`, how, range);
    await p.click('.end .btn.main');
    await p.waitForSelector('.singing.mine', { timeout: 15000 });
    const words = new Set(); const poll = setInterval(() => p.innerText('.live').then((w) => words.add(w)).catch(() => {}), 150);
    await p.waitForTimeout(1900); await shot(p, n); await clean(p, n);
    await p.waitForSelector('.end', { timeout: 40000 }); clearInterval(poll); await shot(p, `${n}-fin`); await clean(p, `${n} fin`);
    const text = (await p.innerText('.end')).replace(/\n/g, ' | '), got = await p.$('.end .stars') ? Number((await p.getAttribute('.end .stars', 'aria-label'))[0]) : -1;
    ok(got === want, `${n} : ${got} étoiles, attendu ${want}. ${text}`);
    ok(await p.evaluate(() => window.micros) === 0, `${n} micro refermé`);
    if (how === -1) ok(words.has('Un peu plus haut') && !words.has('Un peu plus bas'), `${n} dit « plus haut »`);
    if (how === 0.12) ok(!/trop/.test(text), `${n} notes bien centrées`);
    await p.context().close();
  };
  const jobs = {
    kid: () => [sing('enfant', 'sirene', 0, 3), sing('enfant', 'attrape', -12, 3), sing('enfant', 'perroquet', 0.12, 3), sing('enfant', 'attrape', -1, 0), sing('enfant', 'attrape', 'silence', -1), refus('enfant'), quitter()],
    adult: () => [sing('adulte', 'tenue', 0.12, 3), sing('adulte', 'interv', 12, 3, { lo: 45, hi: 62 }), sing('adulte', 'phrase', 0, 3, { lo: 53, hi: 74 }), sing('adulte', 'tenue', -1, 0), voix(), refus('adulte'), menu()],
  };
  const refus = async (mode) => { const p = await open(mode, '#chant/' + (mode === 'enfant' ? 'attrape' : 'tenue'), 'refus'); await p.click('.end .btn.main'); await p.waitForSelector('text=Pas de micro'); await shot(p, `${mode}-refus`); await clean(p, 'refus'); await p.click('text=Retour'); ok(await p.$('.level'), `${mode} retour après refus`); };
  const quitter = async () => { const p = await open('enfant', '#chant', 0); await shot(p, 'enfant-menu'); await clean(p, 'menu'); await p.click('.level'); await p.waitForSelector('canvas'); ok(await p.evaluate(() => window.micros) === 1, 'micro ouvert'); await p.evaluate(() => { location.hash = ''; }); await p.waitForTimeout(200); ok(await p.evaluate(() => window.micros) === 0, 'quitter referme le micro'); };
  const menu = async () => { const p = await open('adulte', '#chant', 0, null, { width: 740, height: 360 }); await clean(p, 'menu horizontal'); await p.click('.level >> nth=1'); await p.waitForSelector('.mine', { timeout: 15000 }); await p.waitForTimeout(1500); await shot(p, 'adulte-horizontal'); };
  const voix = async () => {
    const p = await open('adulte', '#chant', 'main'); await shot(p, 'adulte-menu'); await p.click('.level'); await p.waitForSelector('.voicekeys'); await p.waitForTimeout(200);
    for (const m of [55, 52, 48, 45]) { await p.evaluate((x) => sing(x), m); await p.waitForTimeout(650); }
    await shot(p, 'adulte-voix'); await p.click('.go');
    for (const m of [55, 60, 64]) { await p.evaluate((x) => sing(x), m); await p.waitForTimeout(650); }
    await p.click('.go'); await p.waitForSelector('.end'); await shot(p, 'adulte-voix-fin');
    const r = await p.evaluate(() => JSON.parse(localStorage['ecole-de-musique:v1']).profils[0].range); ok(r.lo === 45 && r.hi === 64, `voix mesurée ${JSON.stringify(r)}`);
  };
  for (const m of ['kid', 'adult'].filter((x) => !process.argv[2] || x === process.argv[2])) await Promise.all(jobs[m]());
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
