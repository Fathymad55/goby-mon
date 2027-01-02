import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const OLD = process.argv[2] || '/tmp/old/v24';
const TAG = process.argv[3] || 'v24';
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav','.gobymon':'application/octet-stream'};
const ROOTS = {'/cur':'/workspace/goby-mon/app','/old':OLD,'/fx':'/tmp/t/fixtures'};
const srv = http.createServer((q,r)=>{ let p = decodeURIComponent(q.url.split('?')[0]);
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
async function listen(s, start){ for(let p=start;p<start+40;p++){ try{ await new Promise((res,rej)=>{ s.once('error',rej); s.listen(p,'127.0.0.1',res); }); return p; }catch(e){} } throw new Error('no free port'); }
const PORT = await listen(srv, +(process.argv[4]||8831));
const ORIGIN = `http://127.0.0.1:${PORT}`;
const out = { tag:TAG, port:PORT, phases:{} };
const browser = await launch('/tmp/t/profile-' + TAG);
const hook = () => { window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); };

/* ---------- A) النسخة القديمة: بناء مشروع حقيقي وحفظه ---------- */
const pA = await newPage(browser);
await pA.evaluateOnNewDocument(hook);
await pA.goto(`${ORIGIN}/old/index.html`, {waitUntil:'load', timeout:180000});
await pA.waitForFunction('window.S && window.PS', {timeout:180000});
await sleep(3500);
const a = await pA.evaluate(async () => {
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  const log = [];
  demo(); await sleep(2000); log.push('demo:'+S.clips.length);
  const grab = async (url, name, type) => { const b = await (await fetch(url)).blob(); return new File([b], name, {type}); };
  const files = [ await grab('/old/alley_bg.png','alley_bg.png','image/png'),
                  await grab('/old/test.mp4','test.mp4','video/mp4'),
                  await grab('/old/test-tone.wav','test-tone.wav','audio/wav') ];
  await importFiles(files); await sleep(1500);
  log.push('media:'+S.media.length+':'+S.media.map(m=>m.kind).join(','));
  const im = S.media.find(m=>m.kind==='image'), vi = S.media.find(m=>m.kind==='video'), au = S.media.find(m=>m.kind==='audio');
  if (im) addClip({type:'media', kind:'image', name:im.name, mediaName:im.name, track:'media', start:0.6, dur:4});
  if (vi) addClip({type:'media', kind:'video', name:vi.name, mediaName:vi.name, track:'media', start:5.2, dur:3});
  if (au) addClip({type:'audio', name:au.name, mediaName:au.name, track:'audio', start:0.4, dur:3});
  addClip({type:'text', text:'مشروع قديم', name:'نص قديم', track:'text', start:1.2, dur:3, p:{}});
  await sleep(1200);
  S.__demo = false;
  const autoOk = (()=>{ try { return !!forceAutosave(); } catch(e){ return 'ERR '+e.message; } })();
  const rec = await PS.save('مشروع قديم ' + (window.BUILD_VERSION||''));
  const bytes = new Uint8Array(await (await PS.exportRec(rec)).arrayBuffer());
  let s=''; const CH=0x8000; for(let i=0;i<bytes.length;i+=CH) s+=String.fromCharCode.apply(null,bytes.subarray(i,i+CH));
  return { build: window.BUILD_VERSION, log, autoOk, autoLen:(localStorage.getItem('montage-autosave')||'').length,
    id: rec.id, name: rec.name, clips: rec.clips, mediaCount:(rec.media||[]).length, mediaList:(rec.media||[]),
    json: rec.json, serKeys: Object.keys(JSON.parse(ser())), b64: btoa(s),
    clipSample: S.clips.slice(-6).map(c=>({type:c.type,kind:c.kind,track:c.track,start:c.start,dur:c.dur,mediaName:c.mediaName})) };
});
fs.writeFileSync(`/tmp/t/fixtures/${TAG}.json`, a.json);
fs.writeFileSync(`/tmp/t/fixtures/${TAG}.gobymon`, Buffer.from(a.b64,'base64'));
fs.writeFileSync(`/tmp/t/fixtures/${TAG}.meta.json`, JSON.stringify({build:a.build,id:a.id,name:a.name,clips:a.clips,media:a.mediaList,serKeys:a.serKeys,log:a.log,autoOk:a.autoOk,autoLen:a.autoLen},null,1));
out.phases.old = {build:a.build, log:a.log, autoOk:a.autoOk, autoLen:a.autoLen, clips:a.clips, media:a.mediaCount, mediaList:a.mediaList.map(m=>m.kind+':'+m.name), serKeys:a.serKeys, clipSample:a.clipSample, gobymonBytes: fs.statSync(`/tmp/t/fixtures/${TAG}.gobymon`).size};
await pA.screenshot({path:`/tmp/t/shots/${TAG}-A-old.png`});
out.phases.old.errs = pA.__errs.slice(0,6);
console.log('A', JSON.stringify(out.phases.old));

/* ---------- B) الكود الحالي: نفس الأصل، نفس الـIndexedDB ---------- */
const pB = await newPage(browser);
await pB.evaluateOnNewDocument(hook);
await pB.goto(`${ORIGIN}/cur/index.html`, {waitUntil:'load', timeout:180000});
await pB.waitForFunction('window.S && window.PS', {timeout:180000});
await sleep(4000);
const b = await pB.evaluate(async () => {
  const all = await PS.all('projects');
  const rec = all.filter(p=>String(p.id).startsWith('p:')).sort((x,y)=>y.ts-x.ts)[0];
  const listing = all.map(p=>({id:p.id,name:p.name,clips:p.clips,media:(p.media||[]).length,prof:p.prof}));
  if(!rec) return {listing, err:'no project record'};
  window.__toasts=[]; let err=null;
  try { await PS.openRec(rec, true); } catch(e){ err = e.message; }
  await new Promise(r=>setTimeout(r,1200));
  const tracksOf={}, byType={};
  for(const c of S.clips){ const k=typeof c.track+':'+c.track; tracksOf[k]=(tracksOf[k]||0)+1; byType[c.type]=(byType[c.type]||0)+1; }
  return {listing, err, name:rec.name, clips:S.clips.length, media:S.media.length, missing:(PS.missing||[]), toasts:window.__toasts.slice(),
    byType, tracksOf, dur:S.dur, w:S.w, h:S.h, tracks:S.tracks.map(t=>t.id+':'+t.k),
    uniqIds:new Set(S.clips.map(c=>c.id)).size, noStart:S.clips.filter(c=>!(c.start>=0)).length, noDur:S.clips.filter(c=>!(c.dur>0)).length,
    mediaKinds:S.media.map(m=>m.kind+':'+m.name), linkedEl:S.clips.filter(c=>c.type==='media').map(c=>({n:c.mediaName,el:!!c.el})),
    audioBuf:S.clips.filter(c=>c.type==='audio').map(c=>({n:c.mediaName,buf:!!c.buf}))};
});
const pix = await pB.evaluate(async () => {
  const sleep = ms=>new Promise(r=>setTimeout(r,ms));
  try{seek(1.2)}catch(e){} try{forcePaint()}catch(e){} await sleep(1200);
  const cands=[...document.querySelectorAll('canvas')].map(c=>({id:c.id,w:c.width,h:c.height,a:c.width*c.height})).sort((x,y)=>y.a-x.a);
  const best=cands[0]; const cv=document.getElementById(best.id); const ctx=cv.getContext('2d');
  const d=ctx.getImageData(0,0,cv.width,cv.height).data; let nb=0,sum=0,n=0;
  for(let i=0;i<d.length;i+=4*97){const l=(d[i]+d[i+1]+d[i+2])/3;sum+=l;n++;if(l>8)nb++;}
  return {canvas:best.id, nonBlackPct:Math.round(100*nb/n), avgLum:Math.round(sum/n)};
});
await pB.screenshot({path:`/tmp/t/shots/${TAG}-B-new-open.png`});
out.phases.newOpen = {...b, pixels:pix, errs:pB.__errs.slice(0,6)};
console.log('B', JSON.stringify(out.phases.newOpen));

/* ---------- C) الإقلاع العادي (استرجاع آخر مشروع + الحفظ التلقائي) ---------- */
await pB.reload({waitUntil:'load'});
await pB.waitForFunction('window.S && window.PS', {timeout:120000});
await sleep(6000);
const c = await pB.evaluate(() => ({clips:S.clips.length, media:S.media.length, name:(PS.cur&&PS.cur.name)||'', toasts:window.__toasts.slice(), missing:(PS.missing||[]).length, autoLS: (()=>{try{const j=JSON.parse(localStorage.getItem('montage-autosave')||'null');return j?j.clips.length:0}catch(e){return -1}})()}));
await pB.screenshot({path:`/tmp/t/shots/${TAG}-C-boot.png`});
out.phases.boot = c;
console.log('C', JSON.stringify(c));

/* ---------- D) استيراد ملف .gobymon القديم ---------- */
const d = await pB.evaluate(async (tag) => {
  try {
    const b = await (await fetch('/fx/'+tag+'.gobymon')).blob();
    const f = new File([b], tag+'.gobymon', {type:'application/octet-stream'});
    window.__toasts=[];
    const rec = await PS.importFile(f);
    return {ok:true, name:rec.name, clips:rec.clips, media:(rec.media||[]).length, fixed:rec.fixed||null, toasts:window.__toasts.slice()};
  } catch(e) { return {ok:false, err:e.message}; }
}, TAG);
out.phases.import = d;
console.log('D', JSON.stringify(d));
await pB.screenshot({path:`/tmp/t/shots/${TAG}-D-import.png`});

fs.writeFileSync(`/tmp/t/res-${TAG}.json`, JSON.stringify(out,null,1));
await browser.close(); srv.close();
