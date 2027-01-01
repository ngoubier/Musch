// Le jeu : points, missions, défi, musiciens, badges, records. Lancer : node tests/jeu.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const run = async (mode, lessons, pts, size, tag) => {
    const kid = mode === 'enfant', n = `${mode} ${tag}`;
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block' }), p = await c.newPage();
    p.on('pageerror', (e) => ok(false, `${n} erreur ${e.message}`));
    await p.goto(U);
    const ids = await p.evaluate(async (m) => (await import('./js/lessons.js')).LESSONS[m].flatMap(([, l]) => l.map((x) => x.id)), mode);
    // Une progression d'avant la version 0.5.0 : pas de champ « jeu ».
    await p.evaluate(({ KEY, mode, ids, pts }) => { const s = { mode, voice: false, calibrated: true, best: Object.fromEntries(ids.map((i) => [`${mode}/lecons/${i}`, 3])) }; if (pts) s.jeu = { [mode]: { pts, jours: {}, joue: {}, records: {}, vus: [], bonus: '' } }; localStorage[KEY] = JSON.stringify(s); sessionStorage.joueur = mode; }, { KEY, mode, ids: ids.slice(0, lessons), pts });
    await p.reload(); await p.waitForSelector('.stage');
    const st = () => p.evaluate((K) => JSON.parse(localStorage[K]).profils[0].jeu, KEY).then((j) => j[mode]);
    const total = kid ? 10 : 11, item = kid ? '.mus' : '.laneb';
    const clean = async (w) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b|=>/.test(document.body.innerText)), `${n} écran propre ${w}`);
    const shot = (w) => p.screenshot({ path: path.join(__dirname, 'captures', `jeu-${mode}-${tag}-${w}.png`), fullPage: true });
    ok(ids.length >= total, `${n} assez de leçons pour toutes les places`);
    ok(await p.$$eval(`${item}:not(.wait)`, (e) => e.length) === lessons, `${n} ${lessons} places prises`);
    await clean('accueil');
    if (lessons) {
      await p.click('.stage .btn'); await p.waitForTimeout(900); ok((await p.innerText('.stage .btn')) === 'Arrêter', `${n} le morceau joue`); await shot('accueil');
      await p.click(`${item} >> nth=0`); ok(await p.$(`${item}.off`), `${n} une partie se coupe`); await p.click(`${item} >> nth=0`);
      await p.click('.stage .btn'); ok((await p.innerText('.stage .btn')) === 'Écouter', `${n} le morceau s'arrête`);
    } else { ok(!(await p.$('.stage .btn')), `${n} rien à écouter au départ`); await shot('accueil'); }
    if (tag !== 'debut') { await c.close(); return; }

    // Une vraie leçon jusqu'au musicien.
    if (!kid) await p.goto(`${U}#badges`); await p.click('.missions a >> nth=1');
    for (let i = 0; i < 400 && !(await p.$('.arrival')); i++) { await p.evaluate(() => { const q = (s) => document.querySelector(s), down = (e) => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); const e = q('.go') || q('.card:not(.heard)') || q('.feedback .btn') || q('.choices .choice:not(:disabled)'); if (e) e.click(); else if (q('.stair')) document.querySelectorAll('.stair').forEach(down); else if (q('.tap')) down(q('.tap')); }); await p.waitForTimeout(60); }
    ok(await p.$('.arrival'), `${n} un musicien arrive`); await p.waitForTimeout(500); await clean('arrivée'); await shot('arrivee');
    await p.click('.arrival .btn >> nth=0'); await p.click('.go'); ok(await p.$('a.go'), `${n} puis la pratique`);
    ok((await st()).pts === (kid ? 6 : 60), `${n} points de la leçon`);
    // Le défi, sans faute.
    await p.evaluate(() => { location.hash = 'defi'; }); await p.click('.end .btn.main');
    const t0 = Date.now(); let k = 0;
    while (!(await p.$('.end')) && Date.now() - t0 < 52000) { await p.evaluate(() => { const g = document.querySelector('.defi'); document.querySelector(`.choice[data-id="${g.dataset.ans}"]`)?.click(); }); if (++k === 20) { await shot('defi'); await clean('défi'); } await p.waitForTimeout(150); }
    ok(await p.$('.end'), `${n} défi terminé`); await shot('defi-fin');
    const s1 = await st(); ok(kid ? s1.pts === 16 : s1.records.defi > 500 && s1.pts === 60 + Math.round(s1.records.defi / 10), `${n} gain du défi, ${s1.pts} points`);
    // La troisième mission, puis le bonus une seule fois.
    await p.evaluate(async () => { const { recordStars } = await import('./js/store.js'); const { missions } = await import('./js/rewards.js'); recordStars(`${missions()[0].id}/essai`, 0); });
    const s2 = await st(); ok(s2.pts === s1.pts + (kid ? 11 : 60), `${n} bonus des trois missions`);
    ok(/Missions du jour/.test(await p.innerText('.toast')), `${n} bonus annoncé`); await shot('gain');
    await p.evaluate(async () => { const { recordStars } = await import('./js/store.js'); recordStars('rythme/pas', 3, 15); recordStars('rythme/pas', 3, 25); recordStars('lecture/cle', 3, 1.8); recordStars('chant/tenue', 3, 12); });
    const s3 = await st(); ok(s3.pts === s2.pts + (kid ? 28 : 280), `${n} pas de second bonus`); ok(s3.records.rythme === 15, `${n} le meilleur record reste`);
    await p.evaluate((h) => { location.hash = h; }, kid ? '' : 'badges'); await p.waitForSelector('.missions'); ok(await p.$$eval('.missions .ok', (e) => e.length) === 3, `${n} trois missions faites`);
    await p.goto(`${U}#badges`); await p.waitForSelector('.badges'); ok(await p.$$eval('.badge.got', (e) => e.length) === (kid ? 1 : 3), `${n} badges gagnés`); await clean('badges'); await shot('badges');
    // Un autre jour : tout est gardé, les missions reviennent.
    await p.clock.setFixedTime(new Date(Date.now() + 3 * 864e5)); await p.goto(U + (kid ? '#' : '#badges')); await p.reload(); await p.waitForSelector('.missions'); ok(await p.$$eval('.missions .ok', (e) => e.length) === 0 && (await st()).pts === s3.pts, `${n} trois jours plus tard, rien n'est perdu`);
    await c.close();
  };
  const tel = { width: 360, height: 700 };
  await Promise.all(['enfant', 'adulte'].flatMap((m) => [run(m, 0, 0, tel, 'debut'), run(m, 5, m === 'enfant' ? 184 : 640, tel, 'milieu'), run(m, m === 'enfant' ? 10 : 11, 5000, tel, 'fin'), run(m, 7, 300, { width: 740, height: 360 }, 'horizontal'), run(m, 7, 300, { width: 1280, height: 800 }, 'ordi')]));
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
