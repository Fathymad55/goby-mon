/* قاعدة المستخدم: مفيش نص يخرج عن صندوقه. لكل نص ظاهر في لوحة الخصائص:
   scrollWidth <= clientWidth وصندوقه جوه صندوق اللوحة — على كل أنواع العناصر
   وعلى عرض لوحة ضيق كمان. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
import { seedClips } from './_seed.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8985,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8985/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
await seedClips(page);
await new Promise(r=>setTimeout(r,600));
await new Promise(r=>setTimeout(r,2600));
const check=async(type,width)=>await page.evaluate(async(type,width)=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const el=document.getElementById('insp');
 if(width){el.style.width=width+'px';el.style.maxWidth=width+'px'}else{el.style.width='';el.style.maxWidth=''}
 const c=S.clips.find(x=>x.type===type)||S.clips[0];
 S.sel=c.id;S.msel=[c.id];buildTL();insp();await s(750);
 const pr=el.getBoundingClientRect();
 const bad=[];
 for(const n of el.querySelectorAll('*')){
  const cs=getComputedStyle(n);if(cs.display==='none')continue;
  if(n.closest('select')||n.ownerSVGElement||n.children.length)continue;
  const t=(n.textContent||'').trim();if(!t)continue;
  const rr=n.getBoundingClientRect();if(rr.width<1||rr.height<1)continue;
  if(!n.offsetParent&&cs.position!=='fixed')continue;
  if(rr.left<pr.left-0.5||rr.right>pr.right+0.5||n.scrollWidth>n.clientWidth+1)
   bad.push({txt:t.slice(0,28),sw:n.scrollWidth,cw:n.clientWidth,
    L:Math.round(rr.left-pr.left),R:Math.round(pr.right-rr.right),
    where:(()=>{let p=n,o=[];for(let i=0;i<3&&p&&p!==el;i++,p=p.parentElement)o.push(p.tagName+(p.id?'#'+p.id:'')+(p.className&&p.className.toString()?'.'+p.className.toString().split(' ')[0]:''));return o.join('<')})()});
 }
 return {panelW:Math.round(pr.width),bad};
},type,width);
for(const [t,w] of [['text',null],['media',null],['fx',null],['shape',null],['bg',null],['audio',null],['text',230],['text',200],['media',210],['fx',220]]){
 const r=await check(t,w);
 ok(`لوحة ${w?('بعرض '+w):'بالعرض الافتراضي'} · عنصر ${t}: مفيش نص خارج صندوقه`,r.bad.length===0,{panelW:r.panelW,bad:r.bad.slice(0,5)});
}
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
