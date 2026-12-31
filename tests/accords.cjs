// Les accords : le chemin, la suite, les émotions. Lancer : node tests/accords.cjs [kid|adult]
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
    const clean = async (t) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .choice, .slot, .palette button, .seg button, .range')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre ${t}`); await p.screenshot({ path: path.join(__dirname, 'captures', `acc-${m}-${w}-${t}.png`), fullPage: true }); };
    const loudest = async (ms) => { let top = 0; for (const t = Date.now(); Date.now() - t < ms;) { top = Math.max(top, await p.evaluate(() => window.loud())); await p.waitForTimeout(30); } return top; };
    const silent = async (t) => { await p.waitForTimeout(1900); ok(await loudest(150) < 0.002, `${n} silence ${t}`); };
    const profile = () => p.evaluate((K) => JSON.parse(localStorage[K]).profils?.[0], KEY);
    const text = (t) => p.click(`#app >> text="${t}"`);
    // Répond aux quatre questions ; wrong : numéros des questions à rater.
    const answer = async (id, wrong = []) => {
      for (let q = 0; q < 4; q++) {
        const but = await p.getAttribute('.acc', 'data-but');
        ok(await loudest(900) > 0.01, `${n} ${id} question ${q + 1} : ${but} sonne`);
        await p.click(wrong.includes(q) ? `.choice:not([data-id=${but}])` : `.choice[data-id=${but}]`);
        ok(await p.$(`.choice.right[data-id=${but}]`), `${n} ${id} la bonne réponse est montrée`);
        if (!q) await clean(`${id}-reponse`);
        await p.click('.feedback .btn');
      }
    };

    await p.goto(U + '#jouer'); await p.click('.t-accords'); await p.waitForSelector('.level'); await clean('menu');
    await p.click('.level >> nth=0');
    const best = async (id) => (await profile())?.best[`${kid ? 'enfant' : 'adulte'}/accords/${id}`];
    const put = (i) => p.click(`.palette [data-f=c${i}]`), slot = (i) => p.click(`.path [data-f=p${i}]`);
    const peak = async () => { const x = await p.evaluate(() => window.top1); ok(x < 0.99, `${n} pas de saturation, crête ${x.toFixed(2)}`); };
    if (kid) {
      const says = async (t) => { const x = await p.innerText('.say'); ok(x.includes(t), `${n} dit : ${x}`); };
      const over = () => p.waitForFunction(() => document.querySelector('.go').textContent === 'Suivre le chemin', 0, { timeout: 12000 });
      await p.waitForSelector('.path'); await clean('chemin-depart'); ok(await p.$('.go:disabled'), `${n} chemin incomplet, pas de départ`);
      ok((await p.$$('.friend')).length === 4, `${n} quatre amis après la maison`);
      await put(3); ok(await loudest(900) > 0.01, `${n} les deux accords sonnent`); await says('Après la balade'); await put(4); await put(4); await says('Le pressé attend');
      await text('Suivre le chemin'); await over(); ok(await best('chemin') === 1, `${n} sans rentrer, 1 étoile`);
      await slot(3); await put(0); await says('la musique se repose'); await clean('chemin-fini');
      await text('Suivre le chemin'); await p.waitForSelector('.slot.beats[data-f=p3]'); await peak(); await over(); ok(await best('chemin') === 3, `${n} rentré à la maison, 3 étoiles`);
      await p.reload(); await p.waitForSelector('.path'); await says('la musique se repose');
      await text('Suivre le chemin'); await p.waitForTimeout(400); await text('Arrêter'); await silent('après arrêt');
      await text('Suivre le chemin'); await p.waitForTimeout(400); await p.click('.bar a'); await p.waitForSelector('.level'); await silent('après retour');
      await p.click('.level >> nth=1'); await p.waitForSelector('.choice'); await answer('humeur', [1]); ok(await p.$('.end .stars[aria-label^="2"]'), `${n} une erreur, 2 étoiles`); await text('Recommencer'); await answer('humeur'); ok((await p.innerText('.toast')).includes('Magicien'), `${n} badge`);
    } else {
      const says = async (t) => { const x = (await p.innerText('.bond')).replace(/\n/g, ' '); ok(x.includes(t), `${n} explique : ${x}`); };
      await p.waitForSelector('.path'); await clean('suite-depart'); await says('Que jouer après Do');
      await put(5); ok(await loudest(900) > 0.01, `${n} l'enchaînement sonne`); await says('Do → La m : doux'); ok((await p.$$('.chips .both')).length === 4, `${n} deux notes communes montrées`); await clean('suite-doux');
      await slot(3); await says('Case précédente vide'); await slot(2); await put(7); await says('La m → Mi 7 : couleur'); await says('sol♯'); await slot(3); await put(5); await says('Mi 7 → La m : attiré');
      await text('Écouter en boucle'); await p.waitForSelector('.slot.beats[data-f=p3]', { timeout: 12000 }); await peak(); await p.waitForSelector('.slot.beats[data-f=p0]', { timeout: 6000 }); ok(await best('suite') === 2, `${n} suite écoutée avec un passage risqué, 2 étoiles`);
      await slot(2); await put(3); await slot(3); await put(4); await says('Fa → Sol : tension'); await p.waitForTimeout(300); ok(await p.$('.slot.beats'), `${n} la boucle continue pendant les changements`); await text('Arrêter'); await silent('après arrêt');
      await p.click('.tonality button >> text=Fa'); await says('Si♭ → Do'); await p.click('.moods button >> text=Tendre'); await says('Tendre.'); ok(await loudest(900) > 0.01, `${n} l'émotion s'écoute`); ok((await p.innerText('.path')).replace(/\n/g, ' ').includes('Si♭ m iv'), `${n} suite transposée`); await clean('suite-tendre');
      await p.reload(); await p.waitForSelector('.path'); ok((await p.innerText('.path')).includes('Si♭ m'), `${n} suite et tonalité gardées`);
      await p.evaluate(async () => { const { save } = await import('./js/store.js'); save({ names: 'en' }); }); await p.click('.path [data-f=p2]'); ok((await p.innerText('.path')).includes('B♭m'), `${n} noms anglais`);
      await p.click('.bar a'); await p.click('.level >> nth=1'); await p.waitForSelector('.choice'); await answer('reconnaitre'); ok(await p.$('.end .stars[aria-label^="3"]'), `${n} sans faute, 3 étoiles`); ok((await p.innerText('.toast')).includes('Oreille harmonique'), `${n} badge`);
    }
    await c.close();
  })));
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
