/* خط الكابشن الأصفر في قالب «ماذا لو» لازم يقعد تحت آخر حبر في الكابشن،
   مش يقطع نزلات آخر سطر. الفحص بيرسم القالب بمقاس ١٩٢٠×١٠٨٠ بكابشن
   سطر وسطرين وتلاتة، وبيقيس آخر صف حبر وصف الخط بالبكسل. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9034,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:9034/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.GMTPL && window.GMTPL.specs',{timeout:120000});
await new Promise(r=>setTimeout(r,1500));
const CAPS={one:'العالم كله يرجع لعصر الظلام',
 two:'العالم كله يرجع لعصر الظلام من تاني وكل حاجة بتبدأ من الصفر',
 three:'العالم كله يرجع لعصر الظلام من تاني وكل حاجة بتبدأ من الصفر ومحدش فاكر حاجة خالص والكهربا رجعت بعد سنة كاملة من غير نور'};
const run=await page.evaluate(async(CAPS)=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 S.w=1920;S.h=1080;
 const spec=GMTPL.specs.find(x=>x.id==='whatif');
 const cv=document.createElement('canvas'); cv.width=1920; cv.height=1080; const ctx=cv.getContext('2d');
 const out={};
 for(const key in CAPS){
  const save=spec.sample.cap; spec.sample.cap=CAPS[key];
  spec.preview(ctx,1.5,1920,1080); await s(60);
  const L=GMTPL.layoutFor('whatif');
  let m=null; try{ m=TXTM.height(CAPS[key],{size:Math.round(L.ts.cap*(1920/1920)),font:'Tajawal',weight:800,maxW:Math.round(L.card.w*0.78)}) }catch(e){}
  const d=ctx.getImageData(0,0,1920,1080).data;
  let inkLast=-1,barTop=-1;
  for(let y=600;y<1080;y++){
   let ni=0,nb=0;
   for(let x=0;x<1920;x+=2){const i=(y*1920+x)*4,r=d[i],g=d[i+1],bl=d[i+2];
    if(r>200&&g>220&&bl>240)ni++; if(r>200&&g>170&&bl<130)nb++;}
   if(ni>4)inkLast=y; if(nb>150&&barTop<0)barTop=y;
  }
  /* حدود الكارت المرسوم — الحالة بتتسجّل من الرسم نفسه (__whatifCard) */
  const cd=(window.__whatifCard||{});
  const cardTop=cd.top!=null?Math.round(cd.top):-1, cardBottom=cd.bottom!=null?Math.round(cd.bottom):-1;
  out[key]={lines:m?m.count:null,inkLast,barTop,gap:barTop-inkLast,cardTop,cardBottom,
   barToCardBottom:cardBottom-(barTop+10)};
  spec.sample.cap=save;
 }
 return out;
},CAPS);
for(const k of ['one','two','three']){
 const r=run[k]||{};
 ok(`كابشن ${k}: الخط تحت آخر حبر بفرجة ${r.gap}px (${r.lines} سطر)`,r.barTop>0&&r.inkLast>0&&r.gap>=6&&r.gap<=30,r);
}
for(const k of ['one','two','three']){
 const r=run[k]||{};
 ok(`كابشن ${k}: الخط جوّه الكارت (فرجة ${r.barToCardBottom}px تحت الخط)`,r.cardTop>0&&r.barTop>r.cardTop&&r.barToCardBottom>=6,r);
}
ok('الكارت لسه فوق اللوجو (مش بيتداخل مع «افتكاسات»)',(run.three.cardBottom||0)<958,run.three);
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
