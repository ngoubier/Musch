// Studio : enregistrer un instrument et le micro, écouter, partager, effacer. Sauvegarder et reprendre les profils. Lancer : node tests/studio.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; const f = path.join(__dirname, '..') + p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const U = `http://localhost:${srv.address().port}/`, KEY = 'ecole-de-musique:v1';
let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
// Lit un WAV : durée, niveau, note dominante.
function wav(b) {
  const rate = b.readUInt32LE(24), n = (b.length - 44) / 2, x = Array.from({ length: n }, (_, i) => b.readInt16LE(44 + i * 2) / 32768);
  const top = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  const power = (hz) => { let a = 0, c = 0; for (let i = 0; i < n; i++) { a += x[i] * Math.cos((2 * Math.PI * hz * i) / rate); c += x[i] * Math.sin((2 * Math.PI * hz * i) / rate); } return Math.hypot(a, c) / n; };
  return { head: b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), secs: n / rate, top, power };
}
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const open = async (m, size = { width: 360, height: 700 }, seed = true) => {
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block', acceptDownloads: true });
    if (seed) await c.addInitScript(({ KEY, m }) => { if (!localStorage[KEY]) localStorage[KEY] = JSON.stringify({ mode: m, voice: false, calibrated: true, best: { [`${m}/lecons/silence`]: 2 }, jeu: { [m]: { pts: 120, jours: {}, joue: {}, records: {}, vus: [], bonus: '' } } }); sessionStorage.joueur ||= m; }, { KEY, m });
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => ok(false, `${m} erreur ${e.message}`));
    return p;
  };
  const clean = async (p, n) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .bar h1')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre`); await p.screenshot({ path: path.join(__dirname, 'captures', `studio-${n}.png`), fullPage: true }); };
  const read = async (d) => fs.readFileSync(await d.path());
  const studio = async (m) => {
    const kid = m === 'enfant', p = await open(m, kid ? { width: 360, height: 640 } : { width: 1280, height: 800 });
    // Téléphone sans partage de fichiers : on télécharge.
    await p.addInitScript(() => { navigator.canShare = () => false; });
    await p.goto(`${U}#piano`); await p.waitForSelector('.piece'); ok(!await p.$('.rec'), `${m} pas de rond rouge dans un menu`);
    await p.goto(`${U}#piano/libre`); await p.waitForSelector('.key'); await p.evaluate(async () => { await (await import('./js/audio.js')).loadPiano(); });
    await p.click('.rec'); await p.waitForSelector('.rec.on >> text=0:0'); await clean(p, `${m}-en-cours`);
    await p.evaluate(async () => { const a = await import('./js/audio.js'); a.playNote(69, { duration: 0.8 }); }); await p.waitForTimeout(1300);
    await p.click('.rec'); await p.click('.toast a'); await p.waitForSelector('.take'); ok(await p.inputValue('.take input') === 'Piano 1', `${m} prise nommée`); await p.waitForTimeout(100); await clean(p, `${m}-liste`);
    const down = async () => { const w = p.waitForEvent('download'); await p.click('.take .btn >> nth=0'); if (kid) { await p.waitForSelector('.gate'); await p.fill('.gate input', '1'); await p.click('.gate .btn'); ok(await p.$('.gate'), 'enfant : une mauvaise réponse ne partage rien'); await clean(p, 'enfant-question'); const [a, c] = (await p.innerText('.gate strong')).match(/\d+/g).map(Number); await p.fill('.gate input', String(a * c)); await p.click('.gate .btn'); } return w; };
    await p.fill('.take input', 'Été à Zoé !'); await p.press('.take input', 'Tab');
    const d = await down(), w = wav(await read(d)); ok(d.suggestedFilename() === 'ete-a-zoe.wav', `${m} fichier ${d.suggestedFilename()}`);
    ok(w.head === 'RIFFWAVE' && w.secs > 1.2 && w.secs < 4 && w.top > 0.05 && w.power(440) > 8 * w.power(520), `${m} WAV de ${w.secs.toFixed(1)} s, le la est dedans, niveau ${w.top.toFixed(2)}`);
    await p.click('.take .hear'); ok(await p.$('.take .hear.on'), `${m} écoute`); await p.waitForFunction(() => !document.querySelector('.hear.on')); ok(true, `${m} fin de l'écoute`);
    // Quitter l'écran pendant la prise ne la perd pas.
    await p.goto(`${U}#batterie`); await p.waitForSelector('.pad'); await p.click('.rec'); await p.waitForSelector('.rec.on >> text=0:0'); await p.evaluate(async () => (await import('./js/audio.js')).playDrum('snare')); await p.waitForTimeout(500);
    await p.goto(`${U}#jouer`); await p.click('.toast a'); await p.waitForFunction(() => document.querySelectorAll('.take').length === 2); ok((await p.$$eval('.take input', (e) => e.map((x) => x.value))).join() === 'Batterie 1,Été à Zoé !', `${m} prise gardée en quittant l'écran`);
    // Silence, puis micro (l'appareil simulé émet des bips).
    await p.goto(`${U}#batterie`); await p.click('.rec'); await p.waitForSelector('.rec.on >> text=0:0'); await p.waitForTimeout(300); await p.click('.rec'); await p.waitForSelector('.toast >> text=Aucun son'); ok(true, `${m} le silence n'est pas gardé`);
    await p.goto(`${U}#studio`); await p.waitForSelector('.take'); await p.click('.go'); await p.waitForSelector('.go.live'); await p.waitForTimeout(1800); await clean(p, `${m}-micro`); await p.click('.go'); await p.waitForFunction(() => document.querySelectorAll('.take').length === 3); ok(await p.inputValue('.take input') === 'Au micro 1', `${m} prise au micro`); ok(!await p.$('.live') && !await p.isVisible('.meter'), `${m} micro coupé`);
    await p.click('.take .btn >> nth=1'); ok((await p.$$('.take')).length === 3, `${m} effacer demande confirmation`); await p.click('.take .btn >> nth=1'); await p.waitForFunction(() => document.querySelectorAll('.take').length === 2); ok(true, `${m} effacé`);
    await p.reload(); await p.waitForSelector('.take'); ok((await p.$$('.take')).length === 2, `${m} prises retrouvées après rechargement`);
    await p.context().close();
  };
  const backup = async () => {
    const p = await open('adulte'); await p.goto(U); await p.waitForSelector('.stage');
    await p.evaluate(async () => { const s = await import('./js/store.js'); s.editProfile('adulte', { nom: '<i>Ana</i>' }); s.addProfile({ nom: 'Léo', mode: 'enfant', pic: 2 }); s.recordStars('piano/jacques', 3); });
    await p.goto(`${U}#reglages`); await p.waitForSelector('text=Sauvegarder'); await clean(p, 'reglages');
    const w = p.waitForEvent('download'); await p.click('.btn >> text="Sauvegarder"'); const d = await w, file = await d.path(), raw = JSON.parse(fs.readFileSync(file)); ok(/^ecole-de-musique-\d{4}-\d\d-\d\d\.json$/.test(d.suggestedFilename()) && raw.profils.length === 2, `fichier ${d.suggestedFilename()}`);
    // Appareil neuf : reprise dès la première page.
    const q = await open('neuf', { width: 360, height: 700 }, false); await q.goto(U); await clean(q, 'premiere-page');
    const load = async (x, content) => x.setInputFiles('input[type=file]', content === undefined ? file : { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(content) });
    await load(q, 'pas du json'); await q.waitForSelector('.toast >> text=pas une sauvegarde'); ok(!await q.$('.faces'), 'fichier étranger refusé');
    await load(q); await q.waitForSelector('.faces'); ok((await q.innerText('.faces')).includes('<i>Ana</i>') && (await q.innerText('.faces')).includes('Léo'), 'profils retrouvés sur un appareil neuf'); await clean(q, 'reprise');
    await q.click('.faces button >> nth=0'); await q.waitForSelector('.stage'); await q.click('.tabs a >> nth=3'); ok(/120 points/.test(await q.innerText('.lvl')), 'points retrouvés');
    // Progression des deux côtés : on garde le meilleur.
    await p.evaluate(async () => { const s = await import('./js/store.js'); s.pick('adulte'); s.state.best['adulte/lecons/cadence'] = 3; s.state.best['adulte/lecons/silence'] = 1; s.state.jeu.adulte.pts = 500; s.save(); });
    await p.goto(`${U}#jouer`); await p.goto(`${U}#reglages`); await load(p); await p.waitForSelector('text=progressions retrouvées');
    const s = await p.evaluate((K) => JSON.parse(localStorage[K]), KEY), a = s.profils.find((x) => x.id === 'adulte'); ok(s.profils.length === 2 && a.best['adulte/lecons/silence'] === 2 && a.best['adulte/lecons/cadence'] === 3 && a.jeu.adulte.pts === 500, 'reprise : le meilleur des deux côtés');
    await load(p, JSON.stringify({ app: 'ecole-de-musique', profils: [{ id: 'x"><b>', nom: 'A', mode: 'adulte' }, { id: 'mal', nom: 'Mal', mode: 'enfant', pic: 'x', best: { a: 'NaN', b: 99, c: 2 }, sons: ['z'], jeu: { enfant: { pts: 'beaucoup' } } }] })); await p.waitForSelector('text=Mal : progression retrouvée');
    const t = (await p.evaluate((K) => JSON.parse(localStorage[K]), KEY)).profils; ok(t.length === 3 && t[2].pic === 0 && JSON.stringify(t[2].best) === '{"c":2}' && !t[2].sons.length && t[2].jeu.enfant.pts === 0, 'fichier abîmé : seules les valeurs valables sont gardées');
    await q.context().close(); await p.context().close();
  };
  (await Promise.allSettled([studio('enfant'), studio('adulte'), backup()])).forEach((r) => { if (r.status === 'rejected') ok(false, r.reason.message.split('\n').slice(0, 4).join(' ')); });
  await b.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
})();
