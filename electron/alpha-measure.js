/* قياس تصدير الألفا على ويندوز الحقيقي (Electron، مش كروم على لينكس).
   بيشغّل التطبيق المبني في electron/app، بيصدّر كل أداة تراكب من نفس مسار المستخدم
   (STEXPORT.exportOverlay) ويسيب الملف على القرص، وبعدها بيقيس بـffprobe:
   البايتات، قناة الألفا (pix_fmt/codec)، وPSNR بين الفريم قبل الترميز والفريم المفكوك.
   الاستخدام: npx electron alpha-measure.js   (بيكتب alpha-measure/measures.json ويطبع MEASURE {...} لكل أداة) */
const { app, BrowserWindow, session } = require('electron');
const path = require('path');
const fs = require('fs');
const cp = require('child_process');

const OUT = process.env.GOBY_OUT || path.join(__dirname, 'alpha-measure');
fs.mkdirSync(OUT, { recursive: true });
const TOOLS = (process.env.GOBY_TOOLS || 'carousel3d,card,motion,datachips,datacmp,objects3d,char3d,toon2d').split(',');
const FRAME = process.env.GOBY_FRAME || 'reels';
const DUR = process.env.GOBY_DUR || '0.5';

function sh(cmd, args) {
  try { return cp.execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { return ((e.stdout || '') + (e.stderr || '')).trim(); }
}
function ffprobe(file) {
  const txt = sh('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]);
  try {
    const j = JSON.parse(txt);
    const v = (j.streams || []).find(s => s.codec_type === 'video') || {};
    return {
      codec: v.codec_name || null, pix_fmt: v.pix_fmt || null, profile: v.profile || null,
      w: v.width || null, h: v.height || null, frames: +(v.nb_frames || 0) || null,
      has_alpha_side_data: !!(v.side_data_list || []).some(s => /alpha/i.test(JSON.stringify(s))),
      duration: +(j.format && j.format.duration) || null,
      bytes_on_disk: +(j.format && j.format.size) || null
    };
  } catch (e) { return { ffprobe_error: txt.slice(0, 400) }; }
}
function psnr(a, b) {
  const txt = sh('ffmpeg', ['-hide_banner', '-nostats', '-i', a, '-i', b, '-lavfi',
    '[0:v]format=rgba,format=gbrp[a];[1:v]format=rgba,format=gbrp[b];[a][b]psnr', '-f', 'null', '-']);
  const m = txt.match(/average:([0-9.]+|inf)/i);
  return m ? m[1] : ('err:' + txt.slice(-200));
}

app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('disable-dev-shm-usage');

app.whenReady().then(async () => {
  const results = [];
  const win = new BrowserWindow({ show: false, width: 1000, height: 1400, webPreferences: { nodeIntegration: false, contextIsolation: true } });
  let waitDone = null;
  session.defaultSession.on('will-download', (e, item) => {
    const p = path.join(OUT, item.getFilename());
    try { item.setSavePath(p); } catch (x) {}
    item.once('done', (ev, state) => { const f = waitDone; waitDone = null; if (f) f({ state, file: p }); });
  });

  const indexFile = path.join(__dirname, 'app', 'index.html');
  await win.loadFile(indexFile);
  // استنى سجل الأدوات
  for (let i = 0; i < 120; i++) {
    const ok = await win.webContents.executeJavaScript('!!(window.STC&&window.STEXPORT&&STC.get("card"))').catch(() => false);
    if (ok) break;
    await new Promise(r => setTimeout(r, 500));
  }
  const boot = await win.webContents.executeJavaScript(`({stc:!!window.STC, exp:!!window.STEXPORT, ver:(window.APPVER||null),
    overlay:window.STEXPORT?Array.from(STEXPORT.OVERLAY):[], chrome:navigator.userAgent})`).catch(e => ({ err: String(e) }));

  for (const id of TOOLS) {
    const rec = { id: id };
    try {
      // 1) الفريم قبل الترميز، بمقاس التصدير نفسه (نفس دالة التصدير)
      const pre = await win.webContents.executeJavaScript(`(async()=>{
        const tool=STC.get(${JSON.stringify(id)}); if(!tool) return {err:'no tool'};
        const p=Object.assign({},tool.defaults?tool.defaults():{}, {dur:${DUR}, frame:${JSON.stringify(FRAME)}});
        const S=STEXPORT.sizeFor(tool,p,${JSON.stringify(FRAME)});
        const W=S.w-S.w%2,H=S.h-S.h%2;
        const q=STEXPORT.patched(p,tool,W,H,'alpha');
        const cache={};
        if(tool.primeOne){try{await tool.primeOne(q,0)}catch(e){}}
        const cv=STEXPORT.renderFrame(tool,q,${DUR},0,W,H,'alpha',cache);
        const pv=STEXPORT.renderFrame(tool,q,${DUR},0,540,960,'alpha',{});
        return {W:W,H:H,png:cv.toDataURL('image/png'),preview:pv.toDataURL('image/png')};
      })()`).catch(e => ({ err: String(e) }));
      if (pre && pre.err) { rec.pre_error = pre.err; }
      if (pre && pre.png) {
        rec.W = pre.W; rec.H = pre.H;
        fs.writeFileSync(path.join(OUT, id + '-pre.png'), Buffer.from(pre.png.split(',')[1], 'base64'));
        fs.writeFileSync(path.join(OUT, id + '-preview540.png'), Buffer.from(pre.preview.split(',')[1], 'base64'));
      }

      // 2) تصدير الألفا من مسار المستخدم
      const dl = new Promise(res => { waitDone = res; });
      const exp = await win.webContents.executeJavaScript(`(async()=>{
        const tool=STC.get(${JSON.stringify(id)});
        const p=Object.assign({},tool.defaults?tool.defaults():{}, {dur:${DUR}, frame:${JSON.stringify(FRAME)}});
        const t0=performance.now();
        const r=await STEXPORT.exportOverlay(tool,p,${JSON.stringify(FRAME)},'qtrle',()=>{});
        return {ms:Math.round(performance.now()-t0), r:r};
      })()`).catch(e => ({ err: String(e) }));
      rec.export = exp;
      const got = await Promise.race([dl, new Promise(r => setTimeout(() => r({ state: 'timeout' }), 240000))]);
      rec.download = got.state;
      if (got.file && fs.existsSync(got.file)) {
        rec.file = path.basename(got.file);
        rec.bytes = fs.statSync(got.file).size;
        rec.probe = ffprobe(got.file);
        if (/\.mov$/i.test(got.file)) {
          const f0 = path.join(OUT, id + '-frame0.png');
          sh('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', got.file, '-vf', 'select=eq(n\\,0)', '-vframes', '1', f0]);
          const f540 = path.join(OUT, id + '-frame0-540.png');
          sh('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', f0, '-vf', 'scale=540:960:flags=area', f540]);
          if (fs.existsSync(f0)) {
            rec.psnr_encode = psnr(path.join(OUT, id + '-pre.png'), f0);
            if (fs.existsSync(f540)) rec.psnr_preview = psnr(path.join(OUT, id + '-preview540.png'), f540);
          }
        }
      }
    } catch (e) { rec.error = String(e && e.message || e); }
    results.push(rec);
    console.log('MEASURE ' + JSON.stringify(rec));
  }

  fs.writeFileSync(path.join(OUT, 'measures.json'), JSON.stringify({ boot: boot, frame: FRAME, dur: DUR, tools: results }, null, 2));
  console.log('BOOT ' + JSON.stringify(boot));
  app.exit(0);
}).catch(e => { console.log('MEASURE_ERR ' + (e && e.message)); app.exit(1); });
