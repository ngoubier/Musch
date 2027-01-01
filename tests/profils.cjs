// Page d'entrée et profils : création, modification, suppression, reprise d'une ancienne progression. Lancer : node tests/profils.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const run = async (tag, size) => {
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block' });
    let p = await c.newPage();
    const watch = () => p.on('pageerror', (e) => ok(false, `${tag} erreur ${e.message}`)); watch();
    const shot = (n) => p.screenshot({ path: path.join(__dirname, 'captures', `profil-${tag}-${n}.png`), fullPage: true });
    const clean = async (n) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText)), `${tag} écran propre ${n}`);
    const data = () => p.evaluate((K) => JSON.parse(localStorage[K]), KEY);
    const relaunch = async (hash = '') => { await p.close(); p = await c.newPage(); watch(); await p.goto(U + hash); }; // nouvelle ouverture : la session repart à zéro
    const add = async (nom, mode, pic) => { await p.fill('input', nom); await p.click(`.field .switch button >> nth=${mode}`); await p.click(`.picks button >> nth=${pic}`); };

    await p.goto(U); await clean('première visite'); await shot('premiere');
    await p.dispatchEvent('.touche >> nth=2', 'pointerdown'); ok(await p.$eval('.hit', (e) => e.ariaLabel) === 'mi', `${tag} toucher le mi l'enfonce`); await p.waitForTimeout(350); ok(!await p.$('.hit'), `${tag} la touche remonte`);
    await p.click('.ecoute'); await p.waitForTimeout(250); ok(await p.$('.touche.hit') && await p.innerText('.ecoute') === 'Arrêter', `${tag} l'Ode à la joie se joue`); await p.click('.ecoute'); await p.waitForTimeout(700); ok(!await p.$('.hit') && await p.innerText('.ecoute') === 'Écouter', `${tag} et s'arrête`);
    await p.click('.start'); ok(await p.isDisabled('.go'), `${tag} prénom obligatoire`); await add('Léa', 0, 6); await clean('création enfant'); await shot('creation');
    await p.click('.go'); await p.waitForSelector('.stage'); await clean('accueil enfant'); await shot('accueil-enfant');
    ok((await p.innerText('.me')).startsWith('Léa') && await p.$('body.enfant'), `${tag} accueil de Léa en mode enfant`);
    if (tag === 'tel') ok(await p.evaluate(() => document.querySelector('.missions').getBoundingClientRect().bottom <= document.querySelector('.tabs').getBoundingClientRect().top), `${tag} accueil enfant sur un écran`);
    await p.evaluate(async () => { (await import('./js/store.js')).recordStars('lecons/grave-aigu', 3); });
    await p.click('.me'); await p.click('.faces a'); await add('Alexandra-Zoé', 1, 1); await shot('creation-adulte'); await p.click('.go'); await p.waitForSelector('body.adulte .stage'); await clean('accueil adulte'); await shot('accueil-adulte');
    if (tag !== 'tel-h') ok(await p.evaluate(() => { const t = document.querySelector('.tabs').getBoundingClientRect(); return document.querySelector('.sheet1 .next1').getBoundingClientRect().bottom <= (t.top > 100 ? t.top : innerHeight); }), `${tag} la séance de l'adulte tient sur un écran`); ok(await p.$$eval('.sheet1 .n', (e) => e.length) > 3, `${tag} début du morceau écrit`);
    let s = await data(); ok(s.profils.length === 2 && s.profils[0].jeu.enfant.pts === 6 && !Object.keys(s.profils[1].best).length, `${tag} progressions séparées`);
    for (let i = 0; i < 4; i++) { await p.click(`.tabs a >> nth=${i}`); await p.waitForTimeout(60); await clean(`onglet ${i}`); ok(await p.$eval(`.tabs a >> nth=${i}`, (e) => e.getAttribute('aria-current') === 'page'), `${tag} onglet ${i} actif`); await shot(`onglet-${i}`); }

    await p.reload(); ok(await p.$('body.adulte .tabs'), `${tag} recharger garde le joueur`);
    await relaunch('#lecons'); ok(await p.$$eval('.faces button', (e) => e.length) === 2, `${tag} nouvelle ouverture : qui joue ?`); await clean('qui joue'); await shot('qui-joue');
    await p.evaluate(() => { location.hash = ''; }); await p.click('.faces button >> nth=0'); await p.waitForSelector('body.enfant .stage'); ok(await p.$$eval('.mus:not(.wait)', (e) => e.length) === 1, `${tag} Léa retrouve son musicien`);

    await p.click('.me'); await p.click('.links button'); await shot('modifier'); await p.click('.faces button >> nth=0');
    ok(await p.inputValue('input') === 'Léa', `${tag} fiche de Léa`); await p.fill('input', '<b>Lili</b>'); await p.click('.go'); await p.waitForSelector('.faces'); ok((await p.innerText('.faces button >> nth=0')).includes('<b>Lili</b>'), `${tag} prénom affiché tel quel`);
    s = await data(); ok(s.profils[0].best['enfant/lecons/grave-aigu'] === 3, `${tag} modifier garde la progression`);
    await p.click('.links button'); await p.click('.faces button >> nth=0'); await p.click('.warn'); ok((await data()).profils.length === 2, `${tag} supprimer pose la question pour les grands`); { const [x, y] = (await p.innerText('.gate strong:last-of-type')).match(/\d+/g).map(Number); await p.fill('.gate input', String(x * y)); await p.click('.gate >> text=Valider'); } await p.waitForSelector('.faces'); s = await data(); ok(s.profils.length === 1 && s.profils[0].nom === 'Alexandra-Zoé', `${tag} seul le profil choisi disparaît`);
    await relaunch(); ok(await p.$$eval('.faces button', (e) => e.length) === 1, `${tag} page d'entrée même avec un seul profil`);
    await c.close();
  };
  const old = async () => {
    const c = await b.newContext({ viewport: { width: 360, height: 700 }, serviceWorkers: 'block' }), p = await c.newPage(); await p.goto(U);
    await p.evaluate((K) => { localStorage[K] = JSON.stringify({ mode: 'adulte', names: 'en', offset: 0.07, calibrated: true, voice: false, range: { lo: 45, hi: 64 }, best: { 'adulte/lecons/cadence': 3, 'enfant/lecons/silence': 2, 'enfant/piano/x': 1 }, errors: {}, jeu: { adulte: { pts: 250, jours: {}, joue: {}, records: { rythme: 15 }, vus: [], bonus: '' } } }); }, KEY);
    await p.reload(); ok((await p.innerText('.faces')).replace(/\s+/g, ' ').startsWith('Enfant Enfant, 1 leçon sur 34 A Adulte Adulte, 1 leçon sur 50'), 'ancienne progression : deux profils');
    await p.click('.faces button >> nth=1'); await p.waitForSelector('.stage'); ok(await p.$$eval('.laneb:not(.wait)', (e) => e.length) === 1, 'adulte : piste gardée'); await p.click('.tabs a >> nth=3'); ok(/250 points/.test(await p.innerText('.lvl')), 'adulte : points gardés, avec les badges');
    await p.goto(`${U}#reglages`); await p.click('text=C D E'); const s = await p.evaluate((K) => JSON.parse(localStorage[K]), KEY);
    ok(s.offset === 0.07 && s.calibrated && s.profils[1].range.lo === 45 && s.profils[1].jeu.adulte.records.rythme === 15, 'réglages, voix et records gardés'); ok(s.profils[0].best['enfant/lecons/silence'] === 2 && Object.keys(s.profils[0].best).length === 2, 'enfant : leçons gardées');
    await c.close();
  };
  await Promise.all([run('tel', { width: 360, height: 700 }), run('tel-h', { width: 740, height: 360 }), run('ordi', { width: 1280, height: 800 }), old()]);
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
