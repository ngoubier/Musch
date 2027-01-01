// Séance du jour, révisions espacées, test de niveau, espace parents. Lancer : node tests/seance.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const DAY = 864e5, START = new Date(2027, 2, 9, 10).getTime(); // un mardi
  const open = async (m, best = {}, more = {}, size = { width: 360, height: 700 }) => {
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block' });
    await c.addInitScript(({ KEY, m, best, more }) => { if (!localStorage[KEY]) localStorage[KEY] = JSON.stringify({ profils: [{ id: 'x', nom: 'Lou', mode: m, voice: false, best, ...more }], calibrated: true }); sessionStorage.joueur ||= 'x'; }, { KEY, m, best, more });
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => ok(false, `${m} erreur ${e.message}`));
    await p.clock.setFixedTime(new Date(START));
    return p;
  };
  const clean = async (p, n) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .switch button')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre`); await p.screenshot({ path: path.join(__dirname, 'captures', `seance-${n}.png`), fullPage: true }); };
  const prof = (p) => p.evaluate((K) => JSON.parse(localStorage[K]).profils[0], KEY);
  const win = (p, id, n = 3) => p.evaluate(async ([id, n]) => (await import('./js/store.js')).recordStars(id, n), [id, n]);
  // Répond aux questions affichées : juste ou faux.
  const answer = async (p, right, until) => {
    await p.waitForSelector('.step .choice, .step button'); // l'écran précédent porte aussi un a.go
    for (let k = 0; k < 90 && !(await p.$(until)); k++) await p.evaluate((right) => {
      const s = document.querySelector('.feedback .btn'); if (s) { s.click(); return; }
      const list = [...document.querySelectorAll('.choice:not(:disabled)')]; if (!list.length) { document.querySelector('button.go')?.click(); return; }
      const key = document.querySelector('.step h2').textContent + document.querySelector('.step .note').textContent;
      window.bonnes ||= {}; list[0].click();
      const good = document.querySelector('.choice.right').dataset.id; window.bonnes[key] = good; window.seen = [good === list[0].dataset.id, right];
    }, right);
  };
  const jour = async (m) => {
    const kid = m === 'enfant', first = kid ? 'grave-aigu' : 'pulsation', second = kid ? 'fort-doux' : 'figures';
    const p = await open(m, { [`${m}/lecons/${first}`]: 3 }, { revoir: { [m]: { [first]: { n: 0, d: '2027-03-09' } } } });
    await p.goto(U); await p.waitForSelector('.next1'); ok(/séance/i.test(await p.innerText('.next1')) && /4 étapes/.test(await p.innerText('.next1')), `${m} séance annoncée : ${(await p.innerText('.next1')).replace(/\n/g, ' ')}`); await clean(p, `${m}-accueil`);
    await p.click('.next1'); await p.waitForSelector('.etapes'); const hrefs = await p.$$eval('.etapes a', (e) => e.map((x) => x.hash)); ok(hrefs[0] === `#revoir/${first}` && hrefs[1] === `#lecons/${second}` && hrefs.length === 4, `${m} ${hrefs}`); await clean(p, `${m}-debut`);
    await p.click('.go'); await answer(p, true, 'a.go'); await clean(p, `${m}-revu`); ok(await p.$('.suite'), `${m} la barre propose la suite`);
    const r1 = (await prof(p)).revoir[m][first]; ok([0, 1].includes(r1.n) && r1.d === (r1.n ? '2027-03-12' : '2027-03-10'), `${m} révision reprogrammée au ${r1.d}`);
    await p.click('.suite'); await p.waitForSelector('.etapes .ok'); ok(!await p.$('.suite') && await p.innerText('.go') === 'Continuer', `${m} première étape cochée`);
    await p.goto(`${U}${hrefs[1]}`); await win(p, `lecons/${second}`); ok((await prof(p)).revoir[m][second].d === '2027-03-10', `${m} leçon à revoir demain`);
    await p.goto(`${U}${hrefs[2]}`); await win(p, hrefs[2].slice(1)); await clean(p, `${m}-suite`); await p.goto(`${U}${hrefs[3]}`); await win(p, hrefs[3].slice(1));
    await p.click('.suite'); await p.waitForSelector('.etapes'); ok((await p.$$('.etapes .ok')).length === 4 && (await prof(p)).jeu[m].joue.seance === 1, `${m} séance terminée et comptée`); await clean(p, `${m}-fin`);
    await p.goto(`${U}#jouer`); await p.goto(`${U}#seance`); ok((await prof(p)).jeu[m].joue.seance === 1, `${m} comptée une seule fois`);
    // Révisions réussies : 1 jour, 3 jours, 7 jours, puis acquise.
    const seen = []; let t = START;
    for (const gap of [1, 3, 7]) { t += gap * DAY; await p.clock.setFixedTime(new Date(t)); await p.goto(`${U}#jouer`); await p.goto(`${U}#seance`); await p.waitForSelector('.etapes'); seen.push((await p.$$eval('.etapes a', (e) => e.map((x) => x.hash))).includes(`#revoir/${second}`));
      await p.evaluate(async ({ id }) => { const { state, save } = await import('./js/store.js'); state.revoir[state.mode][id] = { ...state.revoir[state.mode][id] }; save(); }, { id: second });
      await p.goto(`${U}#revoir/${second}`); await p.waitForSelector('.choice');
      // Le jeu connaît les réponses grâce à un premier passage raté puis repris : on rejoue jusqu'à tout réussir.
      const before = (await prof(p)).revoir[m][second];
      for (let q = 0; q < 3; q++) { const good = await p.evaluate(() => { const l = [...document.querySelectorAll('.choice')]; const key = document.querySelector('.step h2').textContent + document.querySelector('.step .note').textContent; return (window.juste ||= {})[key] || l[0].dataset.id; }); await p.click(`.choice[data-id="${good}"]`); const right = await p.getAttribute('.choice.right', 'data-id'); await p.evaluate((r) => { const key = document.querySelector('.step h2').textContent + document.querySelector('.step .note').textContent; (window.juste ||= {})[key] = r; }, right); await p.click('.feedback .btn'); }
      if ((await p.getAttribute('.end .stars', 'aria-label'))[0] !== '3') { await p.goto(`${U}#jouer`); await p.goto(`${U}#revoir/${second}`); for (let q = 0; q < 3; q++) { const good = await p.evaluate(() => window.juste[document.querySelector('.step h2').textContent + document.querySelector('.step .note').textContent]); await p.click(`.choice[data-id="${good}"]`); await p.click('.feedback .btn'); } }
      await p.click('button.go'); await p.waitForSelector('a.go'); const now = (await prof(p)).revoir[m][second]; ok(now.n === before.n + 1, `${m} révision ${before.n + 1} réussie, suivante : ${now.d}`); }
    ok(seen.every(Boolean) && (await prof(p)).revoir[m][second].d === null, `${m} proposée à 1, 3 et 7 jours, puis acquise`);
    await p.goto(`${U}#revoir/nimporte`); await p.waitForSelector('.etapes'); ok(true, `${m} lien inconnu renvoyé à la séance`);
    await p.context().close();
  };
  const niveau = async () => {
    const p = await open('adulte'); await p.goto(`${U}#lecons`); await p.click('text=test de niveau'); await clean(p, 'niveau-debut'); await p.click('.go'); await p.waitForSelector('.choice');
    // Réussit le premier domaine jusqu'au bout, échoue ensuite. Un essai pour lire les réponses, puis on recommence.
    const pass = async (known) => { for (let k = 0; k < 80 && !(await p.$('.jauge')); k++) { await p.evaluate((known) => { const s = document.querySelector('.feedback .btn'); if (s) { s.click(); return; } const l = [...document.querySelectorAll('.choice:not(:disabled)')], q = document.querySelector('.niveau > .note').textContent + document.querySelector('.step h2').textContent + document.querySelector('.step .note').textContent; if (!l.length) return; window.rep ||= {}; const want = window.rep[q], rythme = q.startsWith('Rythme'); (known && want ? l.find((x) => (x.dataset.id === want) === rythme) : l[0]).click(); window.rep[q] = document.querySelector('.choice.right').dataset.id; }, known); await p.waitForTimeout(10); } };
    for (let k = 0; k < 5; k++) { await pass(true); await p.waitForSelector('.jauge'); if ((await prof(p)).niveau.length === 4) break; await p.click('text=Refaire le test'); await p.click('.go'); await p.waitForSelector('.choice'); }
    const n = (await prof(p)).niveau; ok(n.join() === 'pulsation,figures,silences,syncope', `test : rythme acquis, le reste non (${n})`); await clean(p, 'niveau-fin'); ok((await p.innerText('.niveau')).includes('Lire la clé de sol'), 'le point de départ suit le test');
    await p.click('.go'); await p.waitForSelector('.etapes'); ok((await p.$$eval('.etapes a', (e) => e.map((x) => x.hash))).includes('#lecons/cle-de-sol'), 'la séance commence à la bonne leçon'); await p.goto(`${U}#lecons`); ok((await p.innerText('.levels')).match(/Déjà acquise/g).length === 4 && !await p.$('text=test de niveau'), 'leçons marquées acquises, sans étoiles');
    await p.goto(`${U}#jouer`); await p.goto(`${U}#niveau`); await p.click('.go'); for (let k = 0; k < 4; k++) await p.click('text=Je ne sais pas'); await p.waitForSelector('.jauge'); ok(!(await prof(p)).niveau.length, '« Je ne sais pas » quatre fois : on part du début');
    await p.context().close();
  };
  const parents = async () => {
    const p = await open('enfant', { 'enfant/lecons/grave-aigu': 3, 'enfant/lecons/silence': 1, 'enfant/oreille/humeur': 1 }, { jeu: { enfant: { pts: 30, jours: { '2027-03-08': { rythme: 1 }, '2027-03-02': { rythme: 1 } }, joue: {}, records: {}, vus: [], bonus: '', temps: { '2027-03-08': 720 } } } });
    await p.goto(U); await p.click('.me'); await p.click('text=Espace parents'); await p.waitForSelector('.gate'); ok(!await p.$('.enfantcard'), 'espace parents fermé'); await p.fill('.gate input', '3'); await p.press('.gate input', 'Enter'); ok(!await p.$('.enfantcard'), 'mauvaise réponse refusée');
    const [a, c] = (await p.innerText('.gate strong')).match(/\d+/g).map(Number); await p.fill('.gate input', String(a * c)); await p.press('.gate input', 'Enter'); await p.waitForSelector('.enfantcard'); const t = await p.innerText('.enfantcard'); await clean(p, 'parents');
    ok(/1 jour, 12 minutes/.test(t) && /2 leçons/.test(t) && /Le silence, ça se joue/.test(t) && /Joyeux ou triste/.test(t), 'semaine, leçons et points à reprendre');
    await p.click('.enfantcard >> text=15 min'); ok((await prof(p)).pause === 15, 'pause réglée');
    await p.goto(`${U}#joueurs`); await p.click('.faces button'); await p.waitForSelector('.stage'); await p.mouse.click(5, 300); await p.evaluate(async () => { const { tick } = await import('./js/parents.js'); for (let i = 0; i < 59; i++) tick(); }); ok(!await p.$('.toast'), 'pas de pause avant l’heure'); await p.evaluate(async () => (await import('./js/parents.js')).tick()); ok(/pause/.test(await p.innerText('.toast')) && (await prof(p)).jeu.enfant.temps['2027-03-09'] === 900, 'pause proposée à 15 minutes');
    await p.clock.setFixedTime(new Date(START + 90000)); await p.evaluate(async () => (await import('./js/parents.js')).tick()); ok((await prof(p)).jeu.enfant.temps['2027-03-09'] === 900, 'le temps s’arrête sans activité'); ok(!(await prof(p)).jeu.enfant.jours['2027-03-09'], 'ouvrir l’application ne compte pas comme un jour joué');
    await p.context().close();
  };
  (await Promise.allSettled([jour('enfant'), jour('adulte'), niveau(), parents()])).forEach((r) => { if (r.status === 'rejected') ok(false, r.reason.message.split('\n').slice(0, 4).join(' ')); });
  await b.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
})();
