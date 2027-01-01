// Guitare, basse, clavier MIDI simulé, sons de l'atelier joués ailleurs. Lancer : node tests/cordes.cjs [kid|adult]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (m, size = { width: 360, height: 640 }, more = {}) => {
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block' });
    await c.addInitScript(({ KEY, m, more }) => {
      if (!localStorage[KEY]) localStorage[KEY] = JSON.stringify({ profils: [{ id: 'x', nom: 'Lou', mode: m, voice: false, ...more }], calibrated: true }); sessionStorage.joueur ||= 'x';
      // Un clavier MIDI simulé, accordé à la demande.
      const input = { name: 'Clavier de test', state: 'connected' }; window.midi = (note, v, at) => input.onmidimessage?.({ data: [v ? 0x90 : 0x80, note, v], timeStamp: at || performance.now() });
      navigator.requestMIDIAccess = async () => ({ inputs: new Map([['a', input]]) });
      const connect = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode && !window.ear) { window.ear = this.context.createAnalyser(); window.ear.fftSize = 8192; connect.call(this, window.ear); } return connect.call(this, d, ...a); };
      window.level = () => { const x = new Float32Array(2048); window.ear?.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); };
      window.power = (hz) => { const x = new Float32Array(8192), r = window.ear.context.sampleRate; window.ear.getFloatTimeDomainData(x); let p = 0, q = 0; x.forEach((v, i) => { p += v * Math.cos(2 * Math.PI * hz * i / r); q += v * Math.sin(2 * Math.PI * hz * i / r); }); return Math.hypot(p, q) / 8192; };
      window.down = (el) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, clientX: el.getBoundingClientRect().x + 10 }));
    }, { KEY, m, more });
    const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => ok(false, `${m} erreur ${e.message}`)); return p;
  };
  const clean = async (p, n) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .grilles button, .voie div, .accords button, .level')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre`); await p.screenshot({ path: path.join(__dirname, 'captures', `cordes-${n}.png`), fullPage: true }); };
  const best = (p, k) => p.evaluate(([K, k]) => JSON.parse(localStorage[K]).profils[0].best[k], [KEY, k]);
  const jobs = [];
  for (const m of ['kid', 'adult'].filter((x) => !process.argv[2] || x === process.argv[2])) {
    const kid = m === 'kid', mode = kid ? 'enfant' : 'adulte';
    for (const size of [{ width: 360, height: 640 }, { width: 740, height: 360 }]) jobs.push((async () => {
      const p = await open(mode, size), n = `${m}-${size.width}`; await p.goto(`${U}#guitare`); await p.waitForSelector('.level'); await clean(p, `${n}-menu`);
      await p.goto(`${U}#guitare/libre`); await p.waitForSelector('.gratte'); await p.evaluate(async () => (await import('./js/audio.js')).loadStrings()); await p.click(`.grilles button >> nth=${kid ? 1 : 7}`); await p.waitForTimeout(250);
      // Sol aigu de l'accord de sol : 392 Hz.
      ok(await p.evaluate(() => window.power(392) > 4 * window.power(370)), `${n} l'accord de sol sonne juste`); await clean(p, `${n}-libre`); await p.waitForTimeout(100);
      if (!kid) { await p.evaluate(() => window.down(document.querySelector('.case[data-s="5"][data-f="2"]'))); ok(/Votre propre/.test(await p.innerText('.say')), `${n} doigté libre`); }
      const box = await p.locator('.gratte').boundingBox(); await p.locator('.gratte').scrollIntoViewIfNeeded(); const g = await p.locator('.gratte').boundingBox(); await p.mouse.move(g.x + 5, g.y + 30); await p.mouse.down(); await p.mouse.move(g.x + g.width - 5, g.y + 30, { steps: 12 }); ok(await p.$$eval('.gratte i.sonne', (e) => e.length) >= (kid ? 3 : 6) && box, `${n} glisser fait sonner chaque corde`); await p.mouse.up();
      await p.goto(`${U}#basse/libre`); await p.waitForSelector('.neck.basse'); await p.evaluate(() => window.down(document.querySelector('.case[data-s="1"][data-f="0"]'))); ok(await p.innerText('.say') === 'la', `${n} basse : la à vide`); await clean(p, `${n}-basse`);
      // Le retour visuel de la suite, sans jouer.
      await p.goto(`${U}#basse/suite1`); await p.waitForSelector('.voie'); await clean(p, `${n}-ligne`); await p.goto(`${U}#guitare/suite1`); await p.waitForSelector('.accords'); await clean(p, `${n}-suite`); await p.context().close();
    })());
    jobs.push((async () => {
      const p = await open(mode); await p.goto(`${U}#guitare/accords`); await p.waitForSelector('.gratte');
      for (let r = 0, end = false; !end; r++) { const t = await p.innerText('h2'); if (r === 1 || /mémoire/.test(t) && !p.seen) { await clean(p, `${m}-placer-${r}`); if (/mémoire/.test(t)) p.seen = 1; }
        await p.evaluate(async (t) => { const { CHORDS } = await import('./js/strings.js'); const nom = t.replace(', de mémoire', '').toLowerCase(), kid = document.body.classList.contains('enfant'); const c = Object.entries(CHORDS).find(([k, c]) => (k[0] === k[0].toLowerCase()) === kid && [nom, `${nom} majeur`].includes(c.nom))[1]; c.f.forEach((f, s) => { if (f) window.down(document.querySelector(`.case[data-s="${s}"][data-f="${f}"]`)); }); }, t);
        await p.waitForSelector('.gratte.pret'); await p.press('.gratte', 'Enter'); await p.waitForFunction((t) => document.querySelector('h2')?.textContent !== t, t); end = !!await p.$('.end'); }
      ok(await best(p, `${mode}/guitare/accords`) === 3, `${m} accords placés sans erreur : trois étoiles`);
      await p.goto(`${U}#basse/notes`); await p.waitForSelector('h2[data-but]'); await clean(p, `${m}-notes`);
      for (let q = 0; q < (kid ? 6 : 10); q++) { const miss = q === 0; await p.evaluate((miss) => { const but = Number(document.querySelector('h2').dataset.but), T = [28, 33, 38, 43]; const c = [...document.querySelectorAll('.case')].find((x) => ((T[x.dataset.s] + Number(x.dataset.f) - but) % 12 === 0) !== miss); window.down(c); if (miss) window.down([...document.querySelectorAll('.case')].find((x) => (T[x.dataset.s] + Number(x.dataset.f) - but) % 12 === 0)); }, miss); await p.waitForFunction((q) => document.querySelector('.end') || document.querySelectorAll('.dots .past').length === q + 1, q); }
      ok(await best(p, `${mode}/basse/notes`) === 2, `${m} notes de la basse : une erreur, deux étoiles`); await p.context().close();
    })());
    // Un robot joue chaque suite : juste, puis en retard avec des oublis.
    const suites = kid ? ['guitare/suite1', 'basse/suite1'] : ['guitare/suite1', 'guitare/suite2', 'basse/suite1', 'basse/suite2'];
    for (const id of suites) jobs.push((async () => {
      const p = await open(mode); await p.goto(`${U}#${id}`); await p.waitForSelector('.voie');
      await p.evaluate(async () => { const a = await import('./js/audio.js'); await a.loadStrings(); });
      const bad = id === 'guitare/suite1' && !kid;
      await p.evaluate((late) => { let last = -1, n = 0; const f = () => { const cs = [...document.querySelectorAll('.voie div')], i = cs.findIndex((c) => c.classList.contains('cur')); if (i >= 0 && i !== last && /\bcur\b/.test(cs[i].className)) { last = i; window.plan?.(i); } requestAnimationFrame(f); }; window.late = late; f(); return n; }, bad);
      // Le vrai temps vient de l'horloge audio : on relève la lumière de la case, allumée 0,3 temps après la précédente.
      await p.evaluate(({ id, bad }) => { const beat = 60 / { 'guitare/suite1': document.body.classList.contains('enfant') ? 66 : 72, 'guitare/suite2': 76, 'basse/suite1': document.body.classList.contains('enfant') ? 66 : 84, 'basse/suite2': 88 }[id], step = id === 'guitare/suite1' ? 4 : id === 'basse/suite2' ? 1 : 2; window.plan = (i) => { const wait = (i ? (step - 0.3) : 4) * beat * 1000, el = () => document.querySelector('.accords .vise, .case.cible'); if (bad && i % 3 === 2) return; setTimeout(() => { const e = el(); if (e) window.down(e); }, wait + (bad ? [0, 130][i % 2] : 0)); }; }, { id, bad });
      await p.click('.go'); await p.waitForTimeout(2500); await clean(p, `${m}-${id.replace('/', '-')}-joue`); await p.waitForSelector('.say .stars', { timeout: 60000 });
      const s = await best(p, `${mode}/${id}`) || 0, marks = await p.evaluate(() => [0, 1, 2, 3].map((v) => document.querySelectorAll(`.voie .m${v}`).length)); ok(bad ? s < 3 && marks[3] > 0 : s === 3, `${m} ${id} ${bad ? 'mal joué' : 'bien joué'} : ${s} étoiles, ${marks}`); await clean(p, `${m}-${id.replace('/', '-')}-fin`); await p.context().close();
    })());
    // Clavier MIDI : nuances, morceaux, improvisation. Puis les sons de l'atelier.
    jobs.push((async () => {
      const sons = kid ? [{ h: 0.5, p: 0.5, t: 0.2 }] : [{ nom: 'Brume', onde: 2, filtre: 0.6, reso: 0.2, att: 0.05, main: 0.7, rel: 0.3, vib: 0, echo: 0 }], p = await open(mode, { width: 390, height: 844 }, { sons });
      await p.goto(`${U}#piano`); await p.click('text=Brancher un clavier'); await p.waitForSelector('text=Clavier de test'); ok(!await p.isVisible('text=Brancher un clavier'), `${m} clavier MIDI reconnu`); await p.locator('.midi').scrollIntoViewIfNeeded(); await clean(p, `${m}-midi`);
      await p.evaluate(() => { location.hash = 'piano/jacques'; }); await p.waitForSelector('.key.next'); await p.evaluate(async () => (await import('./js/audio.js')).loadPiano());
      const force = async (v) => { const k = Number(await p.getAttribute('.key.next', 'data-midi')); await p.evaluate(([k, v]) => window.midi(k, v), [k, v]); let top = 0; for (let i = 0; i < 8; i++) { top = Math.max(top, await p.evaluate(() => window.level())); await p.waitForTimeout(25); } await p.evaluate((k) => window.midi(k, 0), k); await p.waitForTimeout(700); return top; };
      const soft = await force(20), loud = await force(120); ok(loud > 2 * soft && await p.$$eval('.n.m0', (e) => e.length) === 2, `${m} le clavier MIDI joue le morceau, doux ${soft.toFixed(3)} et fort ${loud.toFixed(3)}`); ok(!await p.$('.key.down'), `${m} touches relâchées`);
      await p.evaluate(() => { location.hash = 'improviser/libre'; }); await p.waitForSelector('.ipad'); ok((await p.$$eval('.monson option', (e) => e.map((x) => x.textContent))).includes(kid ? 'Créature 1' : 'Brume'), `${m} son de l'atelier proposé`); await p.selectOption('.monson select', 'son0'); await p.waitForTimeout(800); await p.evaluate(() => window.midi(69, 100)); await p.waitForSelector('.ipad.hit'); { let top = 0; for (let i = 0; i < 20; i++) { top = Math.max(top, await p.evaluate(() => window.level())); await p.waitForTimeout(20); } ok(top > 0.01, `${m} il joue l'improvisation, ${top.toFixed(4)}`); } await clean(p, `${m}-impro-son`);
      await p.evaluate((h) => { location.hash = h; }, kid ? 'arrangement/train' : 'arrangement/chanson'); await p.waitForSelector('.monson select'); await p.selectOption('.monson select', 'son0'); await p.click('.go'); await p.waitForTimeout(1500); ok(await p.evaluate(() => window.level()) > 0.003, `${m} arrangement avec le son de l'atelier`); await clean(p, `${m}-arrangement-son`); await p.click('.go'); ok(await p.evaluate((K) => Object.values(JSON.parse(localStorage[K]).profils[0].arrangement)[0].solo, KEY) === 'son0', `${m} choix gardé`);
      if (!kid) { await p.evaluate(() => { location.hash = 'orchestre/melodie'; }); await p.click('.range[data-k="son0"]'); ok(await p.getAttribute('.range[data-k="son0"]', 'aria-pressed') === 'true', 'le son entre dans l’orchestre'); await p.click('.go'); await p.waitForTimeout(900); ok(await p.evaluate(() => window.level()) > 0.003, 'et il joue'); await clean(p, 'adult-orchestre-son');
        await p.evaluate(async () => { const { save } = await import('./js/store.js'); save({ sons: [] }); location.hash = 'jouer'; }); await p.waitForSelector('.tiles'); await p.evaluate(() => { location.hash = 'orchestre/melodie'; }); await p.waitForSelector('.range'); ok(!await p.$('.range[data-k="son0"]'), 'son effacé : il quitte l’orchestre sans erreur'); }
      await p.context().close();
    })());
  }
  (await Promise.allSettled(jobs)).forEach((r) => { if (r.status === 'rejected') ok(false, r.reason.message.split('\n').slice(0, 4).join(' ')); });
  await b.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
})();
