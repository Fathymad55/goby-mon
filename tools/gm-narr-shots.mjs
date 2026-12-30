#!/usr/bin/env node
/* tools/gm-narr-shots.mjs — لقطات محور التسجيل: اللوحة، الشريط العائم أثناء التسجيل، والتايم لاين بعد التسجيل */
import fs from 'fs'; import path from 'path'; import http from 'http';
import { sendFile } from './serve-range.mjs';
import { spawn } from 'child_process';
const ROOT=path.join(path.dirname(new URL(import.meta.url).pathname),'..','app');
const OUT=process.argv[2]||'/tmp/gm-narr'; fs.mkdirSync(OUT,{recursive:true});
const PORT=8961, CDP=9261;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(res=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,r,path.join(ROOT,p),MIME)});s.listen(PORT,'127.0.0.1',()=>res(s))});
const chrome=spawn('/usr/bin/google-chrome',['--headless=new','--remote-debugging-port='+CDP,'--user-data-dir=/tmp/shots-chrome'+CDP,'--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--window-size=1600,1000','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+path.join(OUT,'fake-mic.wav'),'about:blank'],{stdio:['ignore','ignore','ignore']});
let ws,send,ev,shot;
for(let i=0;i<80&&!send;i++){await new Promise(r=>setTimeout(r,250));try{const l=await(await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();const p=l.find(t=>t.type==='page');if(!p)continue;ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=()=>b(new Error('ws'))});let id=0;const pend=new Map();const errs=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}if(m.method==='Runtime.exceptionThrown')errs.push(String(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text).slice(0,200))};send=(m,p={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}))});ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true,userGesture:true});if(r.result?.exceptionDetails)return 'EXC '+(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text);return r.result?.result?.value};shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))};global.__errs=errs;await send('Runtime.enable');await send('Page.enable');}catch(e){send=null}}
await send('Page.navigate',{url:`http://127.0.0.1:${PORT}/index.html?s=${Date.now()}`});
for(let i=0;i<90;i++){await new Promise(r=>setTimeout(r,500));if(await ev('!!(window.S&&window.S.clips)')===true)break}
await new Promise(r=>setTimeout(r,2500));
console.log('setup',await ev(`(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));
 S.clips=[];S.dur=20;S.t=0;S.zoom=90;S.fitTL=false;
 const mk=async(c)=>{const cv=document.createElement('canvas');cv.width=640;cv.height=360;const g=cv.getContext('2d');
  const gr=g.createLinearGradient(0,0,640,360);gr.addColorStop(0,c[0]);gr.addColorStop(1,c[1]);g.fillStyle=gr;g.fillRect(0,0,640,360);
  g.fillStyle='#fff';g.font='bold 46px Cairo,sans-serif';g.textAlign='center';g.fillText(c[2],320,200);
  const im=new Image();im.src=cv.toDataURL();await new Promise(r=>{im.onload=r});return im};
 const im1=await mk(['#1b4d3e','#0b2b22','المشهد الأول']);
 const im2=await mk(['#4d2b1b','#22110b','المشهد الثاني']);
 const a=addClip({type:'media',track:'media',start:0,dur:6,name:'المشهد الأول',el:im1,p:{fit:'cover',vol:1}},false);
 const b=addClip({type:'media',track:'media',start:6,dur:6,name:'المشهد الثاني',el:im2,p:{fit:'cover',vol:1}},false);
 S.sel=b.id;S.t=6;
 try{buildTL();insp();req()}catch(e){return 'EXC '+e.message}
 await s(900); return JSON.stringify({clips:S.clips.length})})()`));
await new Promise(r=>setTimeout(r,1200));
await shot(path.join(OUT,'shot-1-panel.png'));
console.log('rec',await ev(`(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));
 NARR17.ST.where='scene';NARR17.ST.play=true;NARR17.ST.cd=0;NARR17.ST.norm=false;
 NARR17.open();await s(600);
 document.querySelector('#nrOv #nrGo').click();
 await s(2600);
 return JSON.stringify({t:+S.t.toFixed(2),playing:S.playing,timer:document.querySelector('#nrOv #nrFTimer').textContent,
   box:getComputedStyle(document.querySelector('#nrOv #nrBox')).display,float:getComputedStyle(document.querySelector('#nrOv #nrFloat')).display})})()`));
await shot(path.join(OUT,'shot-2-recording.png'));
console.log('stop',await ev(`(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));
 document.querySelector('#nrOv #nrFStop').click();
 for(let i=0;i<60 && !S.clips.some(x=>x.type==='audio');i++) await s(150);
 await s(900); NARR17.close(); await s(400);
 const c=S.clips.find(x=>x.type==='audio');
 return JSON.stringify({clip:c?{start:c.start,dur:+c.dur.toFixed(2),peaks:c._wv?c._wv.length:0}:null})})()`));
await shot(path.join(OUT,'shot-3-timeline.png'));
console.log('errors',JSON.stringify(global.__errs||[]));
ws.close();chrome.kill('SIGKILL');srv.close();process.exit(0);
