/* تاب القوالب: صندوق «قوالب افتكاسات» كان ٦٤٥px فوق الشبكة، فأول بلاطة كانت
   على y=733 — يعني التاب بيفتح على صندوق فاضي والبلاطات تحت الشاشة. بقى سطر
   واحد مقفول، وبيتفتح جوه التدفق (بيزق البلاطات، مش بيغطيها). */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8988,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8988/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
const s=ms=>new Promise(r=>setTimeout(r,ms));
const st=await page.evaluate(async()=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const btn=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t==='tmpl');btn.click();await s(1800);
 const g=document.querySelector('#grid');const gr=g.getBoundingClientRect();
 const tile=()=>[...g.children].find(c=>c.classList.contains('it')&&c.getBoundingClientRect().height>40);
 const sec=document.getElementById('gmtplSec');
 const tog=document.getElementById('gmtplTog');
 const body=document.getElementById('gmtplBody');
 if(!sec||!tog||!body)return {err:'no section/toggle/body'};
 const closed={secH:Math.round(sec.getBoundingClientRect().height),firstY:Math.round(tile().getBoundingClientRect().top-gr.top),body:getComputedStyle(body).display};
 tog.click();await s(600);
 const ft=tile();const sb=sec.getBoundingClientRect(),fb=ft.getBoundingClientRect();
 const open={secH:Math.round(sb.height),firstY:Math.round(fb.top-gr.top),body:getComputedStyle(body).display,
  overlap:!(fb.top>=sb.bottom-1||fb.bottom<=sb.top+1)};
 tog.click();await s(500);
 const again={secH:Math.round(sec.getBoundingClientRect().height),body:getComputedStyle(body).display};
 return {closed,open,again};
});
ok('القوالب: الصندوق مقفول في سطر واحد وأول قالب ظاهر',st.closed&&st.closed.secH<=70&&st.closed.firstY<250&&st.closed.body==='none',st);
ok('القوالب: الفتح بيبقى جوه التدفق ومش بيغطي البلاطات',st.open&&st.open.body==='grid'&&st.open.firstY>st.open.secH-10&&st.open.overlap===false,st);
ok('القوالب: القفل بيرجّعه سطر واحد',st.again&&st.again.secH<=70&&st.again.body==='none',st);
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
