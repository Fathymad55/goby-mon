import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const PORT=8850, ORIGIN=`http://127.0.0.1:${PORT}`;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const ROOTS={'/cur':'/workspace/goby-mon/app','/fx':'/tmp/t/fixtures'};
const srv=http.createServer((q,r)=>{ let p=decodeURIComponent(q.url.split('?')[0]);
  const pre=Object.keys(ROOTS).find(k=>p===k||p.startsWith(k+'/')); if(!pre) return r.writeHead(404).end('nf');
  let rel=p.slice(pre.length); if(!rel||rel==='/') rel='/index.html';
  const f=path.join(ROOTS[pre],rel);
  fs.readFile(f,(e,b)=>{ if(e) return r.writeHead(404).end('nf');
    const mime=MIME[path.extname(f).toLowerCase()]||'application/octet-stream'; const range=q.headers.range;
    if(range){const m=/bytes=(\d*)-(\d*)/.exec(range)||[]; let st=m[1]?+m[1]:0,en=m[2]?+m[2]:b.length-1; if(en>=b.length)en=b.length-1;
      const c=b.subarray(st,en+1); return r.writeHead(206,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);}
    r.writeHead(200,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'}); r.end(b); });
});
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
fs.rmSync('/tmp/t/profile-sv',{recursive:true,force:true});
const browser=await launch('/tmp/t/profile-sv');
const page=await newPage(browser,{w:1600,h:900});
await page.evaluateOnNewDocument(()=>{ window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); });
await page.goto(`${ORIGIN}/cur/index.html`,{waitUntil:'load',timeout:180000});
await page.waitForFunction('window.S && window.PS',{timeout:180000});
await sleep(3000);
const r = await page.evaluate(async () => {
  const out = {};
  out.psSchema = window.PS.schema;
  /* ١) مشروع جديد بالكود الحالي: لازم يتكتب بـsv */
  addClip({type:'text', text:'اختبار الإصدار', track:'text', start:0, dur:3});
  addClip({type:'bg', kind:'clay', track:'bg', start:0, dur:10});
  await new Promise(z=>setTimeout(z,300));
  const recNew = await PS.save('مشروع إصدار جديد');
  const jNew = JSON.parse(recNew.json);
  out.newHasSv = jNew.sv; out.newSerKeys = Object.keys(jNew).slice(0,4);
  out.lsHasSv = (()=>{ try{ const j=JSON.parse(localStorage.getItem('montage-autosave')||'{}'); return j.sv; }catch(e){ return 'ERR' } })();
  /* ٢) مشروع قديم (v22، من غير sv): بيتفتح ويترحّل ويتعلم */
  const old = await (await fetch('/fx/v22.json')).json();
  const recOld = {id:'p:old-v22', prof:'default', name:'v22 قديم', ts:Date.now(), json:JSON.stringify(old), media:[], w:old.w||1920, h:old.h||1080, dur:old.dur||12, clips:(old.clips||[]).length};
  await PS.put('projects', recOld);
  window.__toasts=[];
  let err=null; try { await PS.openRec(recOld, true); } catch(e){ err=e.message; }
  await new Promise(z=>setTimeout(z,700));
  out.oldErr = err; out.oldClips = S.clips.length; out.oldToasts = window.__toasts.slice();
  out.oldSvInMemory = PS.normalize(JSON.parse(JSON.stringify(old))).sv;
  /* ٣) نحفظ القديم تاني: لازم يتكتب بـsv:2 */
  const recOld2 = await PS.save('v22 بعد الترحيل');
  out.oldResavedSv = JSON.parse(recOld2.json).sv;
  /* ٤) نفتح المحفوظ الجديد: مفيش رسالة ترحيل */
  window.__toasts=[];
  await PS.openRec(recNew, true);
  await new Promise(z=>setTimeout(z,600));
  out.newOpenToasts = window.__toasts.slice();
  return out;
});
console.log('SV', JSON.stringify(r, null, 1));
await page.screenshot({path:'/tmp/t/shots/schema-version.png'});
console.log('ERRS', page.__errs.slice(0,4));
await browser.close(); srv.close();
