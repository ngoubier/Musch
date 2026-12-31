// Parcours complet dans un navigateur. Lancer : npm i playwright && node tests/parcours.cjs [tel|tel-h|ordi|rythme-kid|rythme-adult|hors-ligne]
// Sans argument, tout est testé. Chaque partie peut tourner en parallèle des autres.
const { chromium } = require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const T={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png',mp3:'audio/mpeg',woff2:'font/woff2',webmanifest:'application/manifest+json'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]).replace(/^\/Musch\//,'/');if(p.endsWith('/'))p+='index.html';const f=path.join(__dirname,'..')+p;if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[f.split('.').pop()]||'text/plain'});r.end(fs.readFileSync(f))}).listen(0);
const part=process.argv[2];const run=n=>!part||part===n;
const U=`http://localhost:${srv.address().port}/Musch/`;const S=n=>path.join(__dirname,'captures',`${n.replace('/','-')}.png`);
let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 async function ctx(w,h,mode){const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:w<1000,deviceScaleFactor:1.5});const p=await c.newPage();p.on('pageerror',e=>ok(false,'erreur page '+e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('  console',m.text())});await p.goto(U);if(mode){await p.click('.start');await p.fill('input','Camille');await p.click(`.field .switch button >> nth=${mode==='kid'?0:1}`);await p.click('.go');await p.waitForSelector('.stage')}return{c,p}}
 const over=async(p,n)=>{/* innerWidth s'élargit avec la page en mode mobile : on compare à la largeur de l'écran */ok(await p.evaluate((w)=>document.documentElement.scrollWidth<=w&&[...document.querySelectorAll('.tile')].every((t)=>t.scrollWidth<=t.clientWidth),p.viewportSize().width),'pas de débordement '+n);ok(!/\b(false|undefined|null|NaN)\b/.test(await p.innerText('#app')),'textes propres '+n)};
 for(const [w,h,tag] of [[360,740,'tel'],[740,360,'tel-h'],[1280,800,'ordi']].filter(x=>run(x[2]))) for(const m of ['kid','adult']){
  const {c,p}=await ctx(w,h,m);const n=`${tag}-${m}`;
  await p.waitForTimeout(150);await p.screenshot({path:S(n+'-accueil')});await over(p,n+' accueil');
  for(const s of ['jouer','lecons','badges','joueurs','piano','batterie','oreille','rythme','son','son/atelier','orchestre','orchestre/dirige','orchestre/melodie','arrangement','arrangement/train','arrangement/chanson','accords','accords/chemin','accords/suite','composer','composer/nouveau','enrichis','enrichis/tour','enrichis/decouvrir','enrichis/suite','reglages']){await p.goto(U+'#'+s);await p.waitForTimeout(150);await over(p,n+' '+s);await p.screenshot({path:S(`${n}-${s}`)});}
  // morceau
  await p.goto(U+'#piano');await p.waitForTimeout(600);await p.click('.song >> nth=1');await p.waitForTimeout(100);await p.screenshot({path:S(n+'-morceau')});
  let k=0;while(await p.$('.key.next')&&k++<60){await p.evaluate(()=>{const e=document.querySelector('.key.next');const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.bottom-20;const o={bubbles:true,pointerId:1,clientX:x,clientY:y};document.elementFromPoint(x,y).dispatchEvent(new PointerEvent('pointerdown',o));document.dispatchEvent(new PointerEvent('pointerup',{...o}))})}
  ok(await p.$('.result .stars[aria-label^="3"]'),n+' morceau terminé en '+k+' notes');
  // oreille
  await p.goto(U+'#oreille');await p.click('.level >> nth=1');await p.waitForSelector('.choice');await p.waitForTimeout(200);await p.screenshot({path:S(n+'-question')});
  for(let i=0;i<8;i++){const q=await p.$('.choice:not(:disabled)');if(!q)break;await q.click();await p.waitForTimeout(120);if(i===0)await p.screenshot({path:S(n+'-reponse')});const s=await p.$('.feedback .btn');if(s){await s.click();await p.waitForTimeout(60)}else await p.waitForTimeout(1450)}
  ok(await p.$('.end'),n+' oreille terminée');await c.close();
 }
 // rythme : robot qui calibre puis joue
 for(const m of ['kid','adult'].filter(x=>run('rythme-'+x))){
  const {c,p}=await ctx(390,844,m);await p.goto(U+'#rythme');
  await p.click('.level >> nth=1');await p.waitForSelector('.calib .tap');await p.screenshot({path:S('calib-'+m)});
  const LAG=70;
  await p.evaluate(async(LAG)=>{const A=await import('./js/audio.js');window.A=A;window.hit=(el)=>el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));},LAG);
  await p.evaluate((LAG)=>{const el=document.querySelector('.calib .tap');const s=A.audio();window.hit(el);const n0=s.currentTime;/* clics à now+0.7+0.6i */ window.t0=n0+0.7;for(let i=0;i<12;i++){const aim=n0+0.7+i*0.6+LAG/1000;const loop=()=>{if(A.heardAt(performance.now())>=aim)hit(el);else setTimeout(loop,2)};loop()}},LAG);
  await p.waitForSelector('.calib .main',{timeout:15000});const off=await p.evaluate(()=>JSON.parse(localStorage['ecole-de-musique:v1']).offset);ok(Math.abs(off-0.07)<0.03,m+' calibrage '+Math.round(off*1000)+' ms pour 70 simulés');
  await p.click('.calib .main');await p.waitForSelector('.loop .lane svg');
  // Le robot frappe à l'allumage de la note, avec le même retard que la mesure. D : écart ajouté selon la note, null = ne pas frapper.
  await p.evaluate((LAG)=>{window.D=[0,0,0,0,0,0,0,0,0,0];window.on=true;let was=null;const f=()=>{const all=[...document.querySelectorAll('.loop ellipse,.loop .long,.loop .short')];const l=all.find(x=>x.classList.contains('lit'))||null;if(window.on&&l&&l!==was){const d=window.D[all.indexOf(l)];if(d!==null)setTimeout(()=>{const t=document.querySelector('.tap');if(t)hit(t)},LAG+d)}was=l;requestAnimationFrame(f)};f()},LAG);
  const pad=()=>p.innerText('.tap'),K=m==='kid';
  // Le premier niveau, du début à la fin.
  await p.goto(U+'#rythme/'+(K?'pas':'noires'));await p.waitForSelector('.tap.ready');await p.screenshot({path:S('rythme-pret-'+m),fullPage:true});
  await p.click('.tap');await p.waitForSelector('.tap.count');ok(/^[43]$/.test(await pad()),m+' compte à rebours '+await pad());
  await p.waitForSelector('.pips .ok',{timeout:20000});await p.screenshot({path:S('rythme-jeu-'+m),fullPage:true});
  // Entre deux motifs, la musique s'arrête jusqu'à ce qu'on relance.
  for(let i=2;i<5;i++){await p.waitForSelector('.tap.ready >> text=Motif suivant',{timeout:20000});ok((await p.innerText('.loop .row')).includes(`Motif ${i} sur 4`),m+` pause avant le motif ${i}`);if(i===2){await p.screenshot({path:S('rythme-pause-'+m),fullPage:true});await p.waitForTimeout(1800);ok(await p.$('.tap.ready')&&!(await p.$('.loop .lit')),m+' rien ne repart tout seul')}else await p.waitForTimeout(1350);await p.click('.tap');await p.waitForSelector('.tap.count')}
  await p.waitForSelector('.tap.ready',{timeout:20000});ok(await p.$('.loop .stars[aria-label^="3"]'),m+' niveau bien joué = 3 étoiles');console.log('  ',await p.innerText('.loop .lead'));await p.screenshot({path:S('rythme-fin-'+m),fullPage:true});
  ok(await p.evaluate(()=>{const f=JSON.parse(localStorage['ecole-de-musique:v1']).profils[0];return Object.values(f.jeu)[0].records.rythme<50}),m+' record d’écart gardé');
  await p.click('.tap',{force:true});await p.waitForTimeout(200);const h1=await p.evaluate(()=>location.hash);await p.waitForTimeout(1400);await p.click('.tap');await p.waitForTimeout(200);ok(h1!==await p.evaluate(()=>location.hash),m+' la suite attend un vrai geste, puis mène au niveau suivant');ok(await p.$('.lv .fini'),m+' niveau marqué réussi');
  await c.close();
  }
 // Les couleurs, l'écoute sans jouer, le départ et l'arrêt.
 for(const m of ['kid','adult'].filter(x=>run('rythme-'+x))){const K=m==='kid';
  const {c,p}=await ctx(360,700,m);await p.evaluate(()=>{const k='ecole-de-musique:v1',d=JSON.parse(localStorage[k]);d.calibrated=true;localStorage[k]=JSON.stringify(d)});await p.goto(U+'#rythme/'+(K?'cours':'silences'));await p.reload();await p.waitForSelector('.tap.ready');await over(p,m+' niveau');
  for(const l of K?['pas','chut','courschut','melange']:['noires','croches','contretemps','syncopes','doubles','tout']){await p.evaluate(l=>{location.hash='rythme/'+l},l);await p.waitForTimeout(60);await over(p,m+' '+l)}
  await p.evaluate(l=>{location.hash='rythme/'+l},K?'cours':'silences');await p.waitForTimeout(100);
  const down=()=>p.evaluate(()=>document.querySelector('.tap').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})));
  await down();await p.waitForSelector('.tap.count');await down();await p.waitForFunction(()=>/Chut|Silence|Tape|Frappez/.test(document.querySelector('.tap').textContent));await p.waitForTimeout(6500);
  ok(!(await p.$('.lane .m3'))&&!(await p.$('.pips .ok')),m+' écouter sans jouer ne compte pas de faute');
  await p.click('.aid >> nth=1');await p.waitForTimeout(120);ok(!(await p.$('.loop .lit:not(.cnt)')),m+' lumière coupée');await p.click('.aid >> nth=1');
  await p.evaluate(K=>{window.D=K?[0,85,150,null]:[0,75,130,null];let was=null;const f=()=>{const all=[...document.querySelectorAll('.loop ellipse,.loop .long,.loop .short')],l=all.find(x=>x.classList.contains('lit'))||null;if(l&&l!==was){const d=window.D[all.indexOf(l)];if(d!==null&&d!==undefined)setTimeout(()=>document.querySelector('.tap')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})),d)}was=l;requestAnimationFrame(f)};f()},K);
  await p.waitForFunction(()=>['m0','m1','m2','m3'].every(c=>document.querySelector('.lane .'+c)),0,{timeout:20000,polling:20}).then(()=>ok(true,m+' quatre couleurs'),()=>ok(false,m+' quatre couleurs'));await p.screenshot({path:S('rythme-couleurs-'+m),fullPage:true});
  await p.waitForTimeout(1200);ok(!(await p.$('.pips .ok')),m+' une note loupée : mesure non comptée');
  await p.click('.stop');ok((await p.innerText('.tap'))==='Commencer'&&(await p.innerText('.loop .row')).includes('Motif 1'),m+' arrêt');
  await p.setViewportSize({width:740,height:360});await over(p,m+' horizontal');ok(await p.evaluate(()=>{const a=document.querySelector('.tap').getBoundingClientRect(),b=document.querySelector('.loop .lane').getBoundingClientRect();return a.bottom<=innerHeight&&b.top>=0&&a.height>100}),m+' horizontal : portée et bouton visibles ensemble');await p.screenshot({path:S('rythme-h-'+m)});
  await p.keyboard.press('Space');await p.waitForSelector('.tap.count');ok(true,m+' la barre d’espace démarre');await p.click('.bar a');await p.waitForSelector('.levels');
  await c.close();}
 // hors ligne
 if(run('hors-ligne')){const {c,p}=await ctx(390,844,'kid');await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(1200);await c.setOffline(true);srv.close();srv.closeAllConnections();await p.reload();await p.click('.tabs a >> nth=1');await p.click('.t-piano');await p.waitForTimeout(500);ok(await p.$('.key'),'hors ligne : écran piano');ok(await p.evaluate(async()=>(await fetch('samples/p60.mp3')).ok),'hors ligne : sons');ok(await p.evaluate(async()=>(await fetch('samples/orc/violon55.mp3')).ok),'hors ligne : orchestre');await c.close();}
 await b.close();console.log('échecs',bad);process.exit(bad ? 1 : 0)})();
