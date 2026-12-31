// Composer : choix à l'oreille, écriture sur la portée. Lancer : node tests/composer.cjs [kid|adult]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  await Promise.all(['kid', 'adult'].filter((x) => !process.argv[2] || x === process.argv[2]).flatMap((m) => [[360, 700], [740, 360], [1280, 800]].map(async ([w, hh]) => {
    const kid = m === 'kid', n = `${m} ${w}`;
    const c = await b.newContext({ viewport: { width: w, height: hh }, serviceWorkers: 'block' });
    await c.addInitScript(({ KEY, mode }) => {
      if (!localStorage[KEY]) { localStorage[KEY] = JSON.stringify({ mode, voice: false, calibrated: true }); }
      sessionStorage.joueur = mode;
      // Écoute la sortie, pour vérifier qu'un son est bien émis puis s'arrête.
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode && !window.ear) { window.ear = this.context.createAnalyser(); connect.call(this, window.ear); } return connect.call(this, d, ...a); };
      window.loud = () => { const x = new Float32Array(2048); window.ear?.getFloatTimeDomainData(x); window.top1 = Math.max(window.top1 || 0, ...x.map(Math.abs)); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); };
    }, { KEY, mode: kid ? 'enfant' : 'adulte' });
    const p = await c.newPage();
    p.on('pageerror', (e) => ok(false, `${n} erreur ${e.message}`));
    const clean = async (t) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .level, .parts button, .pick button, .mesures button, .lengths button, .degrees button, .tools button, .seg button')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre ${t}`); await p.screenshot({ path: path.join(__dirname, 'captures', `compo-${m}-${w}-${t}.png`), fullPage: true }); };
    const loudest = async (ms) => { let top = 0; for (const t = Date.now(); Date.now() - t < ms;) { top = Math.max(top, await p.evaluate(() => window.loud())); await p.waitForTimeout(30); } return top; };
    const silent = async (t) => { await p.waitForTimeout(1900); ok(await loudest(150) < 0.002, `${n} silence ${t}`); };
    const profile = () => p.evaluate((K) => JSON.parse(localStorage[K]).profils?.[0], KEY);
    const text = (t) => p.click(`#app >> text="${t}"`);
    const best = async (id) => (await profile())?.best[`${kid ? 'enfant' : 'adulte'}/composer/${id}`];
    const peak = async () => { const x = await p.evaluate(() => window.top1); ok(x < 0.99, `${n} pas de saturation, crête ${x.toFixed(2)}`); };
    const kept = async () => (await profile()).melodies;

    await p.goto(U + '#jouer'); await p.click('.t-composer'); await p.waitForSelector('.compo .btn.main'); await clean('menu');
    await p.click('.compo .btn.main');
    if (kid) {
      const card = (i) => p.click(`.pick [data-f=o${i}]`), says = async (t) => { const x = await p.innerText('.say'); ok(x.includes(t), `${n} dit : ${x}`); };
      const over = () => p.waitForFunction(() => document.querySelector('.go').textContent === 'Écouter ma chanson', 0, { timeout: 15000 });
      const invent = async (...list) => { for (const i of list) { await card(i); await p.click('.go'); } await p.waitForSelector('.air'); };
      await p.waitForSelector('.pick'); ok(await p.$('.go:disabled'), `${n} rien à garder avant d'écouter`); await clean('debut');
      await card(0); ok(await loudest(900) > 0.01, `${n} le début sonne`); ok(await p.$('.pick .lit'), `${n} la note jouée est entourée`);
      await text('Écouter d’autres débuts'); await silent('après d’autres débuts'); await card(2); await p.click('.go'); ok((await p.innerText('h1')) === 'Choix 2 sur 3', `${n} deuxième choix`);
      await card(1); await says('plus haut'); await p.waitForSelector('.parts > :nth-child(1) .lit'); await p.waitForSelector('.parts > :nth-child(2) .lit', { timeout: 6000 }); ok(true, `${n} on entend l'enchaînement`); await clean('suite'); await p.click('.go');
      await card(2); await says('mystérieuse'); ok((await p.innerText('.parts > :nth-child(3)')).includes('Fa'), `${n} accords de la fin ouverte`); await card(0); await clean('fin'); await p.click('.go');
      await p.waitForSelector('.air .lit'); await clean('chanson'); await peak(); await over(); ok(await best('chanson') === 1, `${n} première chanson, 1 étoile`);
      await p.reload(); await p.waitForSelector('.air'); ok((await kept()).length === 1 && (await p.innerText('h1')) === 'Chanson 1', `${n} chanson gardée`);
      await p.click('.parts > :nth-child(2)'); await card(2); await p.click('.go'); await p.waitForSelector('.air'); ok((await kept()).length === 1 && JSON.stringify((await kept())[0].p.suite) !== 'null', `${n} un morceau changé, pas de doublon`);
      await p.click('.seg [data-f=violon]'); ok(await loudest(900) > 0.01, `${n} le violon sonne`); await text('Arrêter'); await silent('après arrêt');
      await text('Une autre chanson'); await p.waitForSelector('.pick'); await invent(1, 0, 1); await text('Une autre chanson'); await p.waitForSelector('.pick'); await invent(0, 2, 0);
      await over(); ok(await best('chanson') === 3, `${n} trois chansons, 3 étoiles`); ok((await p.innerText('.toast')).includes('Compositeur'), `${n} badge`);
      await text('Écouter ma chanson'); await p.waitForTimeout(400); await p.click('.bar a'); await p.waitForSelector('.level'); await silent('après retour'); ok((await p.$$('.level')).length === 3, `${n} trois chansons dans la liste`); await clean('liste');
      await p.click('.level >> nth=0'); await text('Supprimer'); await text('Confirmer la suppression'); await p.waitForSelector('.level'); ok((await kept()).length === 2, `${n} chanson supprimée`);
    } else {
      const D = (d) => p.click(`.lengths [data-f=d${d}]`), N = (x) => p.click(`.degrees [data-f=n${x}]`), bar = (i) => p.click(`.mesures [data-f=m${i}]`), tool = (x) => p.click(`.tools [data-f=${x}]`);
      const says = async (t) => { const x = await p.innerText('.tell'); ok(x.includes(t), `${n} dit : ${x}`); };
      const over = () => p.waitForFunction(() => document.querySelector('[data-f=go]').textContent === 'Tout écouter', 0, { timeout: 30000 });
      const notes = async (i) => (await kept())[0].bars[i].n.map((x) => `${x.d}:${x.h}`).join(' ');
      await p.waitForSelector('.duo'); await clean('depart'); await says('il reste 4 temps'); ok((await p.innerText('.duo')).includes('do mi sol') && (await p.$$('.degrees .fit')).length === 4, `${n} l'accord et ses notes sont montrés`);
      await N(2); ok(await loudest(500) > 0.01, `${n} la note sonne`); await says('il reste 3 temps'); await D(2); await N(3); await D(1); await N(4); await N(5); await says('il reste 2 temps'); await D(8); await N(null); await says('Mesure 2'); ok(await notes(0) === '4:2 2:3 1:4 1:5 8:null', `${n} noire, croche, doubles, silence`);
      await D(4); await p.click('.lengths [data-f=dot]'); await N(4); ok(await p.$('.lengths [data-f=d4][aria-pressed=true]') && await p.$('.lengths [data-f=dot][aria-pressed=true]'), `${n} noire pointée`); await N(5); await says('il reste 1 temps'); await N(6); await says('Mesure 3'); ok(await notes(1) === '6:4 6:5 4:6', `${n} la durée s'adapte à la place`); await tool('undo'); ok(await notes(1) === '6:4 6:5', `${n} annuler`); await tool('copy');
      ok(await notes(1) === await notes(0), `${n} mesure recopiée`); await bar(1); await p.click('.hits [data-b="1"][data-n="1"]'); await says('Note choisie'); await N(7); ok((await notes(1)).includes('2:7'), `${n} hauteur changée`); await D(1); ok((await notes(1)).includes('1:7'), `${n} durée changée`); await clean('choisie'); await tool('del'); ok((await kept())[0].bars[1].n.length === 4, `${n} note supprimée`);
      await p.click('.seg [data-f=a4]'); ok(await loudest(500) > 0.01, `${n} l'accord sonne`); ok((await p.innerText('.duo')).includes('sol si ré'), `${n} accord changé sur la portée`);
      await p.click('[data-f=one]'); await p.waitForSelector('.duo .lit'); await p.click('[data-f=go]'); await silent('après arrêt');
      // Un thème entier : le motif répété, puis la tonique.
      await p.evaluate(async () => { const { state, save } = await import('./js/store.js'); const m = structuredClone(state.melodies[0]); m.bars = [0, 5, 3, 4, 0, 5, 4, 0].map((c, i) => ({ c, n: i === 7 ? [{ d: 16, h: 0 }] : [[6, 2, 8], [6, 2, 4, 4]][i % 2].map((d) => ({ d, h: [2, 5, 3, 4, 2, 5, 4][i] })) })); save({ melodies: [m] }); });
      await p.reload(); await p.waitForSelector('.duo'); await says('se tient'); ok((await p.innerText('h1')) === 'Mélodie 1', `${n} mélodie gardée`); await clean('theme');
      await p.click('[data-f=go]'); await p.waitForSelector('.mesures [data-f=m2][aria-pressed=true]', { timeout: 12000 }); ok(await p.$('.duo [data-bar="2"]'), `${n} la portée suit`); await clean('ecoute'); await loudest(2500); await over(); await peak(); ok(await best('theme') === 3, `${n} thème complet, 3 étoiles`); ok((await p.innerText('.toast')).includes('Mélodiste'), `${n} badge`);
      await p.evaluate(async () => { const { save } = await import('./js/store.js'); save({ names: 'en' }); }); await bar(1); ok((await p.innerText('.duo')).includes('Am') && (await p.innerText('.duo')).includes('A C E'), `${n} noms anglais`);
      await p.click('[data-f=go]'); await p.waitForTimeout(400); await p.click('.bar a'); await p.waitForSelector('.level'); await silent('après retour'); await clean('liste'); await p.click('.level'); await text('Supprimer cette mélodie'); await text('Confirmer la suppression'); await p.waitForSelector('.compo .btn.main'); ok(!(await kept()).length, `${n} mélodie supprimée`);
    }
    await c.close();
  })));
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
