/* فحص شريط الزوم الأزرق اللي فوق التايم لاين (مصغّر التايم لاين).
   الشريط ده كان بيظهر دايمًا في وضع «ملء العرض» — اللي مفيش فيه أي تمرير أفقي أصلاً —
   بعرض شبه كامل وقاعد فوق التايم لاين زي شريط تحميل واقف، وبيتعاد حسابه مع كل إعادة
   بناء للتايم لاين. الفحص: ما يظهرش غير لما يكون فيه محتوى أوسع من الشاشة فعلاً،
   ولما يظهر يكون عرضه نسبة الشاشة من المحتوى. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8985,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;
const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1280,height:800});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8985/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTL',{timeout:120000});
await new Promise(r=>setTimeout(r,2000));
await page.evaluate(()=>{try{addClip({type:'text',track:S.tracks[0].id,text:'اختبار',start:0,dur:6,p:{size:80,col:'#fff',x:.5,y:.5}},false)}catch(e){} try{buildTL();insp();req()}catch(e){}});
await new Promise(r=>setTimeout(r,700));

const measure=async(o)=>await page.evaluate((o)=>{
  if(o.dur!=null)S.dur=o.dur;
  if(o.fit!=null)S.fitTL=o.fit;
  if(o.zoom!=null){S.zoom=o.zoom;const zi=document.getElementById('zoom');if(zi)zi.value=o.zoom}
  buildTL();
  const sc=document.getElementById('scroll'),zwin=document.getElementById('zwin');
  const zw=zwin.querySelector('.zw'),r=zw?zw.getBoundingClientRect():null;
  return {scW:sc.clientWidth,scrollW:sc.scrollWidth,disp:getComputedStyle(zwin).display,
    zwinW:+zwin.getBoundingClientRect().width.toFixed(1),
    zw:r?{x:+r.x.toFixed(1),w:+r.width.toFixed(1)}:null,zoom:S.zoom,dur:S.dur};
},o);

/* حالات مفيش فيها تمرير أفقي: الشريط لازم يكون مخفي */
const states=[{dur:387,fit:true},{dur:12,fit:true},{dur:600,fit:true},{dur:387,fit:false,zoom:3}];
const res=[];
for(const s of states)res.push({s,r:await measure(s)});
const phantom=res.filter(x=>x.r.scrollW<=x.r.scW+6&&x.r.disp!=='none');
ok('مفيش شريط أزرق في أي حالة مفيش فيها تمرير أفقي',phantom.length===0,phantom.map(x=>({s:x.s,disp:x.r.disp,scW:x.r.scW,scrollW:x.r.scrollW})));
const user=res[0];
ok('حالة المستخدم (مشروع ٦:٢٧ ملء العرض = ٣٪): الشريط مش ظاهر',user.r.disp==='none',{disp:user.r.disp,scW:user.r.scW,scrollW:user.r.scrollW,zoom:+user.r.zoom.toFixed(2)});

/* حالة تمرير حقيقية: لازم يظهر وبعرض صح */
const scrollable=await page.evaluate(()=>{
  const sc=document.getElementById('scroll');
  sc.style.flex='1 1 0%';sc.style.minWidth='0';
  S.dur=60;S.fitTL=false;S.zoom=60;buildTL();
  const zwin=document.getElementById('zwin'),zw=zwin.querySelector('.zw');
  const r=zw?zw.getBoundingClientRect():null;
  const out={scW:sc.clientWidth,scrollW:sc.scrollWidth,disp:getComputedStyle(zwin).display,
    zwinW:+zwin.getBoundingClientRect().width.toFixed(1),zw:r?{x:+r.x.toFixed(1),w:+r.width.toFixed(1)}:null};
  sc.style.flex='';sc.style.minWidth='';S.fitTL=true;buildTL();
  return out;
});
ok('لما المحتوى أوسع من الشاشة الشريط بيظهر',scrollable.scrollW>scrollable.scW+6&&scrollable.disp!=='none'&&!!scrollable.zw,scrollable);
ok('عرض الشريط = نسبة الشاشة من المحتوى',!!scrollable.zw&&Math.abs(scrollable.zw.w-scrollable.zwinW*scrollable.scW/scrollable.scrollW)<3,
  {got:scrollable.zw&&scrollable.zw.w,expect:scrollable.zw?+(scrollable.zwinW*scrollable.scW/scrollable.scrollW).toFixed(1):null});
ok('مفيش أخطاء صفحة',errs.length===0,errs.slice(0,3));
console.log('\n'+(fail?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fail);
await b.close(); srv.close();
process.exit(fail?1:0);
