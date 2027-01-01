// Suit chaque leçon jusqu'à son exercice, et vérifie les liens « Rappel ». Lancer : node tests/lecons.cjs [kid|adult]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`;
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const shots = path.join(__dirname, 'captures');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const m of ['kid', 'adult'].filter((x) => !process.argv[2] || x === process.argv[2])) {
    const mode = m === 'kid' ? 'enfant' : 'adulte';
    const open = async (hash, w = 360, h = 700) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }); await c.addInitScript((x) => { if (!localStorage.length) localStorage['ecole-de-musique:v1'] = JSON.stringify({ mode: x, voice: false, calibrated: true }); }, mode); const p = await c.newPage(); p.on('pageerror', (e) => ok(false, `${hash} erreur ${e.message}`)); await p.goto(U + hash); return p; };
    const p0 = await open('#lecons');
    const ids = await p0.evaluate(async (x) => (await import('./js/lessons.js')).LESSONS[x].flatMap(([, l]) => l.map((i) => i.id)), mode);
    await Promise.all([0, 1, 2, 3].map(async (k) => {
      for (const id of ids.filter((_, i) => i % 4 === k && (!process.argv[3] || i % 3 === Number(process.argv[3]) - 1))) {
        const p = await open(`#lecons/${id}`);
        let step = 0, guard = 0, n = -1;
        while (!(await p.$('a.go')) && guard++ < 500) {
          const cur = await p.$$eval('.dots .past', (x) => x.length);
          if (cur !== n) { n = cur; await p.waitForTimeout(120); await p.screenshot({ path: `${shots}/lecon-${id}-${step++}.png`, fullPage: true }); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText)), `${id} étape ${step}`); if (await p.$('.key.mark')) ok(await p.$$eval('.key.mark', (k) => { const a = document.createElement('i'); a.style.color = 'var(--accent)'; document.body.append(a); const c = getComputedStyle(a).color; a.remove(); return k.every((x) => getComputedStyle(x).backgroundColor === c); }), `${id} touches marquées visibles`);
            ok(await p.$$eval('.choice, .card, .btn', (e) => e.every((x) => x.scrollWidth <= x.clientWidth + 1)), `${id} textes dans leurs boutons`); }
          const did = await p.evaluate(() => {
            const q = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
            const down = (e) => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
            if (q('.go')) { q('.go').click(); return 1; }
            const c = q('.card:not(.heard)'); if (c) { c.click(); return 1; }
            if (q('.feedback .btn')) { q('.feedback .btn').click(); return 1; }
            const ch = q('.choices .choice:not(:disabled)'); if (ch) { ch.click(); return 1; }
            if (q('.breath:not(:disabled)')) { q('.breath').click(); return 0; }
            if (q('.stair')) { all('.stair').forEach(down); return 1; }
            const sl = q('.par input:not(.seen)'); if (sl) { sl.classList.add('seen'); sl.value = 0.5; sl.dispatchEvent(new Event('input', { bubbles: true })); sl.dispatchEvent(new Event('change', { bubbles: true })); return 1; }
            if (q('.waves')) { q('.waves button:last-child').click(); return 1; }
            const ex = q('.explore .btn:not(.seen)'); if (ex) { ex.click(); return 1; }
            if (q('.step > .play')) { if (!q('.step > .play.lance')) { q('.step > .play').classList.add('lance'); q('.step > .play').click(); } return 0; }
            if (q('.names')) { all('.names .choice').forEach((x) => x.click()); return 1; }
            if (q('.tap')) {
              // Un robot frappe chaque note au moment où elle s'allume.
              if (q('.tap.ready')) down(q('.tap'));
              if (!window.robot) { window.robot = 1; let was = null; const f = () => { const l = q('.loop ellipse.lit, .loop rect.lit'); if (l && l !== was && q('.tap')) down(q('.tap')); was = l; requestAnimationFrame(f); }; f(); }
              return 0; }
            const on = q('.step .row .btn:not(.on)'); if (on) { on.click(); return 1; }
            const k = all('.key:not(.mark)'); if (k.length) { window.ki = ((window.ki || 0) + 1) % k.length; down(k[window.ki]); return 0; }
            return 0;
          });
          await p.waitForTimeout(did ? 40 : 130);
        }
        const link = await p.$('a.go');
        ok(link, `${id} terminée`);
        if (link) {
          const href = await link.getAttribute('href'); await link.click(); await p.waitForTimeout(350);
          ok(href.startsWith('#piano') ? await p.$('.roller') : await p.$('.rappel'), `${id} ouvre son exercice ${href}`);
          if (!href.startsWith('#piano')) { const back = await p.getAttribute('.rappel', 'href'); ok(ids.includes(back.split('/')[1]), `rappel de ${href} vers ${back}`); }
          await p.goto(U + '#lecons'); ok((await p.$$('text=Terminée')).length === 1, `${id} comptée dans la liste`);
        }
        await p.context().close();
      }
    }));
    // lecture : tous les niveaux
    await Promise.all((m === 'kid' ? ['couleurs', 'portee', 'premiere'] : ['cle', 'cle2', 'alterations', 'intervalles', 'partition']).map(async (l) => {
      const p = await open(`#lecture/${l}`); await p.waitForSelector('.staff'); await p.screenshot({ path: `${shots}/lecture-${l}.png` });
      for (let i = 0; i < 70 && !(await p.$('.end')); i++) { await p.evaluate(() => { const q = document.querySelector('.feedback .btn') || document.querySelector('.choice:not(:disabled)'); if (q) q.click(); else document.querySelector('.key')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }); await p.waitForTimeout(350); if (i === 0) await p.screenshot({ path: `${shots}/lecture-${l}-reponse.png` }); }
      ok(await p.$('.end'), `lecture ${l} terminée`);
    }));
  }
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})();
