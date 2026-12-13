/* تشخيص تحميل التطبيق جوه الإلكترون: بيطبع حالة السجل والاسكربتات والأخطاء.
   npx electron alpha-probe.js */
const { app, BrowserWindow } = require('electron');
const path = require('path');

app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 1000, height: 1400,
    webPreferences: { preload: path.join(__dirname, 'alpha-measure-preload.js'), contextIsolation: true, nodeIntegration: false } });
  const errs = [];
  win.webContents.on('console-message', (e, level, msg, line, src) => {
    if (level >= 2) errs.push(level + ':' + String(msg).slice(0, 220) + ' @' + String(src || '').slice(-28) + ':' + line);
  });
  win.webContents.on('did-fail-load', (e, c, d, u) => errs.push('FAILLOAD ' + c + ' ' + d + ' ' + u));
  await win.loadFile(path.join(__dirname, 'app', 'index.html'));
  await new Promise(r => setTimeout(r, 8000));
  const info = await win.webContents.executeJavaScript(`(()=>{
    const S=[...document.scripts];
    const local=S.filter(s=>s.src&&s.src.startsWith('file:')).map(s=>s.src.split('/').pop());
    const failed=S.filter(s=>s.src&&!s.src.startsWith('file:')).map(s=>s.src.slice(0,80));
    let stc=null; try{stc={type:typeof STC, n:(STC&&STC.list)?STC.list().length:null, ids:(STC&&STC.list)?STC.list().map(t=>t.id).slice(0,20):null}}catch(e){stc='err '+e.message}
    return {readyState:document.readyState, title:document.title,
      globals:{STC:typeof STC,STEXPORT:typeof STEXPORT,CARDPRESETS:typeof CARDPRESETS,STU:typeof STU,CARDTOOL:typeof CARDTOOL},
      stc:stc, scriptsTotal:S.length, scriptsLocal:local.length, remoteScripts:failed,
      bodyChildren:document.body?document.body.children.length:0};
  })()`).catch(e => ({ err: String(e) }));
  console.log('PROBE ' + JSON.stringify({ info: info, errors: errs.slice(0, 12) }, null, 1));
  app.exit(0);
}).catch(e => { console.log('PROBE_ERR ' + (e && e.message)); app.exit(1); });
