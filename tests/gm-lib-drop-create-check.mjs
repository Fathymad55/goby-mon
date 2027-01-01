/* السحب من أي تاب في المكتبة على التايم لاين بينزّل عنصر حقيقي على المسار اللي
   المستخدم سابه عليه وفي وقت الإفلات — وبلاطات الخامات بقت ظاهرة أصلًا (كانت
   التصنيفات بتاخد 553px وتغطي الشبكة كلها)، وبلاطات النصوص بقت تتسحب (كانت
   من غير draggable ولا ondragstart خالص). */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8984,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8984/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));

/* بلاطة ظاهرة فعلاً: مركزها جوه شبكة المكتبة والضغط عليها بيوصلها (مش مغطاة) */
const visibleTile=async(tabId)=>{
 return await page.evaluate(async(tabId)=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t===tabId);
  if(!btn)return {err:'no tab'};
  btn.click();await s(1400);
  const grid=document.querySelector('#grid');const gr=grid.getBoundingClientRect();
  const tiles=[...document.querySelectorAll('#grid .it')];
  let vis=0,hit=null;
  for(const el of tiles){
   const bb=el.getBoundingClientRect();
   if(bb.top<gr.top+1||bb.bottom>gr.bottom-1||bb.height<20)continue;
   const cx=bb.left+bb.width/2,cy=bb.top+bb.height/2;
   const h=document.elementFromPoint(cx,cy);
   if(h&&(h===el||el.contains(h))){vis++;if(!hit)hit={x:cx,y:cy,txt:(el.textContent||'').trim().slice(0,24)};}
  }
  const head=document.querySelector('.stkHead');
  return {vis,hit,headH:head?Math.round(head.getBoundingClientRect().height):null,tiles:tiles.length};
 },tabId);
};

const dropOn=async(tabId,laneIdx,frac)=>{
 return await page.evaluate(async(tabId,laneIdx,frac)=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t===tabId);
  if(!btn)return {err:'no tab'};
  btn.click();await s(1400);
  const grid=document.querySelector('#grid');const gr=grid.getBoundingClientRect();
  const tiles=[...document.querySelectorAll('#grid .it')];
  const tile=tiles.find(e=>{const bb=e.getBoundingClientRect();if(bb.top<gr.top+1||bb.bottom>gr.bottom-1||bb.height<20)return false;
   const h=document.elementFromPoint(bb.left+bb.width/2,bb.top+bb.height/2);return h&&(h===e||e.contains(h));});
  if(!tile)return {err:'no visible tile'};
  const before=S.clips.length;
  /* دوسة فارة حقيقية = البلاطة تتحوّل draggable، زي ما بيحصل في البرنامج */
  const bb=tile.getBoundingClientRect();
  tile.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:bb.left+bb.width/2,clientY:bb.top+bb.height/2}));
  await s(40);
  const armed=tile.draggable;
  const dt=new DataTransfer();
  tile.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));
  await s(80);
  const pl=window.__TILEDRAG?{label:window.__TILEDRAG.label,tab:window.__TILEDRAG.tab}:null;
  const lane=document.querySelectorAll('.lane')[laneIdx];
  const lr=lane.getBoundingClientRect();
  const x=Math.round(lr.left+lr.width*frac),y=Math.round(lr.top+lr.height/2);
  const target=document.elementFromPoint(x,y)||lane;
  target.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
  await s(60);
  target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
  await s(900);
  const made=S.clips.filter(c=>c.__t===undefined&&false);
  const newest=S.clips[S.clips.length-1];
  const want=(typeof tlTimeAtX==='function')?+tlTimeAtX(x).toFixed(2):0;
  return {armed,pl,tileText:(tile.textContent||'').trim().slice(0,20),before,after:S.clips.length,
   clip:newest?{type:newest.type,track:newest.track,start:+newest.start.toFixed(2),dur:+newest.dur.toFixed(2)}:null,
   laneTrack:+lane.dataset.id,dropTime:+want.toFixed(2),plAfter:!!window.__TILEDRAG};
 },tabId,laneIdx,frac);
};

const stock=await visibleTile('stock');
ok('خامات: البلاطات ظاهرة ويمكن الضغط عليها (كانت مغطاة بقائمة التصنيفات)',stock.vis>=3,stock);
ok('خامات: قائمة التصنيفات في سطر واحد ومش واخدة الشاشة',stock.headH!=null&&stock.headH<=130,stock);

const textTile=await page.evaluate(async()=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t==='text');btn.click();await s(1400);
 const grid=document.querySelector('#grid');const gr=grid.getBoundingClientRect();
 const tiles=[...document.querySelectorAll('#grid .it')];
 const el=tiles.find(e=>{const bb=e.getBoundingClientRect();return bb.top>gr.top+1&&bb.bottom<gr.bottom-1;});
 if(!el)return {err:'no tile'};
 const bb=el.getBoundingClientRect();
 el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:bb.left+bb.width/2,clientY:bb.top+bb.height/2}));
 const afterArm=el.draggable;
 return {draggableBefore:afterArm,hasOwnHandler:!!el.ondragstart};
});
ok('نصوص: البلاطة بقت تتسحب (كانت من غير draggable)',textTile.draggableBefore!==false||textTile.hasOwnHandler===true,textTile);

const dText=await dropOn('text',3,0.4);
ok('نصوص: الإفلات على مسار 4 بينزّل كليب نص',dText.after===dText.before+1&&dText.clip&&dText.clip.type==='text',dText);
ok('نصوص: الكليب نزل على المسار اللي اتحط عليه',dText.clip&&dText.clip.track===dText.laneTrack,dText);
ok('نصوص: الكليب نزل في وقت الإفلات (مش عند المؤشر)',dText.clip&&Math.abs(dText.clip.start-dText.dropTime)<0.6,{got:dText.clip&&dText.clip.start,want:dText.dropTime});
ok('نصوص: السحب بيتفضى بعد الإفلات',dText.plAfter===false,dText);

const dBg=await dropOn('bg',5,0.25);
/* الخلفية عندها سياسة خاصة في البرنامج (بتستبدل اللي قبلها وبتقعد على مسار الخلفية)،
   فالمهم هنا إنها بتنزل فعلًا وفي وقت الإفلات. */
ok('خلفيات: الإفلات بينزّل كليب في وقت الإفلات',dBg.after===dBg.before+1&&dBg.clip&&Math.abs(dBg.clip.start-dBg.dropTime)<0.6,dBg);

const dStock=await dropOn('stock',2,0.5);
ok('خامات: الإفلات بينزّل عنصر خامات',dStock.after===dStock.before+1,dStock);

ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
