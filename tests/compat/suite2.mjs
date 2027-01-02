import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const TAG = 'v24'; const PORT = 8831; const ORIGIN = `http://127.0.0.1:${PORT}`;
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav','.gobymon':'application/octet-stream'};
const ROOTS = {'/cur':'/workspace/goby-mon/app','/fx':'/tmp/t/fixtures'};
const srv = http.createServer((q,r)=>{
  if(q.method==='POST'&&q.url.startsWith('/upload')){ const p=new URL(q.url,'http://x').searchParams.get('path'); const ch=[]; q.on('data',c=>ch.push(c)); q.on('end',()=>{ fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,Buffer.concat(ch)); r.writeHead(200).end('ok'); }); return; }
  let p = decodeURIComponent(q.url.split('?')[0]);
  const pre = Object.keys(ROOTS).find(k=>p===k||p.startsWith(k+'/'));
  if(!pre) return r.writeHead(404).end('nf');
  let rel = p.slice(pre.length); if(!rel||rel==='/') rel='/index.html';
  const f = path.join(ROOTS[pre], rel);
  fs.readFile(f,(e,b)=>{ if(e) return r.writeHead(404).end('nf');
    const mime = MIME[path.extname(f).toLowerCase()]||'application/octet-stream';
    const range=q.headers.range;
    if(range){ const m=/bytes=(\d*)-(\d*)/.exec(range)||[]; let st=m[1]?+m[1]:0,en=m[2]?+m[2]:b.length-1; if(en>=b.length)en=b.length-1;
      const c=b.subarray(st,en+1); return r.writeHead(206,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);}
    r.writeHead(200,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'}); r.end(b); });
});
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
const out = {};
const browser = await launch('/tmp/t/profile-' + TAG);
const page = await newPage(browser, {w:1680,h:1000});
await page.evaluateOnNewDocument(() => { window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); });
await page.goto(`${ORIGIN}/cur/index.html`, {waitUntil:'load', timeout:180000});
await page.waitForFunction('window.S && window.EXPV3', {timeout:180000});
await sleep(3500);
await page.evaluate(() => { window.__testHook = async (blob, ext) => { const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), {method:'POST', body:blob}); window.__UP = await r.text(); return true; }; });

/* 1) تصدير المشروع القديم */
const expFile = '/tmp/t/out/old-project-export.mp4';
const e1 = await page.evaluate(async (file) => {
  const all = await PS.all('projects');
  const rec = all.filter(p=>String(p.id).startsWith('p:')).sort((a,b)=>b.ts-a.ts)[0];
  let openErr=null; try { await PS.openRec(rec, true); } catch(e){ openErr = e.message; }
  await new Promise(r=>setTimeout(r,800));
  const clipsBefore = S.clips.length;
  window.__OUTPATH = file; window.__UP = null; window.__PROGRESS = [];
  const t = setInterval(()=>{ const el=document.getElementById('exPct'); if(el&&el.textContent) window.__PROGRESS.push(el.textContent.trim()); }, 200);
  let ok=null, err=null;
  try { ok = await fastExport({preset:'proj'}); } catch(e){ err = e.message; }
  clearInterval(t);
  return { openErr, clipsBefore, ok, err, up: window.__UP, last: window.__lastExport||null, summary: window.__lastExportSummary||null,
    progress:[...new Set(window.__PROGRESS)].slice(-6) };
}, expFile);
out.export = e1;
console.log('EXPORT', JSON.stringify(e1));
console.log('FILE', expFile, fs.existsSync(expFile) ? fs.statSync(expFile).size : 'MISSING');
await page.screenshot({path:'/tmp/t/shots/v24-E-export.png'});

/* 2) مسارات بصيغة قديمة (اسم النوع بدل الرقم) */
const st = await page.evaluate(async () => {
  const all = await PS.all('projects');
  const rec = all.filter(p=>String(p.id).startsWith('p:')).sort((a,b)=>b.ts-a.ts)[0];
  const j = JSON.parse(rec.json);
  const kindOf = {}; for (const t of j.tracks) kindOf[t.id] = t.k;
  let n = 0;
  for (const c of j.clips) { if (kindOf[c.track]) { c.track = kindOf[c.track]; n++; } }
  const rec2 = Object.assign({}, rec, {id:'p:stringtrack-test', name:'مسارات نصية', json: JSON.stringify(j), ts: Date.now()});
  await PS.put('projects', rec2);
  window.__toasts = [];
  let err=null; try { await PS.openRec(rec2, true); } catch(e){ err = e.message; }
  await new Promise(r=>setTimeout(r,800));
  const tracksOf={}; for(const c of S.clips){ const k=typeof c.track+':'+c.track; tracksOf[k]=(tracksOf[k]||0)+1; }
  return { converted:n, err, clips:S.clips.length, tracksOf, toasts:window.__toasts.slice() };
});
out.stringTracks = st;
console.log('STRINGTRACKS', JSON.stringify(st));
const pix2 = await page.evaluate(async () => { const sleep=ms=>new Promise(r=>setTimeout(r,ms)); try{seek(1.2)}catch(e){} try{forcePaint()}catch(e){} await sleep(900);
  const cv=document.getElementById('cv'); const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data; let nb=0,sum=0,n=0;
  for(let i=0;i<d.length;i+=4*97){const l=(d[i]+d[i+1]+d[i+2])/3;sum+=l;n++;if(l>8)nb++;} return {nonBlackPct:Math.round(100*nb/n),avgLum:Math.round(sum/n)}; });
out.stringTracksPixels = pix2;
console.log('PIX2', JSON.stringify(pix2));
await page.screenshot({path:'/tmp/t/shots/v24-F-stringtracks.png'});

/* 3) استرجاع نسخة شغل قديمة (ver:) */
const ver = await page.evaluate(async () => {
  const all = await PS.all('projects');
  const v = all.filter(p=>String(p.id).indexOf('ver:')===0).sort((a,b)=>b.ts-a.ts)[0];
  if(!v) return {none:true};
  window.__toasts=[];
  const V = window.GMKEYS && GMKEYS.versions;
  let err=null; try { if (V&&V.restore) await V.restore(v); else await PS.openRec(v, true); } catch(e){ err=e.message; }
  await new Promise(r=>setTimeout(r,700));
  return {id:v.id, name:v.name, clipsRecord:v.clips, clipsOpened:S.clips.length, err, toasts:window.__toasts.slice(), missing:(PS.missing||[]).length};
});
out.verRestore = ver;
console.log('VER', JSON.stringify(ver));

/* 4) سجل حفظ تلقائي بصيغة حساب قديم (auto:prof-قديم) */
const autoOld = await page.evaluate(async () => {
  const all = await PS.all('projects');
  const rec = all.filter(p=>String(p.id).startsWith('p:')).sort((a,b)=>b.ts-a.ts)[0];
  await PS.put('projects', Object.assign({}, rec, {id:'auto:oldacc', prof:'oldacc', name:'حفظ تلقائي', clips:rec.clips, ts:Date.now()-60000}));
  localStorage.removeItem('gm_migrated_v1');
  const before = (await PS.all('projects')).map(p=>p.id);
  await PS.migrate();
  const after = (await PS.all('projects')).map(p=>({id:p.id, prof:p.prof, name:p.name}));
  return { beforeHasOld: before.includes('auto:oldacc'), after, flag: localStorage.getItem('gm_migrated_v1') };
});
out.autoMigrate = autoOld;
console.log('AUTOMIG', JSON.stringify(autoOld));
fs.writeFileSync('/tmp/t/res-suite2.json', JSON.stringify(out,null,1));
console.log('ERRS', page.__errs.slice(0,8));
await browser.close(); srv.close();
