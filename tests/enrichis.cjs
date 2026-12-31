// Accords enrichis : notes, phrases, suite, tour de l'enfant, jeux. Lancer : node tests/enrichis.cjs [kid|adult]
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
    const clean = async (t) => { ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !/\b(undefined|null|NaN|false)\b/.test(document.body.innerText) && [...document.querySelectorAll('.btn, .level, .choice, .seg button, .kinds button, .tones > *, .phr button, .tower button')].every((x) => x.scrollWidth <= x.clientWidth + 1)), `${n} écran propre ${t}`); await p.screenshot({ path: path.join(__dirname, 'captures', `coul-${m}-${w}-${t}.png`), fullPage: true }); };
    const loudest = async (ms) => { let top = 0; for (const t = Date.now(); Date.now() - t < ms;) { top = Math.max(top, await p.evaluate(() => window.loud())); await p.waitForTimeout(30); } return top; };
    const silent = async (t) => { await p.waitForTimeout(1900); ok(await loudest(150) < 0.002, `${n} silence ${t}`); };
    const profile = () => p.evaluate((K) => JSON.parse(localStorage[K]).profils?.[0], KEY);
    const text = (t) => p.click(`#app >> text="${t}"`);
    // Répond aux quatre questions ; wrong : numéros des questions à rater.
    const answer = async (id, wrong = []) => {
      for (let q = 0; q < 4; q++) {
        const but = await p.getAttribute('.coul', 'data-but');
        ok(await loudest(900) > 0.01, `${n} ${id} question ${q + 1} : ${but} sonne`);
        await p.click(wrong.includes(q) ? `.choice:not([data-id="${but}"])` : `.choice[data-id="${but}"]`);
        ok(await p.$(`.choice.right[data-id="${but}"]`), `${n} ${id} la bonne réponse est montrée`);
        if (!q) await clean(`${id}-reponse`);
        await p.click('.feedback .btn');
      }
    };

    const best = async (id) => (await profile())?.best[`${kid ? 'enfant' : 'adulte'}/enrichis/${id}`];
    const peak = async (ms) => { await loudest(ms); const x = await p.evaluate(() => window.top1); ok(x < 0.99, `${n} pas de saturation, crête ${x.toFixed(2)}`); };
    await p.goto(U + '#jouer'); await p.click('.t-enrichis'); await p.waitForSelector('.level'); await clean('menu');
    await p.click('.level >> nth=0');
    if (kid) {
      const says = async (t) => { const x = await p.innerText('.say'); ok(x.includes(t), `${n} dit : ${x}`); }, floors = () => p.$$eval('.tower button', (b) => b.map((x) => x.textContent).join(' '));
      const more = () => p.click('.two [data-f=s1]'), form = (x) => p.click(`.seg [data-f=${x}]`), over = () => p.waitForFunction(() => !document.querySelector('.tower .lit'), 0, { timeout: 9000 });
      await p.waitForSelector('.tower'); await clean('tour'); ok(await floors() === 'do mi sol' && await p.$('[data-f="s-1"]:disabled'), `${n} trois étages au départ`);
      await more(); ok(await loudest(700) > 0.01, `${n} la tour sonne`); ok(await p.$('.tower .lit'), `${n} l'étage joué est entouré`); await more(); await more(); await says('magique'); ok(await floors() === 'do mi sol si ré fa♯' && await p.$('[data-f=s1]:disabled'), `${n} six étages au plus`); await clean('tour-haute'); await p.waitForSelector('.tower .lit'); await over();
      await form('serre'); await says('suspense'); ok(await floors() === 'do mi♭ sol♭ la', `${n} tour serrée`); await clean('tour-serree'); await p.waitForSelector('.tower .lit'); await over(); ok(await best('tour') === 1, `${n} deux formes, 1 étoile`);
      for (const x of ['etire', 'triste']) { await form(x); await clean(`tour-${x}`); await p.waitForSelector('.tower .lit'); await over(); } ok(await best('tour') === 3, `${n} quatre formes, 3 étoiles`); await peak(100);
      await text('Écouter ma tour'); await p.waitForTimeout(400); await p.click('.bar a'); await p.waitForSelector('.level'); await silent('après retour');
      await p.click('.level >> nth=1'); await p.waitForSelector('.choice'); await answer('devine', [1]); ok(await p.$('.end .stars[aria-label^="2"]'), `${n} une erreur, 2 étoiles`); await text('Recommencer'); await answer('devine'); ok((await p.innerText('.toast')).includes('Architecte'), `${n} badge`);
    } else {
      const notes = () => p.$$eval('.tones > *', (b) => b.map((x) => x.firstChild.textContent).join(' ')), kind = (k) => p.click(`.kinds [data-f="k${k}"]`), fam = (i) => p.click(`.seg [data-f=f${i}]`), root = (r) => p.click(`.seg [data-f=r${r}]`);
      // Chaque note écrite doit correspondre à la note jouée, dans les six tonalités.
      if (w === 360) ok(await p.evaluate(async () => { const { KINDS, spell } = await import('./js/colors.js'); const V = { do: 0, ré: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 }, D = { 1: 0, m3: 3, M3: 4, 4: 5, d5: 6, 5: 7, a5: 8, d7: 9, m7: 10, M7: 11, 9: 14, 11: 17, 13: 21 }, G = { m3: 3, M3: 3, d5: 5, a5: 5, d7: 7, m7: 7, M7: 7 }; return Object.keys(KINDS).length === 16 && Object.values(KINDS).every((k) => k[2].split(' ').every((id) => [0, 2, 5, 7, 9, 10].every((r) => { const s = spell(r, G[id] || Number(id), D[id]), v = V[s.replace(/[♭♯]/g, '')] - (s.split('♭').length - 1) + (s.split('♯').length - 1); return (v + 24) % 12 === (r + D[id]) % 12; }))); }), `${n} les notes écrites sont celles des 16 accords`);
      await p.waitForSelector('.kbd'); await clean('decouvrir'); ok(await notes() === 'do mi sol si♭' && (await p.$$('.kbd .on')).length === 4, `${n} do 7 au clavier`);
      await kind('dim7'); ok(await loudest(700) > 0.01, `${n} l'accord sonne`); ok(await notes() === 'do mi♭ sol♭ si♭♭' && (await p.innerText('.tones')).includes('(la)'), `${n} septième diminuée`); await clean('dim7'); await p.waitForSelector('.kbd .lit');
      for (const [f, ks] of [[0, ['dim', 'aug', 'sus4']], [2, ['maj9']], [3, ['m11', '13']]]) { await fam(f); for (const k of ks) { await kind(k); await clean(`${k}`); } }
      ok(await notes() === 'do mi sol si♭ ré la', `${n} treizième sans onzième`); await root(10); ok(await notes() === 'si♭ ré fa la♭ do sol', `${n} si♭ 13`); await clean('sib13'); await root(2); ok((await p.innerText('.nom')).includes('Ré'), `${n} ré 13`);
      await text('Dans une phrase'); await p.waitForSelector('.phr .lit'); await peak(2500); await p.waitForFunction(() => document.querySelector('.note.center').textContent.endsWith(': 1 sur 16'), 0, { timeout: 9000 }); ok(true, `${n} accord compté après la phrase`);
      await p.evaluate(async () => { const { state, save } = await import('./js/store.js'); const { KINDS } = await import('./js/colors.js'); save({ enrichis: { ...state.enrichis, vus: Object.keys(KINDS).filter((k) => k !== 'sus4') } }); });
      await fam(0); await kind('sus4'); await text('Dans une phrase'); await p.waitForFunction(() => document.querySelector('.note.center').textContent.endsWith(': 16 sur 16'), 0, { timeout: 9000 }); ok(await best('decouvrir') === 3, `${n} seize accords, 3 étoiles`);
      await p.reload(); await p.waitForSelector('.nom'); ok((await p.innerText('.nom')).includes('Ré'), `${n} fondamentale gardée`);
      await p.evaluate(async () => { const { save } = await import('./js/store.js'); save({ names: 'en' }); }); await root(10); ok((await p.innerText('.nom')).includes('B♭7'), `${n} noms anglais`); await p.evaluate(async () => { const { save } = await import('./js/store.js'); save({ names: 'do' }); });
      await p.click('.bar a'); await p.waitForSelector('.level'); await silent('après retour'); await p.click('.level >> nth=1'); await p.waitForSelector('.phr'); await clean('suite');
      await p.click('.phr [data-f=p3]'); await kind(3); ok(await loudest(600) > 0.01, `${n} l'accord enrichi sonne`); ok((await p.innerText('.phr')).includes('Sol\u00a013'), `${n} sol 13 dans la suite`); await p.click('.seg [data-f=a2]'); await p.waitForSelector('.phr .lit[data-f=p1]', { timeout: 6000 }); await kind(3); ok(await p.$('.phr .lit'), `${n} la boucle continue pendant les changements`); await clean('suite-9e');
      await p.waitForFunction(() => document.querySelector('.toast')?.textContent.includes('points'), 0, { timeout: 12000 }); ok(await best('suite') === 3, `${n} suite enrichie, 3 étoiles`); await peak(300); await text('Arrêter'); await silent('après arrêt');
      await p.reload(); await p.waitForSelector('.phr'); ok((await p.innerText('.phr')).includes('Sol\u00a013'), `${n} suite gardée`); await p.click('.bar a');
      for (const [i, id] of [[2, 'oreille3'], [3, 'oreille7'], [4, 'oreille9']].filter((x) => w === 360 || x[0] === 3)) { await p.click(`.level >> nth=${i}`); await p.waitForSelector('.choice'); await answer(id); ok(await best(id) === 3, `${n} ${id} sans faute, 3 étoiles`); if (i === 3) ok((await p.innerText('.toast')).includes('Coloriste'), `${n} badge`); await text('Autres exercices'); await p.waitForSelector('.level'); }
    }
    await c.close();
  })));
  await b.close(); console.log('échecs', bad); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
