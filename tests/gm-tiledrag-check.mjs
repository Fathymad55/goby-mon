/* كل بلاطات المكتبة تتسحب على التايم لاين وتتطبّق على الكليب اللي تحت المؤشر،
   والكليك يفضل شغال. بيغطي: انتقالات · حركة · بريسيتات الحركة · مؤثرات بصرية · فلاتر. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
import { seedClips } from './_seed.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8983,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8983/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
await seedClips(page, ['text', 'shape', 'bg', 'audio', 'fx']);
await new Promise(r=>setTimeout(r,600));
await new Promise(r=>setTimeout(r,2600));

const drag=async(tabId,tileText)=>{
 return await page.evaluate(async(tabId,tileText)=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t===tabId);
  if(!btn)return {err:'no tab'};
  btn.click();await s(900);
  const tiles=[...document.querySelectorAll('#grid .it')];
  const tile=tiles.find(t=>t.textContent.trim()===tileText)||tiles.find(t=>t.textContent.trim().startsWith(tileText));
  if(!tile)return {err:'no tile',have:tiles.slice(0,8).map(t=>t.textContent.trim())};
  const c=S.clips.find(x=>x.type==='text')||S.clips[0];
  const el=[...document.querySelectorAll('.clip')].find(n=>+n.dataset.id===c.id);
  const snapOf=()=>JSON.stringify({kf:c.kf?Object.keys(c.kf):null,filt:c.filt,trIn:c.trIn,trOut:c.trOut,anim:(c.p&&c.p.anim)||null});
  const before=snapOf();
  const dt=new DataTransfer();
  tile.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));
  await s(150);
  const pl=window.__TILEDRAG?{label:window.__TILEDRAG.label,tab:window.__TILEDRAG.tab}:null;
  const r=el.getBoundingClientRect(),x=Math.round(r.left+r.width*0.4),y=Math.round(r.top+r.height/2);
  el.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
  await s(120);
  const overlayVisible=(()=>{const o=document.querySelector('.dropOv,.dropOverlay,#dropOv,#gmDropHint');return o?getComputedStyle(o).display!=='none':null})();
  el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
  /* المتصفح بيبعت dragend بعد الإفلات دايمًا — الفحص كان بيسيبه فالحالة تفضل معلّقة */
  tile.dispatchEvent(new DragEvent('dragend',{bubbles:true,cancelable:true,dataTransfer:dt}));
  await s(600);
  return {tile:tile.textContent.trim(),drag:!!tile.ondragstart,pl,before,after:snapOf(),changed:before!==snapOf(),
   cleared:!window.__TILEDRAG,overlayVisible,applied:!!(c.kf&&Object.keys(c.kf).length)||c.filt!=='none'||c.trIn!=='none'};
 },tabId,tileText);
};
const R={};
R.trans=await drag('trans','انزلاق يسار');
R.an=await drag('an','دخول: تلاشي');
R.cam=await drag('gmpre','تكبير للداخل');
R.txt=await drag('gmpre','ظهور تدريجي');
R.vfx=await drag('vfx','دافئ');
R.filt=await drag('filt','أبيض وأسود');

ok('انتقالات: البلاطة تتسحب وتتطبّق على الكليب',R.trans.changed===true,R.trans);
ok('حركة: البلاطة تتسحب وتتطبّق',R.an.changed===true,R.an);
ok('بريسيتات الحركة (كاميرا): البلاطة تتسحب وتتطبّق (كيفريمز)',R.cam.changed===true&&R.cam.drag===true,R.cam);
ok('بريسيتات الحركة (نص): البلاطة تتسحب وتتطبّق',R.txt.changed===true,R.txt);
ok('مؤثرات بصرية: البلاطة تتسحب وتتطبّق',R.vfx.changed===true&&R.vfx.drag===true,R.vfx);
ok('فلاتر: البلاطة تتسحب وتتطبّق',R.filt.changed===true,R.filt);
ok('كل بلاطة بتتسحب بتحدد هدفها (label/tab)',[R.trans,R.an,R.cam,R.txt,R.vfx,R.filt].every(r=>r.pl&&r.pl.label&&r.pl.tab),
 {trans:R.trans.pl,an:R.an.pl,cam:R.cam.pl,vfx:R.vfx.pl});
ok('بعد الإفلات السحب بيتفضى',[R.trans,R.an,R.cam,R.txt,R.vfx,R.filt].every(r=>r.cleared===true));
/* الكليك لسه شغال على بريسيتات الحركة */
const CL=await page.evaluate(async()=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t==='gmpre');btn.click();await s(900);
 const c=S.clips.find(x=>x.type==='text')||S.clips[0];
 S.sel=c.id;S.msel=[c.id];buildTL();await s(200);
 const before=JSON.stringify(c.kf?Object.keys(c.kf):null);
 const tile=[...document.querySelectorAll('#grid .it')].find(t=>t.textContent.trim()==='تصغير للخارج');
 if(!tile)return {err:'no tile'};
 tile.click();await s(500);
 return {before,after:JSON.stringify(c.kf?Object.keys(c.kf):null),kf:c.kf?Object.keys(c.kf):null};
});
ok('الكليك على بلاطة البريسيت لسه بيطبّق',!!CL.kf&&CL.kf.length>0,CL);
/* كليب الصوت مالوش شكل على الكانفس (مسار الرسم بيستثنيه)، فالبريسيت لازم يرفض بوضوح
   وما يكتبش كيفريمز وهمية — بالكليك وبالسحب على التايم لاين. */
const AU=await page.evaluate(async()=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const c=S.clips.find(x=>x.type==='audio');
 if(!c)return {skip:true};
 const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t==='gmpre');btn.click();await s(900);
 /* كليب الصوت بيوصله كائن kf فاضي من فتح أي تاب مكتبة (سلوك قديم في app.js)،
    فالمقارنة على مسارات الكيفريمز نفسها مش على وجود الكائن */
 const snapOf=()=>JSON.stringify({kf:Object.keys(c.kf||{}).sort(),filt:c.filt,trIn:c.trIn,trOut:c.trOut});
 const out={};
 /* ١) كليك */
 S.sel=c.id;S.msel=[c.id];buildTL();await s(250);
 out.clickBefore=snapOf();
 const tile=[...document.querySelectorAll('#grid .it')].find(t=>t.textContent.trim()==='تكبير للداخل');
 if(!tile)return {err:'no tile'};
 tile.click();await s(400);
 out.clickAfter=snapOf();
 out.clickToast=String((document.getElementById('toast')||{}).textContent||'');
 /* ٢) سحب على كليب الصوت */
 const el=[...document.querySelectorAll('.clip')].find(n=>+n.dataset.id===c.id);
 if(!el)return Object.assign(out,{err:'no clip el'});
 const dt=new DataTransfer();
 tile.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));
 await s(150);
 const r=el.getBoundingClientRect(),x=Math.round(r.left+r.width*0.4),y=Math.round(r.top+r.height/2);
 el.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
 await s(120);
 el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
 tile.dispatchEvent(new DragEvent('dragend',{bubbles:true,cancelable:true,dataTransfer:dt}));
 await s(500);
 out.dropAfter=snapOf();
 out.dropToast=String((document.getElementById('toast')||{}).textContent||'');
 out.cleared=!window.__TILEDRAG;
 return out;
});
ok('كليب الصوت (كليك): البريسيت بيرفض بوضوح وما بيكتبش كيفريمز',AU.skip||(AU.clickBefore===AU.clickAfter&&/صوت/.test(AU.clickToast||'')),AU);
ok('كليب الصوت (سحب): ما بيتطبّقش عليه بردو',AU.skip||(AU.clickBefore===AU.dropAfter&&/صوت/.test(AU.dropToast||'')&&AU.cleared===true),AU);
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
