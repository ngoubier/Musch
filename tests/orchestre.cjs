// L'orchestre : diriger, reconnaître, orchestrer. Lancer : node tests/orchestre.cjs [kid|adult]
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
    const clean = async (t) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .choice, .pit b, .families button, .seg button, .range')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre ${t}`); await p.screenshot({ path: path.join(__dirname, 'captures', `orc-${m}-${w}-${t}.png`), fullPage: true }); };
    const loudest = async (ms) => { let top = 0; for (const t = Date.now(); Date.now() - t < ms;) { top = Math.max(top, await p.evaluate(() => window.loud())); await p.waitForTimeout(30); } return top; };
    const silent = async (t) => { await p.waitForTimeout(1900); ok(await loudest(150) < 0.002, `${n} silence ${t}`); };
    const profile = () => p.evaluate((K) => JSON.parse(localStorage[K]).profils?.[0], KEY);
    const text = (t) => p.click(`#app >> text="${t}"`);
    // Répond aux quatre questions ; wrong : numéros des questions à rater.
    const answer = async (id, wrong = []) => {
      for (let q = 0; q < 4; q++) {
        const but = await p.getAttribute('.orc', 'data-but');
        ok(await loudest(900) > 0.01, `${n} ${id} question ${q + 1} : ${but} sonne`);
        await p.click(wrong.includes(q) ? `.choice:not([data-id=${but}])` : `.choice[data-id=${but}]`);
        ok(await p.$(`.choice.right[data-id=${but}]`), `${n} ${id} la bonne réponse est montrée`);
        if (!q) await clean(`${id}-reponse`);
        await p.click('.feedback .btn');
      }
    };

    await p.goto(U + '#jouer'); await p.click('.t-orchestre'); await p.waitForSelector('.level'); await clean('menu');
    await p.click('.level >> nth=0');
    if (kid) {
      await p.waitForSelector('.pit'); await clean('dirige-arret');
      await text('Lever la baguette'); ok(await loudest(1500) > 0.01, `${n} le violon joue`); ok(await p.$('.pit [data-k=violon] .hop'), `${n} le musicien bouge en jouant`);
      await p.click('.pit [data-k=violon]'); await silent('quand personne ne joue');
      for (const k of ['xylo', 'timb', 'trompette', 'cor', 'cello', 'flute', 'clar']) { await p.click(`.pit [data-k=${k}]`); ok(await loudest(1300) > 0.004, `${n} ${k} joue`); await p.click(`.pit [data-k=${k}]`); await p.waitForTimeout(500); }
      for (const f of [0, 1, 2, 3]) await p.click(`.families button >> nth=${f}`);
      ok((await p.innerText('.say')).includes('tutti') && (await p.$$('.plays')).length === 8, `${n} tutti par familles`); await clean('dirige-tutti');
      ok((await profile()).jeu.enfant.joue.orchestre === 1, `${n} compté une fois dans le jeu`);
      const level = (v) => p.evaluate((x) => { const e = document.querySelector('.force input'); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
      await level(0); await p.waitForTimeout(700); const low = await loudest(1300); await level(1); await p.waitForTimeout(500); const high = await loudest(1300); const peak = await p.evaluate(() => window.top1); ok(high > low * 2 && peak < 0.99, `${n} doux ${low.toFixed(3)}, fort ${high.toFixed(3)}, crête ${peak.toFixed(2)}`);
      await text('Arrêter la musique'); await silent('après arrêt');
      await text('Lever la baguette'); await p.waitForTimeout(500); await p.click('.bar a'); await p.waitForSelector('.level'); await silent('après retour');
      await p.click('.level >> nth=1'); await p.waitForSelector('.choice'); await answer('qui', [1]); ok(await p.$('.end .stars[aria-label^="2"]'), `${n} une erreur, 2 étoiles`); await clean('qui-fin');
      await text('Recommencer'); await answer('qui'); ok(await p.$('.end .stars[aria-label^="3"]'), `${n} sans faute, 3 étoiles`); ok((await p.innerText('.toast')).includes('Petit chef'), `${n} badge`);
    } else {
      await p.waitForSelector('.ranges'); await clean('melodie-depart');
      const role = (i) => p.click(`.roles button >> nth=${i}`), pick = (k) => p.click(`.range[data-k=${k}]`);
      const says = async (t, when) => { const x = await p.innerText('.advice strong'); ok(x === t, `${n} ${when} : ${x}`); };
      await text('Écouter l’orchestre'); ok(await loudest(1500) > 0.01, `${n} l'orchestre sonne`); ok(!(await profile())?.best['adulte/orchestre/melodie'], `${n} rien de gagné au départ`); await text('Arrêter'); await silent('après arrêt');
      await says('Personne ne joue le contre-chant', 'départ');
      await role(1); await pick('clar'); await says('Personne ne joue la basse', 'contre-chant donné');
      await role(3); ok(await p.$$eval('.reach.bad', (e) => e.length) === 5, `${n} cinq instruments trop aigus pour la basse`); await pick('flute'); await says('La flûte ne peut pas tout jouer', 'tessiture'); await clean('melodie-tessiture'); await pick('flute'); await pick('cello');
      await says('La trompette couvre la mélodie', 'harmonie'); await role(2); await pick('trompette'); await pick('cor'); await says('Équilibré', 'cor'); ok(!(await profile()).best['adulte/orchestre/melodie'], `${n} il faut écouter pour gagner`);
      await p.click('[aria-label="Une octave plus haut"]'); await p.click('[aria-label="Une octave plus haut"]:disabled', { force: true, timeout: 500 }).catch(() => {}); await says('La mélodie se noie', 'octave'); await p.click('[aria-label="Une octave plus bas"]');
      await text('Écouter l’orchestre'); ok((await profile()).best['adulte/orchestre/melodie'] === 2, `${n} équilibré et écouté, 2 étoiles`);
      await role(0); await pick('flute'); await says('Équilibré, avec une doublure', 'doublure'); ok((await profile()).best['adulte/orchestre/melodie'] === 3, `${n} doublure, 3 étoiles`); ok((await p.innerText('.toast')).includes('Orchestrateur'), `${n} badge`); ok(await loudest(1200) > 0.01, `${n} la musique continue pendant les changements`); await clean('melodie-doublure');
      await p.reload(); await p.waitForSelector('.ranges'); await says('Équilibré, avec une doublure', 'retrouvé après rechargement');
      await p.click('.bar a'); await p.click('.level >> nth=1'); await p.waitForSelector('.choice'); await answer('porte', [0, 1]); ok(await p.$('.end .stars[aria-label^="1"]'), `${n} deux erreurs, 1 étoile`); await clean('porte-fin');
    }
    await c.close();
  })));
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
