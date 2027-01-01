/* فحص: هيدر تاب الخامات (الستوك) مش بيغطي البلاطات، ولستة الفئات مقفولة وبتتقفل
   أول ما يختار. كان الهيدر sticky وجواه ٣٣ اسم فئة مفتوحين، فطوله ٦٢٣ بكسل في
   لوح ٤٢٠ وبيغطي الستوك كله. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9002,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage();await page.setViewport({width:1600,height:900});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:9002/index.html',{waitUntil:'load',timeout:180000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:180000});
await new Promise(r=>setTimeout(r,2600));
/* افتح تاب الخامات */
await page.evaluate(async()=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  let t=document.querySelector('#uiTabs .u-tab[data-t="stock"]');
  if(!t){const c=[...document.querySelectorAll('#uiCats .u-cat')].find(x=>/خامات|stock/i.test(x.textContent));if(c){c.click();await s(600)}t=document.querySelector('#uiTabs .u-tab[data-t="stock"]')}
  if(t)t.click();await s(1800);
});
const m=()=>page.evaluate(()=>{
  const g=document.getElementById('grid'); const head=g&&g.querySelector('.stkHead');
  if(!g||!head) return {no:true};
  const R=e=>{const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}};
  const chips=g.querySelector('.stkChips');
  const gr=R(g), hr=R(head);
  const tiles=[...g.querySelectorAll('.stkBody .it')];
  let covered=0, sample=null;
  tiles.forEach(t=>{const r=t.getBoundingClientRect();
    const ox=Math.min(hr.r,r.right)-Math.max(hr.l,r.left), oy=Math.min(hr.b,r.bottom)-Math.max(hr.t,r.top);
    if(ox>2&&oy>2){covered++; if(!sample)sample={t:(t.textContent||'').trim().slice(0,20),oy:Math.round(oy)}}});
  return {pos:getComputedStyle(head).position, headH:Math.round(hr.h), gridH:Math.round(gr.h),
    chipsHidden:!chips||chips.hidden||getComputedStyle(chips).display==='none',
    chipsH:chips?Math.round(chips.getBoundingClientRect().height):0,
    tiles:tiles.length, covered, sample, scrollH:g.scrollHeight, clientH:g.clientHeight};
});
const a=await m();
ok('تاب الخامات فتح وفيه بلاطات', !a.no && a.tiles>0, {tiles:a&&a.tiles});
ok('الهيدر مش لاصق (static مش sticky)', a.pos!=='sticky', a.pos);
ok('ارتفاع الهيدر صغير (≤120 بكسل و≤35% من اللوح)', a.headH<=120 && a.headH<=a.gridH*0.35, {headH:a.headH,gridH:a.gridH});
ok('لستة الفئات مقفولة في الوضع الافتراضي', a.chipsHidden===true, {chipsHidden:a.chipsHidden,chipsH:a.chipsH});
ok('مفيش بلاطة مغطاة بالهيدر عند أعلى اللوح', a.covered===0, {covered:a.covered,sample:a.sample});
/* اسكرول: الهيدر مش لاصق، فما يغطيش */
await page.evaluate(()=>{const g=document.getElementById('grid');g.scrollTop=Math.min(500,g.scrollHeight-g.clientHeight)});
await new Promise(r=>setTimeout(r,500));
const s1=await m();
ok('مفيش بلاطة مغطاة بالهيدر بعد السكرول', s1.covered===0, {covered:s1.covered,sample:s1.sample});
/* افتح الفئات ثم اختار فئة: لازم تقفل وتغيّر البلاطات */
const opened=await page.evaluate(async()=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  const g=document.getElementById('grid'), tog=g.querySelector('.stkCatBtn'), chips=g.querySelector('.stkChips');
  if(!tog) return {err:'no toggle'};
  const r0={has:!!tog, onclk:typeof tog.onclick, before:chips.hidden};
  tog.click(); const imm={hidden:chips.hidden, disp:getComputedStyle(chips).display};
  await s(300);
  const openH=Math.round(chips.getBoundingClientRect().height), openHidden=chips.hidden;
  /* مفيش صف نصّه مقصوص عند حدّ اللستة المفتوحة */
  const cb=chips.getBoundingClientRect();
  let sliced=0;
  [...chips.querySelectorAll('.stkChip')].forEach(x=>{const r=x.getBoundingClientRect();
    if(r.top<cb.bottom-1 && r.bottom>cb.bottom+1) sliced++});
  const c=[...chips.querySelectorAll('.stkChip')].filter(x=>!/الكل|All/.test(x.textContent))[0];
  const before=g.querySelectorAll('.stkBody .it').length;
  if(c)c.click(); await s(600);
  return {r0, imm, sliced, openH, openHidden, afterHidden:chips.hidden, before, after:g.querySelectorAll('.stkBody .it').length, cat:c?c.textContent:null};
});
ok('زرار الفئات بيفتح اللستة', opened.openHidden===false && opened.openH>0, opened);
ok('مفيش صف مقصوص عند حدّ اللستة المفتوحة', opened.sliced===0, {sliced:opened.sliced,openH:opened.openH});
ok('لستة الفئات بتقفل أول ما يختار فئة', opened.afterHidden===true, opened);
ok('اختيار فئة بيغيّر الستوك المعروض', opened.before!==opened.after, {before:opened.before,after:opened.after,cat:opened.cat});
ok('مفيش أخطاء JS', errs.length===0, errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
