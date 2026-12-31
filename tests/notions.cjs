// Trois temps, triolets, 6/8, clé de fa, armures, quatre gammes, improvisation. Lancer : node tests/notions.cjs [kid|adult]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (m, size = { width: 360, height: 640 }) => {
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block' });
    await c.addInitScript(({ KEY, m }) => { if (!localStorage[KEY]) localStorage[KEY] = JSON.stringify({ mode: m, voice: false, calibrated: true }); sessionStorage.joueur ||= m; }, { KEY, m });
    const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => ok(false, `${m} erreur ${e.message}`)); return p;
  };
  const clean = async (p, n) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && !/NaN|undefined/.test(document.querySelector('#app').innerHTML) && [...document.querySelectorAll('.btn, .choice, .ipad, .seg a, .seg button')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre`); await p.screenshot({ path: path.join(__dirname, 'captures', `notions-${n}.png`), fullPage: true }); };
  const best = (p, k) => p.evaluate(([K, k]) => JSON.parse(localStorage[K]).profils[0].best[k], [KEY, k]);
  const jobs = [];
  for (const m of ['kid', 'adult'].filter((x) => !process.argv[2] || x === process.argv[2])) {
    const kid = m === 'kid', mode = kid ? 'enfant' : 'adulte';
    // Un robot frappe chaque note quand elle s'allume, sur les quatre motifs du niveau.
    for (const [id, onsets] of kid ? [['valse', [0, 1, 2]]] : [['valse', [0, 1, 2]], ['triolets', [0, 1, 4 / 3, 5 / 3, 2, 3, 10 / 3, 11 / 3]], ['sixhuit', [0, 1]]]) jobs.push((async () => {
      const p = await open(mode), n = `${m} rythme ${id}`; await p.goto(`${U}#rythme/${id}`); await p.waitForSelector('.tap.ready');
      const got = await p.evaluate(async (id) => { const { LEVELS } = await import('./js/rhythm.js'), { parseBar } = await import('./js/notation.js'); const l = Object.values(LEVELS).flat().filter((x) => x.id === id); return l.map((x) => x.bars.map((t) => { const q = parseBar(t); return { onsets: q.onsets, beats: q.beats }; })); }, id);
      ok(got.every((l) => l.every((x) => x.beats === l[0].beats) && l[0].beats === { valse: 3, triolets: 4, sixhuit: 2 }[id]) && got[0][0].onsets.every((o, i) => Math.abs(o - onsets[i]) < 1e-9), `${n} : mesures de la bonne longueur`); await clean(p, `${m}-${id}`);
      await p.evaluate(() => { let was = null; const down = () => document.querySelector('.tap')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); const f = () => { if (document.querySelector('.tap.ready:not(.pause)') && !document.querySelector('.loop .stars')) down(); const l = document.querySelector('.loop ellipse.lit, .loop rect.lit:not(.dur)'); if (l && l !== was) down(); was = l; requestAnimationFrame(f); }; f(); });
      await p.waitForSelector('.loop .stars', { timeout: 95000 }); const s = await best(p, `${mode}/rythme/${id}`); ok(s === 3, `${n} : ${s} étoiles pour un jeu juste`); await p.context().close();
    })());
    // Improvisation : jeu libre bien mené, puis questions et réponses, son compris.
    jobs.push((async () => {
      const p = await open(mode), hit = (x) => p.dispatchEvent(`.ipad[data-midi="${x}"]`, 'pointerdown'), home = kid ? 72 : 69, other = kid ? 64 : 62;
      await p.goto(`${U}#improviser`); await p.waitForSelector('.level'); await clean(p, `${m}-impro-menu`); await p.click('.level >> nth=0'); await p.waitForSelector('.ipad'); ok(await p.$$eval('.ipad', (e) => e.length) === (kid ? 6 : 10) && await p.$('.rec'), `${m} notes et bouton d'enregistrement`); await clean(p, `${m}-impro-libre`);
      await p.click('.go'); await p.waitForFunction(() => /invente|vous/i.test(document.querySelector('.say').textContent)); for (const [x, d] of [[other, 300], [home, 1800], [other, 300], [other, 1800], [other, 300], [home, 200]]) { await hit(x); await p.waitForTimeout(d); }
      await p.waitForTimeout(kid ? 6500 : 5000); await p.click('.go'); await p.waitForSelector('.say .stars'); ok(await best(p, `${mode}/improviser/libre`) === 3, `${m} silences et fin posée : trois étoiles`); await clean(p, `${m}-impro-retour`);
      if (!kid) await p.click('.seg >> text=Valse'); else await p.click('.seg >> text=La fête'); await p.click('.go'); await p.waitForTimeout(300); await p.click('.go'); ok(/quelques notes/.test(await p.innerText('.say')), `${m} sans rien jouer, pas d'étoile`);
      const q = await p.evaluate(async () => { const { question } = await import('./js/improvise.js'); return [3, 4].flatMap((beats) => Array.from({ length: 60 }, (_, n) => question({ beats, home: 9, pads: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79] }, n)).map((l) => l.every((x) => x.m && x.at < beats * 2) && l.at(-1).m % 12 !== 9)).every(Boolean); }); ok(q, `${m} chaque question tient en deux mesures et reste en suspens`);
      await p.context().close();
    })(), (async () => {
      const p = await open(mode, kid ? undefined : { width: 740, height: 360 }), hit = (x) => p.dispatchEvent(`.ipad[data-midi="${x}"]`, 'pointerdown'), home = kid ? 72 : 69, other = kid ? 64 : 62;
      await p.goto(`${U}#improviser/question`); await p.waitForSelector('.ipad'); await clean(p, `${m}-question`); if (kid) await p.click('.seg >> text=La fête'); await p.click('.go');
      for (let r = 0; r < 4; r++) { await p.waitForSelector('.ipad.demo'); await p.waitForSelector('.atoi'); if (!r) await clean(p, `${m}-a-toi`); await hit(other); await p.waitForTimeout(500); await hit(home); if (r < 3) await p.waitForFunction(() => !document.querySelector('.atoi')); }
      await p.waitForSelector('.say .stars'); const s = await best(p, `${mode}/improviser/question`); ok(s === 3, `${m} quatre réponses posées : ${s} étoiles`); await p.context().close();
    })());
    if (!kid) jobs.push((async () => {
      const p = await open(mode); await p.goto(`${U}#lecture/fa`); await p.waitForSelector('.names');
      // La note est lue sur l'image : ligne du bas = sol, une position = 6 unités.
      for (let q = 0; q < 10; q++) { const pc = await p.evaluate(() => { const y = Number(document.querySelector('.staff ellipse').getAttribute('cy')), up = Math.round((90 - y) / 6); return [7, 9, 11, 0, 2, 4, 5][((up % 7) + 7) % 7]; }); if (!q) await clean(p, 'cle-de-fa'); await p.click(`.names [data-pc="${pc}"]`); ok(await p.$(`.right[data-pc="${pc}"]`), `clé de fa, note ${q + 1}`); if (q < 9) await p.waitForFunction((q) => document.querySelectorAll('.dots .past').length === q + 1, q); }
      await p.waitForSelector('.end'); ok(await best(p, 'adulte/lecture/fa') === 3, 'clé de fa sans faute');
      await p.goto(`${U}#lecture/armures`); await p.waitForSelector('.choice'); const seen = new Set();
      for (let q = 0; q < 10; q++) { const [n, first] = await p.evaluate(() => { const l = document.querySelector('.staff svg').getAttribute('aria-label').match(/(\d) (dièse|bémol)/); return [l ? (l[2] === 'dièse' ? 1 : -1) * l[1] : 0, document.querySelector('.staff svg').innerHTML.length]; }); seen.add(n); const name = { '-4': 'la♭', '-3': 'mi♭', '-2': 'si♭', '-1': 'fa', 0: 'do', 1: 'sol', 2: 'ré', 3: 'la', 4: 'mi' }[n]; if (q === 1) await clean(p, 'armures'); await p.click(`.choice >> text="${name}"`); ok(await p.$(`.choice.right >> text="${name}"`) && first, `${n} à la clé : ${name}`); if (q < 9) await p.waitForFunction((q) => document.querySelectorAll('.dots .past').length === q + 1, q); }
      ok(seen.size === 9, 'les neuf armures sont passées');
      await p.goto(`${U}#oreille/gammes2`); await p.waitForSelector('.choice'); await clean(p, 'quatre-gammes'); ok(await p.$$eval('.choice', (e) => e.length) === 4, 'quatre gammes'); await p.context().close();
    })());
  }
  (await Promise.allSettled(jobs)).forEach((r) => { if (r.status === 'rejected') ok(false, r.reason.message.split('\n').slice(0, 4).join(' ')); });
  await b.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
})();
