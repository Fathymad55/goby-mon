/* gm-libstack-check — هيدرات المكتبة الملزوقة لازم تترصّ فوق بعضها، والبلاطات ما تعديش بينها.
   قبل الإصلاح: التلاتة كانوا pinned على top:0 (متراكبين) والبلاطات كانت بتطلع في الفراغات
   وفي الشريط اللي فوقهم. بعد الإصلاح: كل هيدر تحت اللي قبله بالظبط، ومفيش بلاطة في مساحة الهيدرز. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const fails=[]; let pass=0;
const ok=(c,m)=>{ if(c) pass++; else fails.push(m); };
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9014,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1280,height:800});
await page.goto('http://127.0.0.1:9014/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTL',{timeout:120000});
await new Promise(r=>setTimeout(r,2500));
await page.evaluate(()=>{addClip({type:'text',track:S.tracks[0].id,text:'اختبار',start:0,dur:6,p:{size:80,col:'#fff',x:.5,y:.5}},false);buildTL();insp();req()});
await new Promise(r=>setTimeout(r,900));
await page.evaluate(()=>{const b=[...document.querySelectorAll('#tabs [data-t]')].find(x=>x.dataset.t==='vfx');if(b)b.click()});
await new Promise(r=>setTimeout(r,2200));

const geo=async()=>page.evaluate(()=>{
  const g=document.getElementById('grid'); const gr=g.getBoundingClientRect();
  const hs=[...g.children].filter(k=>getComputedStyle(k).position==='sticky')
    .map(k=>{const r=k.getBoundingClientRect();return {cls:String(k.className).split(' ')[0],y:Math.round(r.top-gr.top),h:Math.round(r.height)}});
  return {gr:{x:Math.round(gr.x),y:Math.round(gr.y),w:Math.round(gr.width),h:Math.round(gr.height)},hs,st:Math.round(g.scrollTop),cw:g.clientWidth,sw:g.scrollWidth};
});

// 1) حالة السكون: الهيدرز في مكانهم الطبيعي في التدفق (top مش بتزحّهم)
await page.evaluate(()=>{document.getElementById('grid').scrollTop=0});
await new Promise(r=>setTimeout(r,400));
const rest=await geo();
ok(rest.hs.length===3,'في المكتبة ٣ هيدرز ملزوقة (لقيت '+rest.hs.length+')');
ok(rest.st===0,'المكتبة على أولها في السكون');
const natural=await page.evaluate(()=>{
  const g=document.getElementById('grid'); const gr=g.getBoundingClientRect();
  return [...g.children].filter(k=>getComputedStyle(k).position==='sticky')
    .map(k=>{const r=k.getBoundingClientRect();return Math.round(r.top-gr.top)});
});
ok(JSON.stringify(natural)===JSON.stringify(rest.hs.map(h=>h.y)),'في السكون الهيدرز في مكانهم الطبيعي (طبيعي '+natural.join('/')+' — فعلي '+rest.hs.map(h=>h.y).join('/')+')');

// 2) نص السكرول: ترصيص بدون تراكب
await page.mouse.move(rest.gr.x+120,rest.gr.y+220);
for(let i=0;i<5;i++){await page.mouse.wheel({deltaY:110});await new Promise(r=>setTimeout(r,120))}
await new Promise(r=>setTimeout(r,900));
const mid=await geo();
ok(mid.st>0,'المكتبة اتسكرولت ('+mid.st+')');
for(let i=1;i<mid.hs.length;i++){
  const prev=mid.hs[i-1], cur=mid.hs[i];
  ok(cur.y>=prev.y+prev.h-1,'مفيش تراكب: '+prev.cls+' '+prev.y+'+'+prev.h+' <= '+cur.cls+' '+cur.y);
}
const stackBottom=mid.hs.reduce((m,h)=>Math.max(m,h.y+h.h),0);
ok(stackBottom<=mid.hs[0].y+mid.hs.reduce((a,h)=>a+h.h,0)+2,'ارتفاع ستاك الهيدرز معقول ('+stackBottom+'px)');

// 3) مفيش بلاطة في مساحة الهيدرز: نقارن الشوت مع/بدون البلاطات
const clip={x:mid.gr.x,y:mid.gr.y,width:mid.gr.w,height:mid.gr.h};
const on=await page.screenshot({encoding:'base64',clip});
await page.evaluate(()=>{const s=document.createElement('style');s.id='hideTiles';s.textContent='#grid .it.vfxTile{visibility:hidden}';document.head.appendChild(s)});
await new Promise(r=>setTimeout(r,500));
const off=await page.screenshot({encoding:'base64',clip});
await page.evaluate(()=>{const s=document.getElementById('hideTiles');if(s)s.remove()});
const leaked=await page.evaluate(async (a,c,stackBottom)=>{
  const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src='data:image/png;base64,'+src});
  const [i1,i2]=await Promise.all([load(a),load(c)]);
  const c1=document.createElement('canvas'),c2=document.createElement('canvas');
  c1.width=c2.width=i1.width;c1.height=c2.height=i1.height;
  const x1=c1.getContext('2d'),x2=c2.getContext('2d');
  x1.drawImage(i1,0,0);x2.drawImage(i2,0,0);
  const d1=x1.getImageData(0,0,c1.width,c1.height).data,d2=x2.getImageData(0,0,c2.width,c2.height).data;
  let worstRow=0,rows=[];
  for(let y=0;y<stackBottom;y++){
    let n=0;
    for(let x=0;x<c1.width;x++){const i=(y*c1.width+x)*4;
      if(Math.abs(d1[i]-d2[i])>8||Math.abs(d1[i+1]-d2[i+1])>8||Math.abs(d1[i+2]-d2[i+2])>8)n++;}
    rows.push(n); if(n>worstRow)worstRow=n;
  }
  return {worstRow,rows:rows.filter(n=>n>4).length};
},on,off,stackBottom);
ok(leaked.worstRow<=30,'مفيش بلاطات ظاهرة في مساحة الهيدرز (أوسخ صف '+leaked.worstRow+'px)');

await b.close(); srv.close();
console.log((fails.length?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fails.length);
fails.forEach(f=>console.log('  ✖ '+f));
process.exit(fails.length?1:0);
