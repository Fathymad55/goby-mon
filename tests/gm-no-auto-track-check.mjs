/* إضافة عناصر على مسار مشغول كانت بتفتح مسار جديد لكل عنصر، فالمشروع يوصل
   ٧ مسارات من غير ما المستخدم يطلب. المفروض العنصر يفضل على نفس المسار وينزاح
   لأقرب مكان فاضي بعده. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8981,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8981/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
const s=ms=>new Promise(r=>setTimeout(r,ms));
await page.evaluate(()=>{S.dur=40});
await s(400);
const before=await page.evaluate(()=>S.tracks.length);
const out=await page.evaluate(async()=>{
 const s2=ms=>new Promise(r=>setTimeout(r,ms));
 const cv=document.createElement('canvas');cv.width=64;cv.height=36;const g=cv.getContext('2d');g.fillStyle='#e33';g.fillRect(0,0,64,36);
 const ids=[];
 for(let i=0;i<3;i++){ids.push(addClip({type:'media',track:'media',el:cv,name:'صورة'+i,start:2,dur:4,p:{fit:'cover',vol:1}},false).id);await s2(120)}
 buildTL();req();await s2(400);
 return {tracks:S.tracks.length,media:S.tracks.filter(t=>t.k==='media').length,
  clips:ids.map(id=>{const c=S.clips.find(x=>x.id===id);return {track:c.track,start:c.start}})};
});
console.log('   قبل:',before,'بعد:',JSON.stringify(out));
ok('مفيش مسار جديد اتعمل',out.tracks===before,{before,after:out.tracks});
ok('كل العناصر على مسار الفيديو الواحد',new Set(out.clips.map(c=>c.track)).size===1,out.clips);
ok('مفيش تعارض في التوقيت',out.clips.length===3&&out.clips.every((c,i)=>out.clips.every((o,j)=>i===j||c.start+4<=o.start||o.start+4<=c.start)),out.clips);
ok('مفيش أخطاء صفحة',errs.length===0,errs.slice(0,3));
console.log('\n'+pass+' ناجح، '+fail+' فاشل');
await b.close();srv.close();
process.exit(fail?1:0);
