// Piano : catalogue, pas à pas sur tous les morceaux, jeu en rythme par un robot, jeu libre. Lancer : node tests/piano.cjs [kid|adult]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = async (m, w, h, extra = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 1000, serviceWorkers: 'block' });
    await c.addInitScript(({ KEY, mode, extra }) => {
      if (!localStorage[KEY]) localStorage[KEY] = JSON.stringify({ mode, voice: false, calibrated: true, ...extra });
      sessionStorage.joueur = mode;
      const send = (el, type, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: el.getBoundingClientRect().x + 6, clientY: el.getBoundingClientRect().bottom - 6 }));
      window.hit = (midi, ms = 80) => { const el = document.querySelector(`.key[data-midi="${midi}"]`), id = Math.floor(Math.random() * 1e6) + 2; if (!el) return false; send(el, 'pointerdown', id); setTimeout(() => send(el, 'pointerup', id), ms); return true; };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode && !window.ear) { window.ear = this.context.createAnalyser(); connect.call(this, window.ear); } return connect.call(this, d, ...a); };
      window.loud = () => { const x = new Float32Array(2048); window.ear?.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); };
    }, { KEY, mode: m === 'kid' ? 'enfant' : 'adulte', extra });
    const p = await c.newPage();
    p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => ok(false, `${m} ${w} erreur ${e.message}`));
    return p;
  };
  const shot = (p, n) => p.screenshot({ path: path.join(__dirname, 'captures', `piano-${n}.png`) });
  const loudest = async (p, ms) => { let top = 0; for (const t = Date.now(); Date.now() - t < ms;) { top = Math.max(top, await p.evaluate(() => window.loud())); await p.waitForTimeout(30); } return top; };
  // Tout tient dans l'écran, et le clavier reste visible.
  const fits = (p) => p.evaluate(() => { const k = document.querySelector('.keyboard')?.getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth + 1 && !/\b(undefined|null|NaN)\b/.test(document.body.innerText) && (!k || k.bottom <= innerHeight + 1) && [...document.querySelectorAll('.btn, .seg button, .aid, .say')].filter((x) => x.offsetParent).every((x) => x.scrollWidth <= x.clientWidth + 1); });
  const profile = (p) => p.evaluate((K) => JSON.parse(localStorage[K]).profils?.[0], KEY);
  // Un robot joue chaque note quand elle atteint la barre, avec les retards demandés en ms (null : note oubliée).
  const robot = async (p, id, phrase, delays) => {
    await p.evaluate(async ({ id, phrase, delays }) => {
      const { SONGS } = await import('./js/songs.js');
      const all = Object.values(SONGS).flat().filter((x) => x.id === id);
      const song = all.find((x) => document.querySelectorAll('.roll .n').length === x.notes.filter((n) => !n.rest).length);
      const [a, e] = song.phrases[phrase], list = song.notes.filter((n) => !n.rest && n.at >= a - 0.01 && n.at < e - 0.01);
      let i = 0, last = -99;
      const f = () => {
        const m = /translate\((-?[\d.]+)/.exec(document.querySelector('.roll')?.getAttribute('transform') || '');
        if (!m || i >= list.length) return;
        const pos = (104 - Number(m[1])) / (song.px || 64);
        if (pos < a) last = pos;
        // On attend le vrai départ : la partition est passée avant la première note.
        if (last > -99) while (i < list.length && pos >= list[i].at) { const n = list[i], d = delays[i % delays.length]; if (d !== null) setTimeout(() => window.hit(n.m, 60), d); i++; }
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, { id, phrase, delays });
  };
  const jobs = [];
  for (const m of ['kid', 'adult'].filter((x) => !process.argv[2] || x === process.argv[2])) {
    const kid = m === 'kid', mode = kid ? 'enfant' : 'adulte';
    // Tous les morceaux, note par note, à trois tailles d'écran.
    for (const [w, h] of [[360, 640], [740, 360], [1280, 800]]) jobs.push((async () => {
      const p = await page(m, w, h), n = `${m} ${w}`;
      await p.goto(`${U}#piano`); await p.waitForSelector('.piece');
      const ids = await p.$$eval('.piece .open', (e) => e.map((x) => x.hash.split('/')[1]));
      ok(ids.length === (kid ? 8 : 10), `${n} : ${ids.length} morceaux`); ok(await fits(p), `${n} catalogue sans débordement`); await shot(p, `${m}-${w}-liste`);
      for (const id of ids) {
        await p.goto(`${U}#piano/${id}`); await p.waitForSelector('.key.next');
        const good = await fits(p); if (!good) console.log(await p.evaluate(() => [innerHeight, document.querySelector('.keyboard').getBoundingClientRect().bottom, document.documentElement.scrollWidth, ...[...document.querySelectorAll('.btn, .seg button, .aid, .say')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.innerText)].join(' '))); if (!good) await shot(p, `${m}-${w}-${id}-debord`);
        ok(good, `${n} ${id} tient dans l'écran`);
        if (id === ids[2]) await shot(p, `${m}-${w}-pas`);
        const [k, want] = await p.evaluate(async ({ id, mode }) => {
          const { SONGS } = await import('./js/songs.js'), s = SONGS[mode].find((x) => x.id === id), [a, e] = s.phrases[0];
          let k = 0; for (let q; k < 90 && (q = document.querySelector('.key.next')); k++) window.hit(q.dataset.midi, 0);
          return [k, s.notes.filter((x) => !x.rest && x.at >= a - 0.01 && x.at < e - 0.01).length];
        }, { id, mode });
        ok(k === want && await p.$('.acts >> text=En rythme'), `${n} ${id} : pas à pas terminé en ${k} notes`);
      }
      await p.goto(`${U}#piano/libre`); await p.waitForSelector('.key'); await p.evaluate(() => window.hit(60, 200)); ok(await p.$('.key.down') && await loudest(p, 400) > 0.005, `${n} jeu libre sonne`); ok(await fits(p), `${n} jeu libre sans débordement`);
      await p.context().close();
    })());
    // Écoute, fausse note, réglages, puis bien joué : trois étoiles.
    jobs.push((async () => {
      const p = await page(m, 390, 844), id = 'jacques';
      await p.goto(`${U}#piano/${id}`); await p.waitForSelector('.key.next');
      const note = Number(await p.getAttribute('.key.next', 'data-midi'));
      await p.evaluate((x) => window.hit(x, 400), note === 60 ? 62 : 60); ok(await p.$('.key.bad') && await p.$(`.key.next[data-midi="${note}"]`), `${m} une fausse note est signalée, la partition attend`);
      await p.click('.modes >> text=Écouter'); await p.waitForSelector('.key.demo'); ok(await loudest(p, 500) > 0.005, `${m} l'écoute sonne et allume les touches`); await p.click('.acts >> text=Arrêter'); await p.waitForTimeout(1600); ok(await loudest(p, 200) < 0.003 && !await p.$('.key.demo'), `${m} l'arrêt coupe tout`);
      await p.click('.modes >> text=En rythme'); await p.click('.gear'); ok(await p.isVisible('.tempo') && await fits(p), `${m} vitesse et aides`); await shot(p, `${m}-reglages`); await p.click('.tempo >> text=Normal'); await p.click('.gear');
      await p.click('.acts .main'); await robot(p, id, 0, [0]); await p.waitForSelector('.say .cpt'); await shot(p, `${m}-compte`);
      await p.waitForSelector('.say .stars'); await shot(p, `${m}-juste`);
      const label = await p.getAttribute('.say .stars', 'aria-label'), total = await p.$$eval('.n.m0', (e) => e.length);
      ok(label.startsWith('3'), `${m} bien joué : ${label}, ${total} notes parfaites`);
      const pr = await profile(p); ok(pr.best[`${mode}/phrases/${id}/0`] === 3 && !pr.best[`${mode}/piano/${id}`], `${m} l'étoile de la phrase est gardée, le morceau attend les autres phrases`);
      ok(await p.$('.parts7 .ok'), `${m} phrase réussie marquée`);
      await p.click('.acts >> text=Phrase suivante'); ok(await p.getAttribute('.parts7 button >> nth=1', 'aria-pressed') === 'true', `${m} phrase suivante`);
      await p.context().close();
    })());
    // Mal joué : les quatre couleurs, moins d'étoiles, et la mesure à revoir pour l'adulte.
    jobs.push((async () => {
      const p = await page(m, 390, 844, { calibrated: false }), id = kid ? 'tabac' : 'green';
      const real = await p.goto(`${U}#piano`).then(() => p.$$eval('.piece .open', (e) => e.map((x) => x.hash.split('/')[1]))), pick = real.includes(id) ? id : real[1];
      await p.goto(`${U}#piano/${pick}`); await p.click('.modes >> text=En rythme'); await p.click('.acts .main');
      await p.waitForSelector('.calib'); ok(!await p.isVisible('.keyboard'), `${m} le retard du son est mesuré la première fois`);
      await p.evaluate(async (K) => { const { state, save } = await import('./js/store.js'); save({ calibrated: true, offset: 0 }); }, KEY); await p.goto(`${U}#piano`); await p.waitForSelector('.piece');
      await p.goto(`${U}#piano/${pick}`); await p.click('.modes >> text=En rythme'); await p.click('.acts .main'); await robot(p, pick, 0, kid ? [0, 90, 150, null] : [0, 70, 125, null]);
      await p.waitForSelector('.say .stars'); await shot(p, `${m}-mal`);
      const label = await p.getAttribute('.say .stars', 'aria-label'), seen = await p.evaluate(() => [0, 1, 2, 3].map((v) => document.querySelectorAll(`.n.m${v}`).length));
      ok(!label.startsWith('3') && seen.every(Boolean), `${m} mal joué : ${label}, couleurs ${seen}`);
      if (!kid) { await p.click('.acts >> text=Revoir la mesure'); await p.waitForSelector('.key.next'); const k = await p.evaluate(() => { let k = 0; for (let q; k < 20 && (q = document.querySelector('.key.next')); k++) window.hit(q.dataset.midi, 0); return k; }); ok(k > 0 && k < 9, `adult mesure à revoir : ${k} notes`); await p.click('.acts .main'); ok(await p.innerText('.acts .main') === 'Commencer', 'adult retour à la phrase en rythme'); }
      await p.context().close();
    })());
    // Toutes les phrases réussies : le morceau reçoit ses étoiles, une seule fois son titre.
    jobs.push((async () => {
      const id = 'jacques', p = await page(m, 390, 844), count = await p.goto(U).then(() => p.evaluate(async ({ id, mode }) => { const { state, save } = await import('./js/store.js'), { SONGS } = await import('./js/songs.js'); const s = SONGS[mode].find((x) => x.id === id); s.phrases.forEach((_, i) => { if (i) state.best[`${mode}/phrases/${id}/${i}`] = 3; }); save(); return s.phrases.length; }, { id, mode }));
      await p.goto(`${U}#piano/${id}`); await p.click('.modes >> text=En rythme'); await p.click('.acts .main'); await robot(p, id, 0, [0]); await p.waitForSelector('.say .stars');
      const pr = await profile(p); ok(pr.best[`${mode}/piano/${id}`] === 3, `${m} ${count} phrases réussies : trois étoiles au morceau`);
      await p.goto(`${U}#piano`); await p.waitForSelector('.piece'); ok((await p.$$eval('.piece .stars', (e) => e.map((x) => x.getAttribute('aria-label')))).some((x) => x.startsWith('3')), `${m} étoiles dans le catalogue`);
      await p.context().close();
    })());
  }
  (await Promise.allSettled(jobs)).forEach((r) => { if (r.status === 'rejected') ok(false, r.reason.message.split('\n').slice(0, 3).join(' ')); });
  await b.close(); srv.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
})();
