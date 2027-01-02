import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const APP = process.argv[2] || '/workspace/goby-mon/app';
const TAG = process.argv[3] || 'cur';
const PORT = +(process.argv[4] || 8840), ORIGIN = `http://127.0.0.1:${PORT}`;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=http.createServer((q,r)=>{
  if(q.method==='POST'&&q.url.startsWith('/upload')){ const p=new URL(q.url,'http://x').searchParams.get('path'); const ch=[]; q.on('data',c=>ch.push(c)); q.on('end',()=>{ fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,Buffer.concat(ch)); r.writeHead(200).end('ok'); }); return; }
  let p=decodeURIComponent(q.url.split('?')[0]); if(p==='/')p='/index.html';
  const f=path.join(APP,p);
  fs.readFile(f,(e,b)=>{ if(e) return r.writeHead(404).end('nf');
    const mime=MIME[path.extname(f).toLowerCase()]||'application/octet-stream'; const range=q.headers.range;
    if(range){const m=/bytes=(\d*)-(\d*)/.exec(range)||[]; let st=m[1]?+m[1]:0,en=m[2]?+m[2]:b.length-1; if(en>=b.length)en=b.length-1;
      const c=b.subarray(st,en+1); return r.writeHead(206,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);}
    r.writeHead(200,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'}); r.end(b); });
});
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
fs.rmSync('/tmp/t/profile-'+TAG,{recursive:true,force:true});
const browser=await launch('/tmp/t/profile-'+TAG);
const page=await newPage(browser,{w:1680,h:1000});
await page.evaluateOnNewDocument(()=>{ window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); });
await page.goto(`${ORIGIN}/index.html`,{waitUntil:'load',timeout:180000});
await page.waitForFunction('window.S && window.EXPV3',{timeout:180000});
await sleep(3500);
await page.evaluate(()=>{ window.__testHook = async (blob, ext) => { const r = await fetch('/upload?path='+encodeURIComponent(window.__OUTPATH),{method:'POST',body:blob}); window.__UP = await r.text(); return true; }; });
const built = await page.evaluate(async () => {
  const sleep=ms=>new Promise(z=>setTimeout(z,ms));
  const grab=async(url,name,type)=>{ const b=await (await fetch(url)).blob(); return new File([b],name,{type}); };
  await importFiles([ await grab('/assets/gm-dub-bg.png','gm-dub-bg.png','image/png') ]);
  await sleep(900);
  const im = S.media.find(m=>m.kind==='image');
  addClip({type:'text', text:'مشروع جديد', track:'text', start:0.5, dur:3});
  if (im) addClip({type:'media', kind:'image', name:im.name, mediaName:im.name, track:'media', start:0, dur:4});
  addClip({type:'bg', kind:'clay', track:'bg', start:0, dur:10});
  addClip({type:'fx', kind:'vignette', track:'fx', start:0, dur:10});
  await sleep(800);
  return {clips:S.clips.length, media:S.media.length, dur:S.dur};
});
console.log('BUILT', JSON.stringify(built));
const exp = await page.evaluate(async (file) => {
  window.__OUTPATH = file; window.__UP=null; window.__PROGRESS=[];
  const t=setInterval(()=>{ const el=document.getElementById('exPct'); if(el&&el.textContent) window.__PROGRESS.push(el.textContent.trim()); }, 300);
  let ok=null, err=null, t0=Date.now();
  try { ok = await fastExport({preset:'proj'}); } catch(e){ err=e.message; }
  clearInterval(t);
  return {ok, err, ms:Date.now()-t0, up:window.__UP, last:window.__lastExport||null, progress:[...new Set(window.__PROGRESS)].slice(-4),
    dialog:(document.getElementById('exInfo')||{}).textContent||''};
}, `/tmp/t/out/${TAG}-new.mp4`);
console.log('EXPORT', JSON.stringify(exp));
console.log('FILE', fs.existsSync(`/tmp/t/out/${TAG}-new.mp4`) ? fs.statSync(`/tmp/t/out/${TAG}-new.mp4`).size : 'MISSING');
const rt = await page.evaluate(async () => {
  const before = JSON.parse(ser());
  const rec = await PS.save('مشروع جديد اختبار');
  await PS.newProject(); await new Promise(r=>setTimeout(r,400));
  let err=null; try { await PS.openRec(rec, true); } catch(e){ err=e.message; }
  await new Promise(r=>setTimeout(r,900));
  const after = JSON.parse(ser());
  const strip = c => { const o={...c}; for(const k in o) if(k[0]==='_'||k==='el'||k==='buf'||k==='srcFile') delete o[k]; return o; };
  const A = before.clips.map(strip), B = after.clips.map(strip);
  const diffs=[];
  for(let i=0;i<Math.max(A.length,B.length);i++){ const a=A[i]||{}, b=B[i]||{};
    const ks=new Set([...Object.keys(a),...Object.keys(b)]);
    for(const k of ks){ if(k==='mediaName') continue; if(JSON.stringify(a[k])!==JSON.stringify(b[k])) diffs.push({i,k,a:a[k],b:b[k]}); } }
  return {err, clipsBefore:A.length, clipsAfter:B.length, diffs:diffs.slice(0,10), diffCount:diffs.length, tracks:B.map(c=>c.type+'@'+c.track)};
});
console.log('ROUNDTRIP', JSON.stringify(rt));
await page.screenshot({path:`/tmp/t/shots/${TAG}-new-roundtrip.png`});
console.log('ERRS', page.__errs.slice(0,5));
await browser.close(); srv.close();
