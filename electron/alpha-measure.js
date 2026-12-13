/* قياس تصدير الألفا على ويندوز الحقيقي (Electron، مش كروم على لينكس).
   بيشغّل التطبيق المبني في electron/app، بيصدّر كل أداة تراكب من نفس مسار المستخدم
   (STEXPORT.exportOverlay) ويسيب الملف على القرص، وبعدها بيقيس بـffprobe:
   البايتات، قناة الألفا (pix_fmt/codec)، وPSNR بين الفريم قبل الترميز والفريم المفكوك.
   ملاحظة مقاسة: ترميز ffmpeg.wasm بيعمل بلوك على الـmain thread في بعض أدوات الـ3D،
   فالمراقبة هنا في العملية الرئيسية (مش في الصفحة) — لو الأداة عدّت المهلة بتتسجل
   كـtimeout ونعيد تحميل الصفحة ونكمل، عشان القياس ما يعلّقش.
   الاستخدام: npx electron alpha-measure.js */
const { app, BrowserWindow, session, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const cp = require('child_process');

const OUT = process.env.GOBY_OUT || path.join(__dirname, 'alpha-measure');
fs.mkdirSync(OUT, { recursive: true });
const TOOLS = (process.env.GOBY_TOOLS || 'carousel3d,card,motion,datachips,datacmp,toon2d,objects3d,char3d').split(',');
const FRAME = process.env.GOBY_FRAME || 'reels';
const DUR = process.env.GOBY_DUR || '0.4';
const TOOL_TIMEOUT = +(process.env.GOBY_TOOL_TIMEOUT_MS || 100000);
const MODE = process.env.GOBY_MODE || 'qtrle';   /* qtrle = alpha-fast, alpha = ProRes 4444 */

const log = o => console.log('MEASURE ' + JSON.stringify(o));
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
      duration: +(j.format && j.format.duration) || null,
      bytes_on_disk: +(j.format && j.format.size) || null
    };
  } catch (e) { return { ffprobe_error: txt.slice(0, 300) }; }
}
function psnr(a, b) {
  /* ffmpeg بيكتب أرقام PSNR على stderr، حتى لما بينجح — لازم نقرا الاتنين */
  const r = cp.spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', a, '-i', b, '-lavfi',
    '[0:v]format=rgba,format=gbrp[a];[1:v]format=rgba,format=gbrp[b];[a][b]psnr', '-f', 'null', '-'],
    { encoding: 'utf8' });
  const txt = String((r.stdout || '') + (r.stderr || ''));
  const m = txt.match(/average:([0-9.]+|inf)/i);
  if (m) return m[1];
  const e = txt.split('\n').filter(l => /error|invalid|no such|unable/i.test(l)).slice(-1)[0];
  return 'err:' + (e || txt.slice(-160));
}

app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('disable-dev-shm-usage');

app.whenReady().then(async () => {
  const results = [];
  ipcMain.handle('am-save', async (ev, name, buf) => {
    const f = path.join(OUT, path.basename(String(name)));
    fs.writeFileSync(f, Buffer.from(buf));
    const w = waitDone; waitDone = null; if (w) w({ state: 'ipc', file: f });
    return f;
  });
  const win = new BrowserWindow({ show: true, width: 1280, height: 1500,
    webPreferences: { preload: path.join(__dirname, 'alpha-measure-preload.js'), nodeIntegration: false, contextIsolation: true } });
  win.webContents.on('console-message', (e, level, msg, line, src) => {
    if (level >= 2) console.log('CONSOLE ' + level + ' ' + String(msg).slice(0, 300) + ' @' + String(src || '').slice(-40) + ':' + line);
  });
  win.webContents.on('did-fail-load', (e, code, desc, url) => console.log('FAILLOAD ' + code + ' ' + desc + ' ' + url));
  win.webContents.on('render-process-gone', (e, d) => console.log('GONE ' + JSON.stringify(d)));
  let waitDone = null;
  session.defaultSession.on('will-download', (e, item) => {
    const p = path.join(OUT, item.getFilename());
    try { item.setSavePath(p); } catch (x) {}
    item.once('done', (ev, state) => { const f = waitDone; waitDone = null; if (f) f({ state, file: p }); });
  });

  const ready = async () => {
    for (let i = 0; i < 120; i++) {
      const probe = await win.webContents.executeJavaScript(`({rs:document.readyState,
        stc:typeof window.STC, exp:typeof window.STEXPORT, card:(window.STC&&window.STC.get)?!!STC.get('card'):null,
        n:(window.STC&&STC.list)?STC.list().length:null,
        tools:(window.STC&&STC.tools)?Object.keys(STC.tools).length:null,
        order:(window.STC&&STC.order)?STC.order.length:null})`).catch(e => ({ err: String(e).slice(0, 160) }));
      if (i < 4 || i % 10 === 0) console.log('READY' + i + ' ' + JSON.stringify(probe));
      if (probe && probe.card) return true;
      await new Promise(r => setTimeout(r, 500));
    }
    return false;
  };
  const boot = async () => win.webContents.executeJavaScript(`({stc:!!window.STC, exp:!!window.STEXPORT,
    overlay:window.STEXPORT?Array.from(STEXPORT.OVERLAY):[], ua:navigator.userAgent, chrome:process?undefined:undefined})`).catch(e => ({ err: String(e) }));

  await win.loadFile(path.join(__dirname, 'app', 'index.html'));
  const ok = await ready();
  await win.webContents.executeJavaScript(`(window.__testHook=async(b,ext)=>{const buf=await b.arrayBuffer();await window.__amSave((window.__amName||'blob')+'.'+ext,buf);return (window.__amName||'blob')+'.'+ext;}, true)`).catch(e => console.log('HOOK_ERR ' + e.message));
  const bootInfo = await boot();
  bootInfo.ready = ok; bootInfo.electron = process.versions.electron; bootInfo.chrome = process.versions.chrome;
  console.log('BOOT ' + JSON.stringify(bootInfo));

  for (const id of TOOLS) {
    const rec = { id: id };
    console.log('STEP start ' + id);
    try {
      // 0) الأدوات بتتسجل لما الاستوديو يفتحها — بنفتحها بنفس مسار الواجهة
      const opened = await win.webContents.executeJavaScript(`(async()=>{
        const id=${JSON.stringify(id)};
        if(!(window.STC&&STC.get&&STC.get(id))){
          try{ if(window.STU&&STU.openTool) STU.openTool(id); }catch(e){}
          for(let i=0;i<40;i++){ if(STC.get&&STC.get(id)) break; await new Promise(r=>setTimeout(r,250)); }
        }
        /* لازم نفتح الاستوديو نفسه الأول (STU.open بيبني الهيكل)، بعدها نفتح الأداة جواه */
        try{ if(window.STU&&STU.open&&!STU.open_) STU.open(); }catch(e){}
        for(let i=0;i<120;i++){
          if(window.STU&&STU.cv&&STU.tool&&STU.tool.id===id) break;
          try{ if(window.STU&&STU.openTool&&!(STU.tool&&STU.tool.id===id)) STU.openTool(id); }catch(e){}
          await new Promise(r=>setTimeout(r,250));
        }
        return {has:!!(STC.get&&STC.get(id)), opened:!!(window.STU&&STU.cv&&STU.tool&&STU.tool.id===id),
                tools:Object.keys(STC.tools||{}).length};
      })()`).catch(e => ({ err: String(e).slice(0, 160) }));
      rec.open = opened;
      console.log('OPEN ' + id + ' ' + JSON.stringify(opened));

      // 0.5) استنى تسخين المعاينة (STU.paintNow بيسخّن الأداة مرة واحدة) قبل ما نقيس فريم المعاينة
      const warmed = await win.webContents.executeJavaScript(`(async()=>{
        const id=${JSON.stringify(id)};
        for(let i=0;i<120;i++){
          if(window.STU&&STU.__warmDone===id) return {warm:true,i:i};
          try{ if(window.STU&&STU.paintNow) STU.paintNow(); else if(window.STU&&STU.paint) STU.paint(); }catch(e){}
          await new Promise(r=>setTimeout(r,250));
        }
        return {warm:false,done:(window.STU?STU.__warmDone:null)};
      })()`).catch(e => ({ err: String(e).slice(0, 160) }));
      rec.warm = warmed;
      console.log('WARM ' + id + ' ' + JSON.stringify(warmed));

      // 0.7) معاينة الاستوديو الحقيقية (canvas اللي المستخدم شايفه) مقابل نفس دالة التصدير بنفس المقاس
      try {
        const pvReal = await win.webContents.executeJavaScript(`(async()=>{
          const id=${JSON.stringify(id)};
          for(let i=0;i<120;i++){ if(window.STU&&STU.cv&&STU.tool&&STU.tool.id===id&&STU.__warmDone===id) break;
            try{ if(window.STU&&STU.paintNow) STU.paintNow(); }catch(e){} await new Promise(r=>setTimeout(r,250)); }
          if(!(window.STU&&STU.cv&&STU.tool&&STU.tool.id===id)) return {err:'studio not open', tool:(window.STU&&STU.tool&&STU.tool.id)||null};
          const cv=STU.cv, W=cv.width, H=cv.height;
          const q=STEXPORT.patched(Object.assign({},STU.params,{dur:${DUR}}),STU.tool,W,H,'alpha');
          const exp=STEXPORT.renderFrame(STU.tool,q,${DUR},STU.t||0,W,H,'alpha',{});
          return {W:W,H:H,studio:cv.toDataURL('image/png'),exportrender:exp.toDataURL('image/png'),warmDone:STU.__warmDone||null};
        })()`).catch(e => ({ err: String(e).slice(0, 160) }));
        rec.studio_vs_render = { W: pvReal && pvReal.W, H: pvReal && pvReal.H, err: pvReal && pvReal.err, warmDone: pvReal && pvReal.warmDone };
        if (pvReal && pvReal.studio) {
          const f1 = path.join(OUT, id + '-studio.png'), f2 = path.join(OUT, id + '-studiosize-exportrender.png');
          fs.writeFileSync(f1, Buffer.from(pvReal.studio.split(',')[1], 'base64'));
          fs.writeFileSync(f2, Buffer.from(pvReal.exportrender.split(',')[1], 'base64'));
          rec.psnr_studio_vs_export = psnr(f1, f2);
        }
        console.log('STUDIO ' + id + ' ' + JSON.stringify(rec.studio_vs_render));
      } catch (e) { rec.studio_error = String(e && e.message || e); }

      // 1) الفريم قبل الترميز + فريم المعاينة (نفس دوال المسار)
      const pre = await Promise.race([
        win.webContents.executeJavaScript(`(async()=>{
          const tool=STC.get(${JSON.stringify(id)}); if(!tool) return {err:'no tool'};
          const p=Object.assign({},tool.defaults?tool.defaults():{}, {dur:${DUR}, frame:${JSON.stringify(FRAME)}});
          const S=STEXPORT.sizeFor(tool,p,${JSON.stringify(FRAME)});
          const W=S.w-S.w%2,H=S.h-S.h%2;
          const q=STEXPORT.patched(p,tool,W,H,'alpha');
          const cache={};
          if(tool.primeOne){try{await tool.primeOne(q,0)}catch(e){}}
          const cv=STEXPORT.renderFrame(tool,q,${DUR},0,W,H,'alpha',cache);
          /* نفس اللي المعاينة بقت بتعمله بعد الإصلاح: تسخين + استنى الجاهزية + رسم */
          const qs=STEXPORT.patched(p,tool,540,960,'alpha');
          if(tool.primeOne){try{await tool.primeOne(Object.assign({},p,{w:540,h:960}),0)}catch(e){}}
          let n=0,ready=true;
          do{ ready=(tool.isReady?tool.isReady():true); if(!ready) await new Promise(r=>setTimeout(r,250)); }while(!ready&&n++<240);
          const pv=STEXPORT.renderFrame(tool,qs,${DUR},0,540,960,'alpha',{});
          const pv2=STEXPORT.renderFrame(tool,qs,${DUR},0,540,960,'alpha',{});
          const pv3=STEXPORT.renderFrame(tool,qs,${DUR},0,540,960,'alpha',{});
          return {W:W,H:H,ready:ready,waited:n,png:cv.toDataURL('image/png'),
                  preview:pv.toDataURL('image/png'),preview2:pv2.toDataURL('image/png'),preview3:pv3.toDataURL('image/png')};
        })()`).catch(e => ({ err: String(e) })),
        new Promise(r => setTimeout(() => r({ err: 'pre-timeout' }), TOOL_TIMEOUT))
      ]);
      if (pre && pre.err) rec.pre_error = pre.err;
      if (pre && pre.png) {
        rec.W = pre.W; rec.H = pre.H; rec.preview_ready = pre.ready; rec.preview_waited = pre.waited;
        fs.writeFileSync(path.join(OUT, id + '-pre.png'), Buffer.from(pre.png.split(',')[1], 'base64'));
        fs.writeFileSync(path.join(OUT, id + '-preview540.png'), Buffer.from(pre.preview.split(',')[1], 'base64'));
        if (pre.preview2) fs.writeFileSync(path.join(OUT, id + '-preview540-2.png'), Buffer.from(pre.preview2.split(',')[1], 'base64'));
        if (pre.preview3) fs.writeFileSync(path.join(OUT, id + '-preview540-3.png'), Buffer.from(pre.preview3.split(',')[1], 'base64'));
      }

      // 2) التصدير نفسه — مراقبة في العملية الرئيسية
      const dl = new Promise(res => { waitDone = res; });
      const expP = win.webContents.executeJavaScript(`(async()=>{
        const tool=STC.get(${JSON.stringify(id)});
        const p=Object.assign({},tool.defaults?tool.defaults():{}, {dur:${DUR}, frame:${JSON.stringify(FRAME)}});
        const t0=performance.now();
        const r=await STEXPORT.exportOverlay(tool,p,${JSON.stringify(FRAME)},${JSON.stringify(MODE)},()=>{});
        return {ms:Math.round(performance.now()-t0), r:r};
      })()`).catch(e => ({ err: String(e) }));
      const exp = await Promise.race([expP, new Promise(r => setTimeout(() => r({ timeout: true }), TOOL_TIMEOUT))]);
      rec.export = exp;
      if (exp && exp.timeout) {
        rec.timeout = true;
        console.log('STEP timeout ' + id + ' — renderer blocked, reloading');
      } else {
        const got = await Promise.race([dl, new Promise(r => setTimeout(() => r({ state: 'no-download' }), 60000))]);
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
      }
      // 3) نفس المقاس: تصدير حقيقي 540×960 ومقارنته بالمعاينة 540×960 (مفيش تصغير في النص)
      if (pre && pre.preview) {
        let s0 = null;
        try {
          await win.webContents.executeJavaScript(`(window.__amName='small', STEXPORT.FRAMES.small={w:540,h:960}, true)`);
          const dl2 = new Promise(res => { waitDone = res; });
          const exp2 = await Promise.race([
            win.webContents.executeJavaScript(`(async()=>{
              const tool=STC.get(${JSON.stringify(id)});
              const p=Object.assign({},tool.defaults?tool.defaults():{}, {dur:${DUR}, frame:'small'});
              const r=await STEXPORT.exportOverlay(tool,p,'small','qtrle',()=>{});
              return {ext:r.ext,codec:r.codec,bytes:r.bytes};
            })()`).catch(e => ({ err: String(e).slice(0, 160) })),
            new Promise(r => setTimeout(() => r({ timeout: true }), TOOL_TIMEOUT))
          ]);
          const got2 = await Promise.race([dl2, new Promise(r => setTimeout(() => r({ state: 'no-download' }), 60000))]);
          rec.small = { export: exp2, download: got2.state };
          if (got2.file && fs.existsSync(got2.file)) {
            rec.small.bytes = fs.statSync(got2.file).size;
            rec.small.probe = ffprobe(got2.file);
            s0 = path.join(OUT, id + '-small-frame0.png');
            sh('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', got2.file, '-vf', 'select=eq(n\\,0)', '-vframes', '1', s0]);
            if (fs.existsSync(s0)) rec.psnr_preview_samesize = psnr(path.join(OUT, id + '-preview540.png'), s0);
          }
          // نفس المقاس تاني، بس بعد التصدير — عشان نفصل فرق الرندر عن ترتيب الحالة
          try {
            const after = await win.webContents.executeJavaScript(`(async()=>{
              const tool=STC.get(${JSON.stringify(id)});
              const p=Object.assign({},tool.defaults?tool.defaults():{}, {dur:${DUR}, frame:'small'});
              const q=STEXPORT.patched(p,tool,540,960,'alpha');
              if(tool.primeOne){try{await tool.primeOne(q,0)}catch(e){}}
              const cv=STEXPORT.renderFrame(tool,q,${DUR},0,540,960,'alpha',{});
              return cv.toDataURL('image/png');
            })()`).catch(e => null);
            if (after) {
              const pa = path.join(OUT, id + '-preview540-after.png');
              fs.writeFileSync(pa, Buffer.from(after.split(',')[1], 'base64'));
              if (fs.existsSync(s0)) rec.psnr_preview_samesize_after = psnr(pa, s0);
            }
          } catch (e) { rec.after_error = String(e && e.message || e); }
          await win.webContents.executeJavaScript(`(window.__amName='', true)`).catch(() => {});
        } catch (e) { rec.small_error = String(e && e.message || e); }
      }
    } catch (e) { rec.error = String(e && e.message || e); }
    results.push(rec);
    log(rec);
    // لو الصفحة اتخنقت، نرجّعها لحالتها قبل الأداة اللي بعدها
    try {
      const alive = await Promise.race([win.webContents.executeJavaScript('1+1').catch(() => 0), new Promise(r => setTimeout(() => r(0), 8000))]);
      if (alive !== 2) { win.webContents.reload(); await ready(); console.log('STEP reloaded after ' + id); }
    } catch (e) { try { win.webContents.reload(); await ready(); } catch (x) {} }
  }

  fs.writeFileSync(path.join(OUT, 'measures.json'), JSON.stringify({ boot: bootInfo, frame: FRAME, dur: DUR, tools: results }, null, 2));
  console.log('DONE ' + results.length);
  app.exit(0);
}).catch(e => { console.log('MEASURE_ERR ' + (e && e.message)); app.exit(1); });
