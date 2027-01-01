// L'atelier du son : réglages, son réellement émis, jeu, banque. Lancer : node tests/son.cjs [kid|adult]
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
      window.loud = () => { const x = new Float32Array(2048); window.ear?.getFloatTimeDomainData(x); return Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); };
    }, { KEY, mode: kid ? 'enfant' : 'adulte' });
    const p = await c.newPage();
    p.on('pageerror', (e) => ok(false, `${n} erreur ${e.message}`));
    const clean = async (t) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .seg button, .kb button')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre ${t}`); await p.screenshot({ path: path.join(__dirname, 'captures', `son-${m}-${w}-${t}.png`), fullPage: true }); };
    const set = (i, v) => p.evaluate(([i, v]) => { const e = document.querySelectorAll('.sound input[type=range]')[i]; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [i, v]);
    const loudest = async (ms) => { let top = 0; for (const t = Date.now(); Date.now() - t < ms;) { top = Math.max(top, await p.evaluate(() => window.loud())); await p.waitForTimeout(30); } return top; };
    const profile = () => p.evaluate((K) => JSON.parse(localStorage[K]).profils[0], KEY);
    const text = (t) => p.click(`#app >> text="${t}"`);

    await p.goto(U + '#jouer'); await p.click('.t-son'); await p.waitForSelector('.bank'); await clean('menu');
    ok((await p.$$('.bank .empty')).length === 5, `${n} banque vide au départ`);
    // Fabriquer et garder cinq sons, puis un sixième.
    for (let i = 0; i < 5; i++) {
      await p.click('.level >> nth=0'); await p.waitForSelector(kid ? '.crea' : '.kb');
      if (kid) {
        const before = await p.innerHTML('.crea'); await set(0, i / 4); await set(1, 1 - i / 4); await set(2, i % 2);
        ok(await p.innerHTML('.crea') !== before, `${n} la créature change`);
        if (!i) { ok(await loudest(900) > 0.01, `${n} la créature parle`); await p.waitForTimeout(1500); ok(await loudest(100) < 0.002, `${n} puis se tait`); await clean('atelier'); }
        await text('Garder cette créature');
      } else {
        if (!i) {
          for (const [k, tab] of ['Onde', 'Enveloppe', 'Mouvement'].entries()) { if (w < 900 || hh < 481) await p.click(`.seg.pick button >> nth=${k}`); ok(await p.$$eval('.ctls > div', (e) => e.filter((x) => getComputedStyle(x).visibility === 'visible').length) === (w >= 900 ? 3 : 1), `${n} réglages visibles ${tab}`); await clean(`atelier-${tab}`); }
          const key = await p.$('.kb button'); await key.dispatchEvent('pointerdown'); ok(await loudest(500) > 0.01, `${n} la touche sonne`); await key.dispatchEvent('pointerup'); await p.waitForTimeout(2600); ok(await loudest(100) < 0.002, `${n} puis s'éteint`);
          // Quitter l'écran coupe une note tenue.
          await key.dispatchEvent('pointerdown'); await p.waitForTimeout(200); await p.click('.bar a'); await p.waitForSelector('.bank'); await p.waitForTimeout(1200); ok(await loudest(100) < 0.002, `${n} quitter coupe le son`);
          await p.click('.level >> nth=0'); await p.waitForSelector('.kb');
        }
        await p.click(`.waves button >> nth=${i % 4}`, { force: true }); await set(0, 0.2 + i / 10); await text('Garder ce son'); if (!i) { await p.fill('.sound input', 'Basse ronde'); await clean('nom'); } await text('Garder');
      }
      await p.waitForSelector('.level');
    }
    ok((await p.$$('.bank .empty')).length === 0 && (await profile()).sons.length === 5, `${n} cinq sons gardés`); await clean('banque');
    ok((await p.innerText('.toast')).includes(kid ? 'Inventeur' : 'Banque complète'), `${n} badge de la banque`);
    await p.click('.level >> nth=0'); await p.waitForSelector(kid ? '.crea' : '.kb'); await text(kid ? 'Garder cette créature' : 'Garder ce son'); if (!kid) await text('Garder');
    await clean('remplacer'); ok((await profile()).sons.length === 5, `${n} rien n'est remplacé sans demander`);
    await p.click('.bank button >> nth=2'); await p.waitForSelector('.level'); ok((await profile()).sons.length === 5, `${n} le son choisi est remplacé`);
    // Retrouver après rechargement, modifier, supprimer.
    await p.reload(); await p.click('.bank button >> nth=0'); await p.waitForSelector('.sound input'); const old = JSON.stringify((await profile()).sons[0]); await set(kid ? 0 : 1, 0.77); await text(kid ? 'Garder cette créature' : 'Enregistrer'); if (!kid) { ok(await p.inputValue('.sound input') === 'Basse ronde', `${n} le nom est gardé`); await text('Garder'); } await p.waitForSelector('.level');
    ok(JSON.stringify((await profile()).sons[0]) !== old && (await profile()).sons.length === 5, `${n} son modifié à sa place`);
    await p.click('.bank button >> nth=4'); await p.waitForSelector('.sound input'); await text(kid ? 'Enlever cette créature' : 'Supprimer ce son'); await text('Confirmer'); await p.waitForSelector('.level'); ok((await profile()).sons.length === 4, `${n} son supprimé`);

    // Le jeu : une erreur, une correction, puis du premier coup.
    for (const level of kid ? ['voix'] : ['modele', 'modele2']) {
      await p.goto(`${U}#son/${level}`); await p.waitForSelector('[data-but]'); await clean(level);
      const goal = () => p.evaluate(() => JSON.parse(document.querySelector('[data-but]').dataset.but));
      const keys = kid ? ['h', 'p', 't'] : level === 'modele' ? ['filtre', 'att'] : ['filtre', 'att', 'rel', 'vib'];
      const answer = async (g, wrong) => { if (!kid) await p.click(`.waves button >> nth=${wrong ? (g.onde + 1) % 4 : g.onde}`); for (const [i, k] of keys.entries()) await set(i, wrong && kid ? (g[k] ? 0 : 1) : g[k]); };
      const g = await goal();
      await p.click(kid ? '.hid' : '.two .btn'); const joue = () => p.$$eval(kid ? '.two button' : '.two .btn', (e) => e.map((x) => x.classList.contains('joue')).join());
      ok(await joue() === 'true,false', `${n} ${level} le bouton du modèle s'allume`); if (!kid) { await p.waitForSelector('.lui .pas i.on'); await clean(`${level}-joue`); } ok(await loudest(1000) > 0.01, `${n} ${level} le modèle sonne`);
      await p.click(kid ? '.two .crea' : '.moi'); ok(await joue() === 'false,true', `${n} ${level} puis le sien seul`); await p.waitForFunction(() => !document.querySelector('.joue')); ok(true, `${n} ${level} la lumière s'éteint avec le son`);
      await answer(g, true); await text(kid ? 'C’est elle !' : 'Comparer'); await clean(`${level}-erreur`); ok(await p.$('text=Corriger'), `${n} ${level} erreur signalée`);
      await text('Corriger'); await answer(g); await text(kid ? 'C’est elle !' : 'Comparer'); ok(await p.$('.end .stars[aria-label^="2"]'), `${n} ${level} corrigé, 2 étoiles`);
      await text(kid ? 'Une autre voix' : 'Autre son'); await answer(await goal()); await text(kid ? 'C’est elle !' : 'Comparer'); ok(await p.$('.end .stars[aria-label^="3"]'), `${n} ${level} premier coup, 3 étoiles`); await clean(`${level}-juste`);
      if (!kid) { await text('Autre son'); await answer(await goal(), true); await text('Comparer'); await text('Corriger'); await text('Comparer'); await text('Voir la réponse'); await clean(`${level}-reponse`); ok((await profile()).best[`adulte/son/${level}`] === 3, `${n} ${level} la réponse ne retire rien`); }
    }
    await c.close();
  })));
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
