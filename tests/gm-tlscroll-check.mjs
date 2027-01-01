/* فحص تمرير التايم لاين أفقيًا: المحتوى الأطول من الشاشة لازم يتقصّ جوه #tlwrap
   و#scroll يفضل بعرض الشاشة، وscrollLeft يتحرك، وآخر كليب على المسار يوصل له
   بالتمرير لآخر اليمين عند أكتر من مستوى زوم.

   قبل الإصلاح: ui16.js كان بيحط على #scroll إنلاين flex:0 0 auto، فالعنصر كان
   بيتوسّع بعرض المحتوى بدل ما يقصّه — scrollWidth == clientWidth في كل زوم،
   وscrollLeft ثابت على صفر، والتايم لاين كان بيتقطع عند حد الشاشة. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8986,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;
const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1280,height:800});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8986/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTL',{timeout:120000});
await new Promise(r=>setTimeout(r,2500));
/* مشروع طويل: كليب قريب من الآخر على مسار الفيديو */
const seed=await page.evaluate(()=>{
  try{
    const tr=S.tracks[0].id;
    addClip({type:'text',track:tr,text:'أول',start:0,dur:6,p:{size:80,col:'#fff',x:.5,y:.5}},false);
    addClip({type:'text',track:tr,text:'آخر',start:560,dur:30,p:{size:80,col:'#fff',x:.5,y:.5}},false);
    S.dur=590;S.fitTL=false;buildTL();insp();req();
    return {clips:S.clips.length,ids:S.clips.map(c=>c.id),last:S.clips[S.clips.length-1].start};
  }catch(e){return {err:String(e)}}
});
await new Promise(r=>setTimeout(r,900));

const atZoom=async(z)=>await page.evaluate(async(z)=>{
  const sc=document.getElementById('scroll'),inner=document.getElementById('inner'),wrap=document.getElementById('tlwrap');
  const raf=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  S.fitTL=false;S.zoom=z;buildTL();await raf();
  /* لو أي إعادة ضبط مؤجلة غيّرت الزوم أو عرض المحتوى، نثبّته ونبني تاني */
  if(Math.abs(S.zoom-z)>0.01){S.fitTL=false;S.zoom=z;buildTL();await raf()}
  if(inner.style.width!==Math.max(sc.clientWidth,(S.dur+4)*z)+'px'){S.fitTL=false;S.zoom=z;buildTL();await raf()}
  const max=sc.scrollWidth-sc.clientWidth;
  const before={scW:sc.clientWidth,scrollW:sc.scrollWidth,max,innerW:inner.style.width,wrapW:+wrap.getBoundingClientRect().width.toFixed(1)};
  sc.scrollLeft=1e6;                       // آخر اليمين
  const sl=sc.scrollLeft;
  // آخر كليب: هل ظهر جوه حدود التايم لاين؟
  const last=[...document.querySelectorAll('#lanes .clip')].sort((a,b)=>+b.style.left.replace('px','')-+a.style.left.replace('px',''))[0];
  const scR=sc.getBoundingClientRect(), wr=wrap.getBoundingClientRect(), lr=last?last.getBoundingClientRect():null;
  /* المنطقة المرئية فعلاً = تقاطع #scroll مع #tlwrap (اللي بيقص المحتوى) */
  const vx=Math.max(scR.x,wr.x), vr=Math.min(scR.right,wr.right);
  /* الكليب بيبان لو فيه جزء منه (٤٠ بكسل على الأقل) جوه المنطقة المرئية —
     الكليب الطويل بيبان آخره، وده اللي يهم: آخر لحظة في المشروع توصل لها. */
  const ov=lr?Math.min(lr.x+lr.width,vr)-Math.max(lr.x,vx):0;
  return {z,before,sl,lastRect:lr?{x:+lr.x.toFixed(1),r:+(lr.x+lr.width).toFixed(1)}:null,
    view:{x:+vx.toFixed(1),r:+vr.toFixed(1)},overlap:+ov.toFixed(1),
    lastVisible:!!lr&&ov>=40};
},z);

const R={};
for(const z of [20,60,120,240])R[z]=await atZoom(z);
console.log(JSON.stringify(R,null,1).slice(0,1200));

for(const z of [20,60,120,240]){
  const r=R[z];
  ok('زوم '+z+'×: المحتوى أوسع من الشاشة',r.before.scrollW>r.before.scW+6,{scW:r.before.scW,scrollW:r.before.scrollW,innerW:r.before.innerW});
  ok('زوم '+z+'×: scrollLeft بيتحرك لآخر اليمين',r.sl>10,{sl:r.sl,max:r.before.max});
  ok('زوم '+z+'×: آخر كليب بيوصل له وبان جوه التايم لاين',r.lastVisible,{last:r.lastRect,view:r.view});
}
/* الشريط الأزرق لازم يرجع يظهر في الحالات دي (بقى فيه تمرير فعلاً) */
const bar=await page.evaluate(()=>{
  const z=document.getElementById('zwin'),zw=z.querySelector('.zw');
  return {disp:getComputedStyle(z).display,w:zw?+zw.getBoundingClientRect().width.toFixed(1):null};
});
ok('شريط الزوم رجع يظهر لما بقى فيه تمرير',bar.disp!=='none'&&bar.w>0,bar);
/* وفي وضع «ملء العرض» يفضل مخفي */
const fit=await page.evaluate(()=>{S.fitTL=true;buildTL();const z=document.getElementById('zwin');return {disp:getComputedStyle(z).display,scW:document.getElementById('scroll').clientWidth,scrollW:document.getElementById('scroll').scrollWidth}});
ok('وفي «ملء العرض» يفضل مخفي',fit.scrollW<=fit.scW+6?fit.disp==='none':true,fit);
ok('مفيش أخطاء صفحة',errs.length===0,errs.slice(0,3));
console.log('\n'+(fail?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fail);
await b.close(); srv.close();
process.exit(fail?1:0);
