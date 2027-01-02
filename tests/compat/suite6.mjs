import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const OLD = '/tmp/old/v22';
const PORT = 8833, ORIGIN = `http://127.0.0.1:${PORT}`;
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav','.gobymon':'application/octet-stream','.apk':'application/octet-stream','.md':'text/plain','.txt':'text/plain'};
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
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
const browser = await launch('/tmp/t/profile-v22');
const hook = () => { window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); };

/* ---- A) النسخة القديمة (v22 docs) تبني وتحفظ ---- */
const pA = await newPage(browser, {w:1500,h:900});
await pA.evaluateOnNewDocument(hook);
await pA.goto(`${ORIGIN}/old/index.html`, {waitUntil:'load', timeout:180000});
await pA.waitForFunction('window.S && window.PS', {timeout:180000}).catch(e=>console.log('WAIT', e.message));
await sleep(4000);
const a = await pA.evaluate(async () => {
  const sleep = ms=>new Promise(r=>setTimeout(r,ms));
  const grab = async (url,name,type)=>{ const b=await (await fetch(url)).blob(); return new File([b],name,{type}); };
  const files = [ await grab('/old/alley_bg.png','alley_bg.png','image/png'),
                  await grab('/old/test.mp4','test.mp4','video/mp4'),
                  await grab('/old/assets/music/first-light.mp3','first-light.mp3','audio/mpeg') ];
  if (typeof window.importFiles === 'function') { try { await window.importFiles(files); } catch(e){} }
  await sleep(1500);
  /* عناصر بالشكل القديم: مسار باسم النوع، وحقول ناقصة (من غير p، ومن غير dur) */
  const base = { p:{}, trIn:'none', trOut:'none', trD:.5, filt:'none' };
  const clips = [
    Object.assign({id:101,type:'text',track:'text',start:0.5,dur:3,text:'نص من v22',name:'نص قديم'}, base),
    Object.assign({id:102,type:'text',track:'text',start:1.0,dur:3,text:'نص تاني',name:'نص قديم ٢'}, base),
    {id:103,type:'media',kind:'image',track:'media',start:0,dur:4,mediaName:'alley_bg.png',name:'alley_bg.png',p:{}},
    {id:104,type:'media',kind:'video',track:'media',start:5,dur:3,mediaName:'test.mp4',name:'test.mp4',p:{}},
    {id:105,type:'audio',track:'audio',start:0.2,dur:4,mediaName:'first-light.mp3',name:'first-light.mp3',p:{}},
    {id:106,type:'bg',kind:'clay',track:'bg',start:0,dur:12,p:{}},
    {id:107,type:'fx',kind:'vignette',track:'fx',start:0,dur:12,p:{}},
    /* عنصر من غير p ومن غير dur — شكل مشاريع أقدم */
    {id:108,type:'text',track:'text',start:6,text:'ناقص'}
  ];
  S.clips = clips; S.dur = 12;
  const rec = await PS.save('مشروع v22');
  const bytes = new Uint8Array(await (await PS.exportRec(rec)).arrayBuffer());
  let s=''; const CH=0x8000; for(let i=0;i<bytes.length;i+=CH) s+=String.fromCharCode.apply(null,bytes.subarray(i,i+CH));
  return {clips:rec.clips, media:(rec.media||[]).length, mediaList:(rec.media||[]).map(m=>m.kind+':'+m.name),
    json:rec.json, b64:btoa(s), id:rec.id, serKeys:Object.keys(JSON.parse(ser())), tracks:S.tracks.map(t=>t.id+':'+t.k)};
});
console.log('A v22 SAVED', JSON.stringify({clips:a.clips, media:a.mediaList, serKeys:a.serKeys}));
fs.writeFileSync('/tmp/t/fixtures/v22.json', a.json);
fs.writeFileSync('/tmp/t/fixtures/v22.gobymon', Buffer.from(a.b64,'base64'));
await pA.screenshot({path:'/tmp/t/shots/v22-A-old.png'});

/* ---- B) الكود الحالي يفتحها ---- */
const pB = await newPage(browser, {w:1680,h:1000});
await pB.evaluateOnNewDocument(hook);
await pB.goto(`${ORIGIN}/cur/index.html`, {waitUntil:'load', timeout:180000});
await pB.waitForFunction('window.S && window.PS', {timeout:180000});
await sleep(3500);
const b = await pB.evaluate(async () => {
  const all = await PS.all('projects');
  const rec = all.filter(p=>String(p.id).startsWith('p:')).sort((x,y)=>y.ts-x.ts)[0];
  if(!rec) return {err:'no record', listing:all.map(p=>p.id)};
  window.__toasts=[]; let err=null;
  try { await PS.openRec(rec, true); } catch(e){ err=e.message; }
  await new Promise(r=>setTimeout(r,1200));
  const tracksOf={}, byType={};
  for(const c of S.clips){ tracksOf[c.track]=(tracksOf[c.track]||0)+1; byType[c.type]=(byType[c.type]||0)+1; }
  const byT={}; for(const c of S.clips)(byT[c.track]=byT[c.track]||[]).push(c);
  let overlaps=0; for(const k in byT){const arr=byT[k].sort((x,y)=>x.start-y.start); for(let i=1;i<arr.length;i++) if(arr[i].start<arr[i-1].start+arr[i-1].dur-1e-6) overlaps++;}
  const kindOf = id => { const t=S.tracks.find(t=>t.id===id); return t?t.k:null; };
  return {err, name:rec.name, clips:S.clips.length, media:S.media.length, missing:(PS.missing||[]), toasts:window.__toasts.slice(),
    byType, tracksOf, overlaps, kindOfTrack:S.clips.map(c=>c.type+'@'+kindOf(c.track)),
    noStart:S.clips.filter(c=>!(c.start>=0)).length, noDur:S.clips.filter(c=>!(c.dur>0)).length,
    mediaKinds:S.media.map(m=>m.kind+':'+m.name)};
});
console.log('B OPENED', JSON.stringify(b));
const pix = await pB.evaluate(async () => { const sleep=ms=>new Promise(z=>setTimeout(z,ms)); try{seek(1.0)}catch(e){} try{forcePaint()}catch(e){} await sleep(1200);
  const cv=document.getElementById('cv'); const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data; let nb=0,sum=0,n=0;
  for(let i=0;i<d.length;i+=4*97){const l=(d[i]+d[i+1]+d[i+2])/3;sum+=l;n++;if(l>8)nb++;} return {nonBlackPct:Math.round(100*nb/n),avgLum:Math.round(sum/n)}; });
console.log('PIX', JSON.stringify(pix));
await pB.screenshot({path:'/tmp/t/shots/v22-B-new-open.png'});
console.log('ERRS', pB.__errs.slice(0,5));
await browser.close(); srv.close();
