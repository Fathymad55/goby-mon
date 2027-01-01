/* الفواصل في القوالب العريضة (whatif و facts): التاج→العنوان، واللوجو→سطر
   السلسلة. لازم يتحسبوا من صندوق النص (آخر حبر) مش من نسب ثابتة، عشان
   النصوص الطويلة والتاج اللي بيلفّ سطرين ما يلزقوش في اللي تحتهم.
   القياس بالبكسل من الفريم المرسوم ١٩٢٠×١٠٨٠. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9043,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:9043/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.GMTPL && window.GMTPL.specs',{timeout:120000});
await new Promise(r=>setTimeout(r,1500));
const run=await page.evaluate(async()=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms)); S.w=1920;S.h=1080;
 const VAR={one:{},two:{title:'ماذا لو اختفت الكهرباء سنة كاملة والدنيا رجعت لعصر الظلام من الأول'},three:{title:'ماذا لو اختفت الكهرباء سنة كاملة والدنيا رجعت لعصر الظلام من الأول خالص ومحدش فاكر حاجة والكهربا رجعت بعد سنة'},wrapTag:{tag:'سلسلة ماذا لو / الحلقات القصيرة جدًا من الموسم التالت عن الكهرباء والدنيا'}};
 const hex=h=>{const m=String(h||'').match(/^#([0-9a-f]{6})$/i);if(!m)return null;const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255]};
 const out={};
 for(const id of ['whatif','facts']){
  const spec=GMTPL.specs.find(x=>x.id===id); const base=JSON.parse(JSON.stringify(spec.sample));
  const cv=document.createElement('canvas'); cv.width=1920; cv.height=1080; const ctx=cv.getContext('2d');
  out[id]={};
  for(const v in VAR){
   spec.sample=JSON.parse(JSON.stringify(base)); Object.assign(spec.sample,VAR[v]);
   const L=GMTPL.layoutFor(id); const dbg=GMTPL._dbg.texts(id); const items=(dbg&&dbg.list)||[];
   spec.preview(ctx,1.5,1920,1080); await s(50);
   const d=ctx.getImageData(0,0,1920,1080).data;
   /* نافذة قياس لكل عنصر تفصله عن اللي بنفس لونه */
   const WIN={tag:[0,790,30,200],title:[0,790,120,600],src:[0,790,320,700],logo:[700,1220,935,1006],series:[400,1520,1002,1075]};
   const box={};
   items.forEach(it=>{
    const c=hex(it.col), w=WIN[it.key]; if(!c||!w)return;
    let top=-1,bot=-1,left=9999,right=-1;
    for(let y=w[2];y<Math.min(1079,w[3]);y++)for(let x=w[0];x<Math.min(1919,w[1]);x++){
     const i=(y*1920+x)*4;
     if(Math.abs(d[i]-c[0])<16&&Math.abs(d[i+1]-c[1])<16&&Math.abs(d[i+2]-c[2])<16){
      if(top<0)top=y; bot=y; if(x<left)left=x; if(x>right)right=x;}
    }
    if(top>=0)box[it.key]={top,bottom:bot,left,right};
   });
   out[id][v]={slotX:L.slot.x,boxes:box};
   spec.sample=JSON.parse(JSON.stringify(base));
  }
 }
 return out;
});
for(const id of ['whatif','facts']){
 for(const v of ['one','two','three','wrapTag']){
  const r=run[id][v], bx=r.boxes;
  const tg=bx.tag, t=bx.title, lg=bx.logo, se=bx.series, sr=bx.src;
  const g1=(t&&tg)?t.top-tg.bottom:null, g2=(se&&lg)?se.top-lg.bottom:null;
  ok(`${id}/${v}: فاصل التاج→العنوان ${g1}px`,g1!=null&&g1>=20,{tag:tg&&[tg.top,tg.bottom],title:t&&[t.top,t.bottom]});
  ok(`${id}/${v}: فاصل اللوجو→السلسلة ${g2}px`,g2!=null&&g2>=8,{logo:lg&&[lg.top,lg.bottom],series:se&&[se.top,se.bottom]});
  ok(`${id}/${v}: سطر السلسلة جوّه الكادر (${se?se.bottom:'-'})`,!!se&&se.bottom<=1075,se);
  if(sr) ok(`${id}/${v}: عمود النص ما دخلش نافذة الفيديو (${sr.right} < ${r.slotX})`,sr.right<r.slotX,sr);
 }
}
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
