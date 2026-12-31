// L'arrangement : le train, la grille, les comparaisons. Lancer : node tests/arrangement.cjs [kid|adult]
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
    const clean = async (t) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .choice, body .crew button, .sec, .seg button, .range')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre ${t}`); await p.screenshot({ path: path.join(__dirname, 'captures', `arr-${m}-${w}-${t}.png`), fullPage: true }); };
    const loudest = async (ms) => { let top = 0; for (const t = Date.now(); Date.now() - t < ms;) { top = Math.max(top, await p.evaluate(() => window.loud())); await p.waitForTimeout(30); } return top; };
    const silent = async (t) => { await p.waitForTimeout(1900); ok(await loudest(150) < 0.002, `${n} silence ${t}`); };
    const profile = () => p.evaluate((K) => JSON.parse(localStorage[K]).profils?.[0], KEY);
    const text = (t) => p.click(`#app >> text="${t}"`);
    // Répond aux quatre questions ; wrong : numéros des questions à rater.
    const answer = async (id, wrong = []) => {
      for (let q = 0; q < 4; q++) {
        const but = await p.getAttribute('.arr', 'data-but');
        ok(await loudest(900) > 0.01, `${n} ${id} question ${q + 1} : ${but} sonne`);
        await p.click(wrong.includes(q) ? `.choice:not([data-id=${but}])` : `.choice[data-id=${but}]`);
        ok(await p.$(`.choice.right[data-id=${but}]`), `${n} ${id} la bonne réponse est montrée`);
        if (!q) await clean(`${id}-reponse`);
        await p.click('.feedback .btn');
      }
    };

    await p.goto(U + '#jouer'); await p.click('.t-arrangement'); await p.waitForSelector('.level'); await clean('menu');
    await p.click('.level >> nth=0');
    const best = async (id) => (await profile())?.best[`${kid ? 'enfant' : 'adulte'}/arrangement/${id}`];
    const over = () => p.waitForFunction((t) => document.querySelector('.go').textContent === t, kid ? 'Faire partir le train' : 'Écouter la chanson', { timeout: 15000 });
    const peak = async () => { const x = await p.evaluate(() => window.top1); ok(x < 0.99, `${n} pas de saturation, crête ${x.toFixed(2)}`); };
    if (kid) {
      await p.waitForSelector('.train'); await clean('train-depart');
      const crew = (k) => p.click(`.crew [data-f=${k}]`), wagon = (i) => p.click(`.train [data-f=w${i}]`), says = async (t) => ok((await p.innerText('.say')).includes(t), `${n} dit : ${t}`);
      await says('Tous les wagons sont pareils');
      for (const k of ['voix', 'nappe', 'piano', 'basse', 'bat']) { await crew('mel'); await crew(k); ok(await loudest(1100) > 0.004, `${n} ${k} joue`); await crew(k); await crew('mel'); }
      for (const k of ['voix', 'nappe', 'piano', 'basse', 'bat']) await crew(k);
      await loudest(1500); await peak(); await says('Et si ses musiciens changeaient aussi');
      await text('Arrêter le train'); await silent('après arrêt');
      await wagon(2); ok((await p.innerText('.arr h2')).includes('wagon 3'), `${n} wagon choisi`); await crew('nappe'); await says('Bravo'); await clean('train-surprise');
      await wagon(3); await p.waitForSelector('.train .rolls[data-f=w3]'); await over(); ok(await best('train') === 3, `${n} arrivée du train, 3 étoiles`); ok((await p.innerText('.toast')).includes('Chef de train'), `${n} badge`);
      await crew('mel'); await says('Un wagon est vide'); await p.reload(); await p.waitForSelector('.train'); ok(await p.$$eval('.train [data-f=w0] .riders svg', (e) => e.length) === 6, `${n} le train est gardé`);
      await text('Faire partir le train'); await p.waitForTimeout(500); await p.click('.bar a'); await p.waitForSelector('.level'); await silent('après retour');
      await p.click('.level >> nth=1'); await p.waitForSelector('.choice'); await answer('air', [2]); ok(await p.$('.end .stars[aria-label^="2"]'), `${n} une erreur, 2 étoiles`); await clean('air-fin');
    } else {
      await p.waitForSelector('.tracks'); await clean('grille-depart');
      const cell = (k, i) => p.click(`.tracks [data-f=${k}${i}]`), says = async (t) => { const x = await p.innerText('.advice strong'); ok(x === t, `${n} conseil : ${x}`); };
      await says('Tout se ressemble');
      await text('Écouter la chanson'); ok(await loudest(1500) > 0.01, `${n} la chanson sonne`); ok(await p.$('.sec.heard[data-f=s0]'), `${n} la section jouée est marquée`); await text('Arrêter'); await silent('après arrêt'); ok(!(await best('chanson')), `${n} rien sans écouter jusqu'au bout`);
      await cell('mel', 2); await says('La mélodie disparaît en section 3'); await cell('mel', 2);
      await cell('mel', 0); await cell('bat', 0); await cell('basse', 0); await says('Les deux premiers A sont identiques');
      await cell('piano', 0); await says('Silence en section 1'); await cell('piano', 0);
      await cell('voix', 2); await says('Le B ne contraste pas'); await cell('bat', 3); await cell('nappe', 3); await says('Le dernier A retombe'); await cell('voix', 4); await cell('nappe', 4); await says('La chanson raconte quelque chose'); await cell('voix', 5); await cell('nappe', 5); await says('La fin ne se pose pas'); await cell('voix', 5); await cell('nappe', 5); await cell('bat', 5); await clean('grille-prete');
      await p.click('.sec[data-f=s4]'); await loudest(2500); await peak(); await p.click('.seg button >> text=Bossa'); await p.waitForTimeout(300); ok(await p.$('.sec.heard[data-f=s4]'), `${n} changer de style reprend la section`); await text('Accords enrichis'); ok(await loudest(800) > 0.01, `${n} la musique continue`);
      await p.click('.sec[data-f=s5]'); await p.waitForSelector('.sec.heard[data-f=s5]'); await over(); ok(await best('chanson') === 3, `${n} écoutée jusqu'au bout, 3 étoiles`); ok((await p.innerText('.toast')).includes('Conteur'), `${n} badge`);
      await p.reload(); await p.waitForSelector('.tracks'); await says('La chanson raconte quelque chose'); ok(await p.$$eval('.seg [aria-pressed=true]', (e) => e.map((x) => x.textContent).join()) === 'Bossa,Accords enrichis', `${n} style et harmonie gardés`);
      await p.click('.bar a'); await p.click('.level >> nth=1'); await p.waitForSelector('.choice'); await answer('change'); ok(await p.$('.end .stars[aria-label^="3"]'), `${n} sans faute, 3 étoiles`); await clean('change-fin');
    }
    await c.close();
  })));
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
