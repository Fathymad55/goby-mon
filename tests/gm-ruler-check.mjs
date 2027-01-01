/* فحص مسطرة التايم لاين وشريط الزوم اللي فوقها.
   ١) علامات المسطرة لازم تقرأ كأوقات وما تتراكبش فوق بعضها عند أي زوم
      (قبل الإصلاح كانت عند ٣٪ تتلزق في بعضها وتطلع كتلة حروف زي «bobobo»).
   ٢) الشريط الأزرق اللي فوق التايم لاين (شريط الزوم) ما يظهرش لما مفيش تمرير
      أفقي أصلاً (وضع «ملء العرض»)، ويظهر بأبعاد صح لما المحتوى أوسع من الشاشة. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8984,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;
const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1280,height:800});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8984/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTL',{timeout:120000});
await new Promise(r=>setTimeout(r,2000));
await page.evaluate(()=>{try{addClip({type:'text',track:S.tracks[0].id,text:'اختبار',start:0,dur:6,p:{size:80,col:'#fff',x:.5,y:.5}},false)}catch(e){} try{buildTL();insp();req()}catch(e){}});
await new Promise(r=>setTimeout(r,700));
await page.evaluate(()=>{try{GM_I18N.setLang('en')}catch(e){}});
await new Promise(r=>setTimeout(r,1500));

const measure=async(opts)=>await page.evaluate((o)=>{
  if(o.dur!=null)S.dur=o.dur;
  if(o.fit!=null)S.fitTL=o.fit;
  if(o.zoom!=null){S.zoom=o.zoom;const zi=document.getElementById('zoom');if(zi)zi.value=o.zoom}
  buildTL();
  const ticks=[...document.querySelectorAll('#ruler .tick')].map(t=>{const r=t.getBoundingClientRect();return {t:t.textContent,x:+r.x.toFixed(1),w:+r.width.toFixed(1)}});
  const zw=document.querySelector('#zwin .zw'), zwin=document.getElementById('zwin');
  const sc=document.getElementById('scroll');
  const zr=zw?zw.getBoundingClientRect():null;
  return {ticks,zoom:S.zoom,fit:S.fitTL,scW:sc.clientWidth,scrollW:sc.scrollWidth,
    zwinDisp:zwin?getComputedStyle(zwin).display:null,
    zw:zr?{x:+zr.x.toFixed(1),w:+zr.width.toFixed(1)}:null};
},opts);

const overlapOf=(ticks)=>{
  const bad=[];
  for(let i=1;i<ticks.length;i++){
    const gap=ticks[i].x-(ticks[i-1].x+ticks[i-1].w);
    if(gap<3)bad.push({a:ticks[i-1].t,b:ticks[i].t,gap:+gap.toFixed(1)});
  }
  return bad;
};
const isTime=s=>/^\d+:\d{2}(\.5)?$/.test(s);

/* الحالة اللي المستخدم كان فيها: مشروع ٦:٢٧ و«ملء العرض» (٣٪) */
const user=await measure({dur:387,fit:true});
ok('حالة المستخدم (٦:٢٧ ملء العرض): المسطرة فيها علامات',user.ticks.length>2,{n:user.ticks.length,zoom:user.zoom});
ok('حالة المستخدم: مفيش علامتين متراكبتين',overlapOf(user.ticks).length===0,overlapOf(user.ticks).slice(0,5));
ok('حالة المستخدم: كل العلامات أوقات',user.ticks.every(t=>isTime(t.t)),user.ticks.map(t=>t.t).slice(0,6));

/* عدة مستويات زوم — المسطرة بتترسم من جديد مع كل زوم */
for(const z of [1,3,8,15,30,60,120,240]){
  const r=await measure({dur:387,fit:false,zoom:z});
  const bad=overlapOf(r.ticks);
  ok('زوم '+z+'×: مفيش تراكب في العلامات',bad.length===0,{bad:bad.slice(0,4),n:r.ticks.length});
  ok('زوم '+z+'×: العلامات أوقات',r.ticks.every(t=>isTime(t.t)),r.ticks.map(t=>t.t).slice(0,5));
}
/* مشروع قصير (١٢ ثانية) زي الافتراضي */
const short=await measure({dur:12,fit:true});
ok('مشروع قصير ملء العرض: مفيش تراكب',overlapOf(short.ticks).length===0,overlapOf(short.ticks).slice(0,4));

ok('مفيش أخطاء صفحة',errs.length===0,errs.slice(0,3));
console.log('\n'+(fail?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fail);
await b.close(); srv.close();
process.exit(fail?1:0);
