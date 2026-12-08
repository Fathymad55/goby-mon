/* Probe what the packaged Electron actually exposes for video encoding.
   Prints one JSON line: PROBE {...}. Used by the CI probe step, not by the app. */
const { app, BrowserWindow } = require('electron');
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 400, height: 300 });
  await w.loadURL('data:text/html,<html><body>probe</body></html>');
  const res = await w.webContents.executeJavaScript(`(async()=>{
    const out={ve:typeof VideoEncoder,vf:typeof VideoFrame,ae:typeof AudioEncoder,muxer:typeof Mp4Muxer,codecs:{}};
    const tries=[['avc1.42001f',1080,1920],['avc1.4d0028',1080,1920],['avc1.4d0028',1920,1080],['avc1.640028',1080,1920],['vp8',1080,1920],['vp09.00.10.08',1080,1920],['av01.0.04M.08',1080,1920]];
    for(const t of tries){
      const c=t[0],W=t[1],H=t[2];
      try{ const r=await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,bitrate:6000000,framerate:30}); out.codecs[c+'@'+W+'x'+H]=!!(r&&r.supported); }
      catch(e){ out.codecs[c+'@'+W+'x'+H]='err'; }
    }
    return out; })()`);
  res.electron = process.versions.electron;
  res.chrome = process.versions.chrome;
  console.log('PROBE ' + JSON.stringify(res));
  app.exit(0);
}).catch(e => { console.log('PROBE_ERR ' + (e && e.message)); app.exit(1); });
