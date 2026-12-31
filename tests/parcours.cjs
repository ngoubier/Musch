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
 const over=async(p,n)=>{ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'pas de débordement '+n);ok(!/\b(false|undefined|null|NaN)\b/.test(await p.innerText('#app')),'textes propres '+n)};
 for(const [w,h,tag] of [[360,740,'tel'],[740,360,'tel-h'],[1280,800,'ordi']].filter(x=>run(x[2]))) for(const m of ['kid','adult']){
  const {c,p}=await ctx(w,h,m);const n=`${tag}-${m}`;
  await p.waitForTimeout(150);await p.screenshot({path:S(n+'-accueil')});await over(p,n+' accueil');
  for(const s of ['jouer','lecons','badges','joueurs','piano','batterie','oreille','rythme','son','son/atelier','reglages']){await p.goto(U+'#'+s);await p.waitForTimeout(150);await over(p,n+' '+s);await p.screenshot({path:S(`${n}-${s}`)});}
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
  await p.click('.calib .main');await p.waitForSelector('.lane svg');
  // espionne les coups de caisse claire via l'affichage : on suit la tête de lecture
  await p.evaluate(async(LAG)=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms));const tap=()=>document.querySelector('.tap');let prev=0;
    const X=b=>28+b*90;window.run=(async()=>{while(tap()){
      const mine=document.querySelector('.game').classList.contains('mine');const hd=document.querySelector('.head');if(!mine||!hd){prev=-9;await wait(2);continue}
      const x=Number(/translate\(([-\d.]+)/.exec(hd.getAttribute('transform')||'translate(0')[1]);
      const xs=[...document.querySelectorAll('.score ellipse')].map(e=>+e.getAttribute('cx')).concat([...document.querySelectorAll('.score rect')].map(e=>+e.getAttribute('x')+10));
      if(xs.some(v=>v>prev&&v<=x+0.5))setTimeout(()=>{const t=tap();t&&hit(t)},LAG);prev=x+0.5;await new Promise(requestAnimationFrame)}})()},LAG);
  await p.waitForTimeout(m==='kid'?8500:7000);await p.screenshot({path:S('jeu-'+m)});
  await p.waitForSelector('.end',{timeout:40000});await p.screenshot({path:S('fin-'+m)});console.log('  ',(await p.innerText('.end')).replace(/\n/g,' | '));
  ok(await p.$('.end .stars[aria-label^="3"]'),m+' rythme bien joué = 3 étoiles');
  // sans jouer
  await p.click('.end .main');await p.waitForSelector('.lane svg');await p.waitForSelector('.end',{timeout:40000});ok(await p.$('.end .stars[aria-label^="0"]'),m+' sans jouer = 0 étoile');
  await c.close();}
 // hors ligne
 if(run('hors-ligne')){const {c,p}=await ctx(390,844,'kid');await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(1200);await c.setOffline(true);srv.close();srv.closeAllConnections();await p.reload();await p.click('.tabs a >> nth=1');await p.click('.t-piano');await p.waitForTimeout(500);ok(await p.$('.key'),'hors ligne : écran piano');ok(await p.evaluate(async()=>(await fetch('samples/p60.mp3')).ok),'hors ligne : sons');await c.close();}
 await b.close();console.log('échecs',bad);process.exit(bad ? 1 : 0)})();
