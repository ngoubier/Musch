// Effacement protégé et annulable, alerte quand rien ne s'enregistre, noms lisibles sur la basse. Lancer : node tests/proteger.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const open = async (modes, init = null) => {
    const c = await b.newContext({ viewport: { width: 360, height: 700 }, serviceWorkers: 'block' });
    await c.addInitScript(({ KEY, modes }) => { if (!sessionStorage.pret) { localStorage[KEY] = JSON.stringify({ profils: modes.map((mode, i) => ({ id: `x${i}`, nom: ['Lou', 'Nina'][i], mode, voice: false, best: { [`${mode}/lecons/pulsation`]: 3 } })), calibrated: true }); sessionStorage.pret = 1; sessionStorage.joueur = 'x0'; } }, { KEY, modes });
    if (init) await c.addInitScript(init);
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => ok(false, `erreur ${e.message}`));
    return p;
  };
  const data = (p) => p.evaluate((K) => JSON.parse(localStorage[K]), KEY);
  const names = async (p) => (await data(p)).profils.map((x) => x.nom).join();
  const answer = async (p) => { const [a, c] = (await p.innerText('.gate strong:last-of-type')).match(/\d+/g).map(Number); await p.fill('.gate input', String(a * c)); await p.click('.gate >> text=Valider'); };
  const shot = (p, n) => p.screenshot({ path: path.join(__dirname, 'captures', `proteger-${n}.png`) });
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  // Un enfant ne supprime pas un profil seul, et l'effacement s'annule.
  let p = await open(['enfant', 'adulte']);
  await p.goto(`${U}#profil/x1`);
  await p.evaluate(async () => { const { keepTake } = await import('./js/recorder.js'); await keepTake({ id: 'e1', who: 'x1', what: 'piano', nom: 'Piano 1', date: 1, wav: new ArrayBuffer(50), secs: 1 }); });
  const kept = () => p.evaluate(async () => (await (await import('./js/recorder.js')).takes('x1')).length);
  await p.click('text=Supprimer ce profil'); await shot(p, 'question'); ok(await p.$('.gate input') && await names(p) === 'Lou,Nina', 'la question pour les grands est posée');
  await p.fill('.gate input', '5'); await p.click('.gate >> text=Valider'); ok(await names(p) === 'Lou,Nina', 'mauvaise réponse : rien n’est effacé');
  await p.click('.gate >> text=Annuler'); ok(!await p.$('.gate'), 'on peut renoncer');
  await p.click('text=Supprimer ce profil'); await answer(p); await p.waitForSelector('.toast button'); ok(await names(p) === 'Lou' && await wide(p), 'bonne réponse : profil effacé'); await shot(p, 'annuler');
  await p.click('.toast button'); await p.waitForTimeout(150); ok(await names(p) === 'Lou,Nina' && (await p.innerText('.faces')).includes('Nina') && (await data(p)).profils[1].best['adulte/lecons/pulsation'] === 3 && await kept() === 1, 'Annuler rend le profil, ses étoiles et ses enregistrements');
  await p.goto(`${U}#profil/x1`); await p.click('text=Supprimer ce profil'); await answer(p); await p.waitForSelector('.toast button'); ok((await data(p)).effaces.join() === 'x1', 'enregistrements en attente'); await p.reload(); await p.waitForTimeout(500); ok(await kept() === 0 && !(await data(p)).effaces.length, 'enregistrements effacés à l’ouverture suivante');
  await p.goto(`${U}#profil/x0`); await p.click('text=Supprimer ce profil'); await answer(p); await p.click('.toast button'); await p.waitForTimeout(150); ok(await names(p) === 'Lou' && await p.evaluate(() => sessionStorage.joueur) === 'x0', 'profil en cours rendu aussi');
  await p.goto(`${U}#reglages`); await p.click('text=Effacer la progression'); await answer(p); await p.waitForSelector('.toast button'); ok(!Object.keys((await data(p)).profils[0].best).length, 'progression effacée'); await p.click('.toast button'); ok((await data(p)).profils[0].best['enfant/lecons/pulsation'] === 3, 'progression rendue');
  await p.context().close();

  // Sans enfant sur l'appareil : une simple confirmation.
  p = await open(['adulte']); await p.goto(`${U}#reglages`); await p.click('text=Effacer la progression'); ok(!await p.$('.gate input') && await p.$('.gate'), 'adulte seul : confirmation simple'); await p.click('.gate .btn:first-child'); ok(!Object.keys((await data(p)).profils[0].best).length, 'adulte : progression effacée'); ok(!await p.$('.alerte'), 'pas d’alerte quand tout va bien');
  // L'enregistrement échoue en cours de route, puis revient.
  await p.evaluate(() => { window.vrai = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError'); }; });
  await p.evaluate(async () => (await import('./js/store.js')).recordStars('lecons/figures', 3)); ok(await p.$('.alerte[role=alert]') && await wide(p), 'échec : une alerte s’affiche'); await shot(p, 'alerte');
  await p.evaluate(() => { location.hash = '#jouer'; }); await p.waitForTimeout(150); ok(await p.$('.alerte'), 'elle reste d’un écran à l’autre');
  const [file] = await Promise.all([p.waitForEvent('download'), p.click('.alerte >> text=Garder un fichier')]); ok(JSON.parse(fs.readFileSync(await file.path())).profils[0].best['adulte/lecons/figures'] === 3, 'le fichier contient la dernière leçon');
  await p.evaluate(async () => { Storage.prototype.setItem = window.vrai; (await import('./js/store.js')).save(); }); ok(!await p.$('.alerte') && (await data(p)).profils[0].best['adulte/lecons/figures'] === 3, 'retour à la normale : alerte retirée, leçon enregistrée');
  await p.context().close();
  p = await open(['enfant'], () => { if (sessionStorage.pret) Storage.prototype.setItem = () => { throw new DOMException('refusé', 'SecurityError'); }; }); await p.goto(U); await p.waitForSelector('.alerte'); ok(/Appelle un grand/.test(await p.innerText('.alerte')), 'stockage refusé dès l’ouverture : l’enfant est prévenu'); await p.click('.alerte >> text=Fermer'); ok(!await p.$('.alerte'), 'alerte fermée'); await p.context().close();

  // Basse : une pastille sous chaque nom, sans débordement.
  for (const m of ['enfant', 'adulte']) { p = await open([m]); await p.goto(`${U}#basse/libre`); await p.waitForSelector('.nomme'); ok(await p.$$eval('.nomme .case:not(.vide)', (l) => l.every((c) => { const i = c.firstChild, a = i.getBoundingClientRect(), z = c.getBoundingClientRect(); return i.textContent && getComputedStyle(i).backgroundColor !== 'rgba(0, 0, 0, 0)' && a.left >= z.left && a.right <= z.right && i.scrollWidth <= i.clientWidth; })), `${m} basse : noms sur pastille`); await shot(p, `basse-${m}`); await p.context().close(); }
  await b.close(); srv.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
})();
