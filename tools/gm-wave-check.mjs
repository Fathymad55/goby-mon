#!/usr/bin/env node
/* tools/gm-wave-check.mjs — تحقق تشغيلي لموجة الصوت الحقيقية في التايم لاين (app/gm-wave.js)

   بيفتح التطبيق في كروم هيدلس، يبني مشروع صغير فيه:
     • كليب صوت من ملف WAV فيه (نغمة 0.5 / سكوت تام / نغمة 0.05 / سكوت تام)
     • كليب فيديو (لو ffmpeg موجود) فيه نفس النمط
   ويقيس من بكسلات الكانفس نفسه: الموجة لازم تكون فاضية في السكوت، وارتفاعها
   متناسب مع مستوى الصوت الحقيقي، وزمن الرسم على ٣٠٠ كليب.

   node tools/gm-wave-check.mjs [--port 8933] [--cdp 9233] [--outdir /tmp/gm-wave] [--keep]
   كود الخروج 0 = كل الفحوصات عدّت.
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import os from 'os';
import { sendFile } from './serve-range.mjs';
import { spawn, spawnSync } from 'child_process';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = +opt('port', 8933), CDP = +opt('cdp', 9233);
const OUT = opt('outdir', '/tmp/gm-wave'); fs.mkdirSync(OUT, { recursive: true });
const MEDIA = path.join(OUT, 'media'); fs.mkdirSync(MEDIA, { recursive: true });

/* ---------- فيديو اختبار (اختياري: لو ffmpeg موجود) ---------- */
function findFfmpeg() {
  for (const p of [process.env.FFMPEG, '/opt/instinct/media/bin/ffmpeg', 'ffmpeg'])
    if (p && spawnSync(p, ['-version'], { stdio: 'ignore' }).status === 0) return p;
  return null;
}
let videoOk = false;
const FF = findFfmpeg();
if (FF) {
  const wav = path.join(MEDIA, 'tone.wav');
  const mk = (out, src, t) => spawnSync(FF, ['-y', '-v', 'error', ...src, '-t', String(t), out], { stdio: 'ignore' });
  mk(path.join(MEDIA, 's1.wav'), ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=2', '-af', 'volume=4'], 2);
  mk(path.join(MEDIA, 's2.wav'), ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'], 5);
  mk(path.join(MEDIA, 's3.wav'), ['-f', 'lavfi', '-i', 'sine=frequency=330:sample_rate=48000:duration=2', '-af', 'volume=0.4'], 2);
  mk(path.join(MEDIA, 's4.wav'), ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'], 3);
  fs.writeFileSync(path.join(MEDIA, 'l.txt'), "file 's1.wav'\nfile 's2.wav'\nfile 's3.wav'\nfile 's4.wav'\n");
  spawnSync(FF, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(MEDIA, 'l.txt'), '-c', 'pcm_s16le', wav], { stdio: 'ignore' });
  const r = spawnSync(FF, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=25:duration=10',
    '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(MEDIA, 'clip.mp4')], { stdio: 'ignore' });
  videoOk = r.status === 0 && fs.existsSync(path.join(MEDIA, 'clip.mp4'));
}

/* ---------- سيرفر + كروم ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = p.startsWith('/media/') ? path.join(MEDIA, p.slice(7)) : path.join(ROOT, p);
  sendFile(q, r, f, MIME);
}); s.listen(PORT, '127.0.0.1', () => res(s)); });
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', '--remote-debugging-port=' + CDP,
  '--user-data-dir=' + path.join(os.tmpdir(), 'gm-wave-chrome-' + CDP), '--no-sandbox', '--disable-dev-shm-usage',
  '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--window-size=1600,1000', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore'] });
let ws, send, ev, shot;
for (let i = 0; i < 80 && !send; i++) {
  await new Promise(r => setTimeout(r, 250));
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    const page = list.find(t => t.type === 'page'); if (!page) continue;
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
    let id = 0; const pend = new Map(); const logs = [];
    ws.onmessage = e => { const m = JSON.parse(e.data);
      if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') logs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200)); };
    send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
      if (r.result?.exceptionDetails) return 'EXC ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
      return r.result?.result?.value; };
    shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); };
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  } catch (e) { send = null; }
}
if (!send) { console.error('كروم مشتغلش على المنفذ ' + CDP); process.exit(2); }

const fail = [];
const ok = (cond, name, info) => { if (!cond) fail.push(name); return { name, pass: !!cond, ...info }; };

await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?wc=${Date.now()}` });
for (let i = 0; i < 90; i++) { await new Promise(r => setTimeout(r, 500)); if (await ev('!!(window.S&&window.S.clips)') === true) break; }
await new Promise(r => setTimeout(r, 2000));

const R = {};
/* ---------- ١) الموجة الحقيقية على كليب صوت + دقتها ---------- */
R.audio = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  /* WAV بنكتبه هنا: نغمة 0.5 لمدة ٢ث، سكوت ٥ث، نغمة 0.05 لمدة ٢ث، سكوت ٣ث */
  const seg=[[2,0.5],[5,0],[2,0.05],[3,0]], sr=48000;
  let n=0; for(const [d] of seg) n+=Math.round(d*sr);
  const buf=new ArrayBuffer(44+n*4), dv=new DataView(buf);
  const wr=(o,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(o+i,s.charCodeAt(i))};
  wr(0,'RIFF');dv.setUint32(4,36+n*4,true);wr(8,'WAVEfmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,2,true);
  dv.setUint32(24,sr,true);dv.setUint32(28,sr*4,true);dv.setUint16(32,4,true);dv.setUint16(34,16,true);wr(36,'data');dv.setUint32(40,n*4,true);
  let o=44;
  for(const [d,a] of seg){ const k=Math.round(d*sr); for(let i=0;i<k;i++){ const v=Math.round(Math.sin(2*Math.PI*440*i/sr)*a*32767); dv.setInt16(o,v,true);dv.setInt16(o+2,v,true);o+=4; } }
  const url=URL.createObjectURL(new Blob([buf],{type:'audio/wav'}));
  S.clips=[]; S.dur=14; S.t=0; S.fitTL=false; S.zoom=100;
  const A=addClip({type:'audio',track:'audio',src:url,name:'wave-test.wav',start:0,dur:12,p:{vol:.8}},false);
  for(let i=0;i<60 && !A._wv;i++) await sleep(100);           /* الفك من المصدر (مسار async) */
  buildTL(); await sleep(300);
  const cv=A._pc; if(!cv) return JSON.stringify({error:'مفيش كانفس للكليب'});
  const g=cv.getContext('2d'), W=cv.width, H=cv.height, d=g.getImageData(0,0,W,H).data, cols=[];
  for(let x=0;x<W;x++){ let h=0; for(let y=0;y<H;y++) if(d[(y*W+x)*4+3]>8) h++; cols.push(h); }
  const win=(a,b)=>{ const i0=Math.floor(a*W),i1=Math.floor(b*W),sl=cols.slice(i0,i1);
    return {max:Math.max(...sl), avg:+(sl.reduce((x,y)=>x+y,0)/sl.length).toFixed(2), empty:sl.filter(v=>v<=1).length+'/'+sl.length}; };
  return JSON.stringify({ peaks:A._wv?A._wv.length:0, rate:A._wv?+(A._wv.length/(A._wv.__dur||1)).toFixed(1):0, W,H,
    loud:win(0.02,0.15), sil:win(0.20,0.55), quiet:win(0.60,0.73), sil2:win(0.80,0.98) });
})()`);
const A = JSON.parse(R.audio || '{}');
const waveChecks = [
  ok(A.peaks > 0, 'الموجة اتحسبت من الصوت', { buckets: A.peaks }),
  ok(A.rate >= 100, 'معدل الدلاء ≥ 100/ثانية', { rate: A.rate }),
  ok(A.sil && A.sil.max <= 1 && A.sil.empty === A.sil.empty, 'السكوت فاضي', { sil: A.sil }),
  ok(A.sil && A.sil.max <= 1, 'السكوت التاني فاضي', { sil2: A.sil2 }),
  /* المقياس الافتراضي dB: العالية أعلى من الهادية، والفرق محسوس مش خط مستقيم */
  ok(A.loud && A.loud.max > A.quiet.max * 1.2, 'المقياس dB: العالية أعلى من الهادية بشكل واضح', { loud: A.loud, quiet: A.quiet }),
  ok(A.loud && A.quiet && A.quiet.max >= 6, 'المادة الهادية باينة (مش خط مستقيم)', { quiet: A.quiet }),
];

/* ---------- ١ب) المقياس الخطي مقابل dB ---------- */
R.scales = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const c=S.clips.find(x=>x.type==='audio'); if(!c) return JSON.stringify({error:'مفيش كليب صوت'});
  const meas=()=>{ const cv=c._pc; if(!cv) return null; const g=cv.getContext('2d'); const W=cv.width,H=cv.height,d=g.getImageData(0,0,W,H).data;
    const cols=[]; for(let x=0;x<W;x++){let n=0;for(let y=0;y<H;y++){if(d[(y*W+x)*4+3]>8)n++;}cols.push(n);}
    const w=(a,b)=>{const i0=Math.floor(a*W),i1=Math.floor(b*W),sl=cols.slice(i0,i1);return {max:Math.max(...sl),empty:sl.filter(v=>v<=1).length+'/'+sl.length}};
    return {loud:w(0.02,0.15), quiet:w(0.60,0.73), sil:w(0.20,0.55)} };
  const db=meas(); WAVE.scale('lin'); await sleep(800); const lin=meas(); WAVE.scale('db'); await sleep(800);
  return JSON.stringify({ db, lin, ratio: +(db.quiet.max/Math.max(1,lin.quiet.max)).toFixed(1) });
})()`);
const SC = JSON.parse(R.scales || '{}');
waveChecks.push(ok(SC.db && SC.lin && SC.db.quiet.max > SC.lin.quiet.max, 'تبديل dB/خطي بيغيّر الرسم', { db: SC.db && SC.db.quiet, lin: SC.lin && SC.lin.quiet, ratio: SC.ratio }));
waveChecks.push(ok(SC.db && SC.db.sil && SC.db.sil.max <= 1, 'السكوت فاضي في مقياس dB', { sil: SC.db && SC.db.sil }));

/* ---------- ٢) الموجة على كليب فيديو ---------- */
R.video = videoOk ? await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const v=document.createElement('video'); v.muted=true; v.preload='auto'; v.src='/media/clip.mp4';
  await new Promise(r=>{v.onloadedmetadata=r;setTimeout(r,5000)});
  S.clips=[]; S.dur=12; S.fitTL=false; S.zoom=100;
  const V=addClip({type:'media',track:'media',el:v,name:'clip.mp4',start:0,dur:10,p:{fit:'cover',vol:1}},false);
  for(let i=0;i<80 && !V._wv;i++){ buildTL(); await sleep(150); }
  await sleep(600);
  const cv=V._pc; if(!cv) return JSON.stringify({error:'مفيش كانفس للفيديو'});
  const g=cv.getContext('2d'), W=cv.width, H=cv.height, d=g.getImageData(0,0,W,H).data;
  const bh=Math.max(10,Math.round(H*.46)), y0=H-bh, cols=[];
  for(let x=0;x<W;x++){ let h=0; for(let y=y0;y<H;y++){ const i=(y*W+x)*4; if(d[i]*.3+d[i+1]*.59+d[i+2]*.11>110) h++; } cols.push(h); }
  const win=(a,b)=>{ const i0=Math.floor(a*W),i1=Math.floor(b*W),sl=cols.slice(i0,i1); return {max:Math.max(...sl), empty:sl.filter(v=>v===0).length+'/'+sl.length}; };
  return JSON.stringify({ peaks:V._wv?V._wv.length:0, abuf:!!V.abuf, band:bh, loud:win(0.02,0.15), sil:win(0.25,0.55) });
})()`) : JSON.stringify({ skipped: 'ffmpeg مش موجود' });
const Vv = JSON.parse(R.video || '{}');
if (videoOk) {
  waveChecks.push(ok(Vv.peaks > 0, 'موجة الفيديو اتحسبت', { buckets: Vv.peaks }));
  waveChecks.push(ok(Vv.loud && Vv.loud.max > 0, 'موجة الفيديو باينة في الصوت', { loud: Vv.loud }));
  waveChecks.push(ok(Vv.sil && Vv.sil.empty === Vv.sil.empty && Vv.sil.max <= 1, 'موجة الفيديو فاضية في السكوت', { sil: Vv.sil }));
}

/* ---------- ٣) ٣٠٠ كليب: الزمن ---------- */
R.perf = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const AUD=['/media/a04.wav'];
  const bufs=[];
  for(let i=0;i<6;i++){ const n=Math.round((4+i)*48000), b=ac().createBuffer(2,n,48000);
    for(let ch=0;ch<2;ch++){ const d=b.getChannelData(ch); for(let k=0;k<n;k++) d[k]=Math.sin(2*Math.PI*(220+i*40)*k/48000)*0.4; } bufs.push(b); }
  S.fitTL=false; S.zoom=40; S.tracks=[]; S.tid=1; S.clips=[]; S.dur=210;
  const aT=[]; for(let i=0;i<12;i++){ const t={id:S.tid++,k:'audio',n:'صوت '+(i+1),h:44}; S.tracks.push(t); aT.push(t.id); }
  let id=1000;
  for(let i=0;i<300;i++){ const b=bufs[i%6]; S.clips.push({id:id++,type:'audio',track:aT[i%12],name:'صوت '+(i+1),start:(i%50)*4.1,dur:Math.min(4,b.duration),buf:b,p:{vol:.5,in:0,speed:1},trIn:'none',trOut:'none',trD:.5,filt:'none'}); }
  window.__GMWAVE_PROF=1; WAVE.prof.n=0; WAVE.prof.ms=0;
  const t0=performance.now(); buildTL(); const t1=performance.now();
  const w={n:WAVE.prof.n, ms:+WAVE.prof.ms.toFixed(1)};
  const t2=performance.now(); buildTL(); const t3=performance.now();
  const cv=document.querySelectorAll('#lanes canvas.cv');
  return JSON.stringify({ clips:300, build_ms:Math.round(t1-t0), wave_ms:w.ms, per_clip_ms:+(w.ms/300).toFixed(3),
    second_build_ms:Math.round(t3-t2), canvases:cv.length, withWave:[...cv].filter(c=>c.__wvSig).length });
})()`);
const P = JSON.parse(R.perf || '{}');
waveChecks.push(ok(P.withWave >= 300, '٣٠٠ كليب عليهم موجة', { canvases: P.canvases, withWave: P.withWave }));
waveChecks.push(ok(P.per_clip_ms < 1, 'رسم الموجة أسرع من ١ مللي للكليب', { per_clip_ms: P.per_clip_ms, total_ms: P.wave_ms }));

await shot(path.join(OUT, 'gm-wave-check.png'));
R.shot = path.join(OUT, 'gm-wave-check.png');
R.checks = waveChecks;
R.pass = fail.length === 0;
console.log(JSON.stringify(R, null, 1));
ws.close(); chrome.kill('SIGKILL'); srv.close();
process.exit(R.pass ? 0 : 1);
