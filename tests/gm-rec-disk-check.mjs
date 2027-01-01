/* gm-rec-disk-check — التسجيل الطويل: القطع بتتكتب على القرص أول بأول.
   بيحطّ جسر Electron وهمي في الصفحة وبيقيس: ملف بيتفتح مع بداية التسجيل،
   كل قطعة بتتضاف على الملف، الملف بيتقفل في الآخر، والمسار بيوصل للكليب. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const fails=[]; let pass=0;
const ok=(c,m)=>{ if(c) pass++; else fails.push(m); };
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9051,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const page=await b.newPage(); await page.setViewport({width:1280,height:800});
page.on('pageerror',e=>console.log('PAGEERR',String(e).slice(0,160)));
await page.goto('http://127.0.0.1:9051/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTL',{timeout:120000});
await new Promise(r=>setTimeout(r,2500));

const out=await page.evaluate(async()=>{
  const ops=[];
  window.__ops=ops;
  window.montageNative={ platform:'win32', rec:{
    sources:async()=>({ok:true,sources:[{id:'screen:0:0',kind:'screen',name:'شاشة',thumb:''}]}),
    pick:async()=>({ok:true}),
    picked:async()=>({ok:true,id:'screen:0:0'}),
    deny:async()=>({ok:true,reason:''}),
    open:async(o)=>{ops.push({op:'open',name:o.name});return {ok:true,key:'k'+ops.length,path:'/tmp/GM Recordings/'+o.name}},
    append:async(o)=>{ops.push({op:'append',bytes:o.data.byteLength});return {ok:true,size:o.data.byteLength}},
    close:async(o)=>{ops.push({op:'close',key:o.key});return {ok:true,path:'/tmp/GM Recordings/rec.webm',size:12345}},
    save:async()=>{ops.push({op:'save'});return {ok:false}},
    fix:async()=>({ok:true}),
    reveal:async()=>({ok:true}), dir:async()=>({ok:true,dir:'/tmp/GM Recordings'}),
    setdir:async()=>{ops.push({op:'setdir'});return {ok:true,dir:'/tmp/تسجيلاتي'}}
  }};
  GMREC.open(); await new Promise(r=>setTimeout(r,500));
  const p=document.getElementById('gmrP');
  const dirShown=(document.getElementById('gmrDirP')||{}).textContent||'';
  const dirBtn=document.getElementById('gmrDir');
  if(dirBtn)dirBtn.click();
  await new Promise(r=>setTimeout(r,400));
  const dirAfter=(document.getElementById('gmrDirP')||{}).textContent||'';
  const m=[...p.querySelectorAll('.gmr-modes button')].find(b=>/كاميرا|Camera/.test(b.textContent));if(m)m.click();
  await new Promise(r=>setTimeout(r,500));
  const cd=p.querySelector('#gmrCdOn'); if(cd&&cd.checked)cd.click();
  // خلّي حدّ الذاكرة صغير عشان نتأكد إن التسجيل بيكمّل على القرص لما يكبر
  GMREC.state.memCap=1;
  const before=S.clips.length;
  p.querySelector('.gmr-go').click();
  const st=()=>((document.querySelector('#gmrSt')||{}).textContent||'');
  let w=0;while(w<8000&&!/بيسجّل|Recording…/.test(st())){await new Promise(r=>setTimeout(r,80));w+=80}
  await new Promise(r=>setTimeout(r,6500));   /* كفاية لقطعة أو اتنين */
  GMREC.stop();
  let w2=0;while(w2<12000&&GMREC.state.on){await new Promise(r=>setTimeout(r,150));w2+=150}
  await new Promise(r=>setTimeout(r,1500));
  const L=GMREC.last;
  return {dirShown, dirAfter, ops, clips:S.clips.length-before, st:st(), last:L?{n:(L.files||[]).length, paths:(L.files||[]).map(f=>f.path), names:(L.files||[]).map(f=>f.name)}:null};
});
const opens=out.ops.filter(o=>o.op==='open');
const appends=out.ops.filter(o=>o.op==='append');
const closes=out.ops.filter(o=>o.op==='close');
ok(opens.length>=2,'ملف اتفتح لكل مسجّل ('+opens.length+' ملف: '+opens.map(o=>o.name).join(', ')+')');
ok(appends.length>=1,'القطع بتتكتب على الملف أول بأول ('+appends.length+' قطعة، '+appends.reduce((a,o)=>a+o.bytes,0)+' بايت)');
ok(closes.length>=2,'الملفات بتتقفل في الآخر ('+closes.length+')');
ok(!out.ops.some(o=>o.op==='save'),'مفيش حفظ دفعة واحدة في الرام بعد ما بقى بيكتب على القرص');
ok(!!out.last&&out.last.n>=2,'بيانات آخر تسجيل فيها الملفين ('+(out.last&&out.last.n)+')');
ok(!!out.last&&out.last.paths.every(p=>p),'المسارات وصلت ('+(out.last?out.last.paths.join(' | '):'')+')');
ok(/GM Recordings/.test(out.dirShown||''),'اللوحة بتوري مجلد الحفظ الحالي ('+out.dirShown+')');
ok(out.ops.some(o=>o.op==='setdir'),'زر تغيير المجلد بينادي البرنامج');
ok(/تسجيلاتي/.test(out.dirAfter||''),'المجلد الجديد بيظهر في اللوحة ('+out.dirAfter+')');
ok(out.ops.length>0,'التسجيل اشتغل بالجسر الوهمي (st='+out.st.slice(0,50)+')');

await b.close(); srv.close();
console.log((fails.length?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fails.length);
fails.forEach(f=>console.log('  ✖ '+f));
process.exit(fails.length?1:0);
