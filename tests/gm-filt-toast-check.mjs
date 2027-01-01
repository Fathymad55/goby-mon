/* تلوين الكليب بيتطبق مهما كان مكان المؤشر، بس المعاينة بترسم اللي تحت المؤشر بس.
   فلو المؤشر برّه الكليب، الضغطة كانت بتعدّل الكليب وبتقول «تلوين: كذا» والمستخدم
   مش شايف أي فرق — يعني بيحسبها بايظة. التوست لازم يفرّق بين الحالتين. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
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
const s=ms=>new Promise(r=>setTimeout(r,ms));

await page.evaluate(()=>{
 const cv=document.createElement('canvas');cv.width=64;cv.height=36;
 const g=cv.getContext('2d');g.fillStyle='#ff3366';g.fillRect(0,0,64,36);
 S.dur=30;
 window.__id=addClip({type:'media',track:'media',el:cv,name:'صورة',start:0,dur:5,p:{fit:'cover',vol:1}},false).id;
 S.sel=window.__id;S.msel=[window.__id];
 buildTL();req();insp();
});
await s(900);

async function applyAt(t){
 await page.evaluate((t)=>{S.t=t;try{seek(t)}catch(e){}req()},t);
 await s(400);
 await page.evaluate(()=>{
  const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t==='fx');
  if(!btn.dataset.on){btn.click()}
 });
 await s(1200);
 const out=await page.evaluate(()=>{
  const c=S.clips.find(x=>x.id===window.__id);c.filt='none';
  const tile=[...document.querySelectorAll('#grid .it')].find(t=>/أبيض وأسود/.test(t.textContent||''));
  tile.click();
  return {toast:(document.getElementById('toast')||{}).textContent||'',filt:c.filt};
 });
 await s(400);
 return out;
}
const inside=await applyAt(2);
console.log('   المؤشر جوه الكليب:',JSON.stringify(inside));
ok('المؤشر جوه الكليب: التلوين اتطبق',inside.filt==='bw',inside);
ok('المؤشر جوه الكليب: التوست عادي',/^تلوين: أبيض وأسود$/.test(inside.toast.trim()),inside.toast);

const outside=await applyAt(18);
console.log('   المؤشر برّه الكليب:',JSON.stringify(outside));
ok('المؤشر برّه الكليب: التلوين اتطبق على الكليب',outside.filt==='bw',outside);
ok('المؤشر برّه الكليب: التوست بيقول إن المؤشر برّه',/المؤشر برّه الكليب/.test(outside.toast),outside.toast);
ok('مفيش أخطاء صفحة',errs.length===0,errs.slice(0,3));
console.log('\n'+pass+' ناجح، '+fail+' فاشل');
await b.close();srv.close();
process.exit(fail?1:0);
