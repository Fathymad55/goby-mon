// Post-merge regression for the library+animation axis.
// Run: (server on :8899 serving the app dir) + headless chrome on :9222, then
//   node /workspace/goby-native/tests/gms-merge-check.mjs
/* محتاج كروم شغال بـ--remote-debugging-port=9222 وسيرفر على 8899. مش متاحين في
   كل بيئة، فبنقول SKIP بسبب واضح وكود خروج 0 بدل ما نفشل ونلبّس الفشل للكود. */
async function reachable(u){try{const r=await fetch(u,{signal:AbortSignal.timeout(1500)});return r.ok||r.status<500}catch(e){return false}}
const hasChrome=await reachable('http://127.0.0.1:9222/json/list');
const hasServer=await reachable('http://127.0.0.1:8899/index.html');
if(!hasChrome||!hasServer){
  console.log('SKIP gms-merge-check — محتاج كروم على 127.0.0.1:9222 وسيرفر على 127.0.0.1:8899. المتاح: كروم='+(hasChrome?'أيوه':'لأ')+' سيرفر='+(hasServer?'أيوه':'لأ'));
  process.exit(0);
}
const list=await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page=list.find(t=>t.type==='page');const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=()=>rej(new Error('ws'));});
let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
const send=(m,p={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}));});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return r.result?.result?.value ?? ('EXC '+(r.result?.exceptionDetails?.exception?.description||''));};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const click=async(p)=>{for(const t of ['mouseMoved','mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type:t,x:p.x,y:p.y,button:'left',clickCount:1});};
const R=[];
await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
await send('Page.navigate',{url:'http://127.0.0.1:8899/index.html?mc='+Date.now()});
await sleep(8500);
// C1 DRAW surface
R.push(['DRAW api', await ev("JSON.stringify({render:typeof DRAW.render,register:typeof DRAW.register,add:typeof DRAW.add,list:typeof DRAW.list,cats:typeof DRAW.cats})")]);
// C2 open shapes tab by click
const tb=await ev(`(function(){var b=document.querySelector('#tabs button[data-t="gshape"]');if(!b)return '';b.scrollIntoView({block:'nearest'});var r=b.getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)})})()`);
if(tb) await click(JSON.parse(tb));
await sleep(3000);
R.push(['tab+cards', await ev("JSON.stringify({tab:tab,cards:document.querySelectorAll('#gmShapeWrap .it').length,shapes:(window.GMSHAPES||[]).length,presets:(window.GMPRESETS||[]).length})")]);
// C3 search
const sb=await ev(`(function(){var s=document.getElementById('gmShapeSearch');if(!s)return '';var r=s.getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)})})()`);
if(sb){await click(JSON.parse(sb));await sleep(350);
  const act=await ev("document.activeElement&&document.activeElement.id");
  if(act!=='gmShapeSearch') await ev("document.getElementById('gmShapeSearch').focus();1");

  for(const ch of 'شارة'){await send('Input.dispatchKeyEvent',{type:'keyDown',text:ch,key:ch});await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});}
  await sleep(1000);
  R.push(['search', await ev("JSON.stringify({q:window.__gmShapeQ,cards:document.querySelectorAll('#gmShapeWrap .it').length,val:(document.getElementById('gmShapeSearch')||{}).value})")]);
  await ev("window.__gmShapeQ='';window.__gmGridSig=null;var w=document.getElementById('gmShapeWrap');if(w)w.remove();grid();1");
  await sleep(800);
}
// C4 add a shape by click on a card
const cb=await ev(`(function(){var d=document.querySelectorAll('#gmShapeWrap .it')[0];if(!d)return '';var r=d.getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)})})()`);
if(cb) await click(JSON.parse(cb));
await sleep(1500);
R.push(['add shape', await ev("JSON.stringify({n:S.clips.filter(function(c){return c.kind==='gshape'}).length,id:(S.clips.filter(function(c){return c.kind==='gshape'})[0]||{}).shapeId})")]);
// C5 preset kf
R.push(['preset kf', await ev(`(function(){var c=S.clips.filter(function(x){return x.kind==='gshape'})[0];if(!c)return 'noclip';window.gmApplyPreset(c,'m5_2');return JSON.stringify({keys:Object.keys(c.kf),x:c.kf.x})})()`)]);
// C6 render pixels of the shape
R.push(['render px', await ev(`(function(){var c=S.clips.filter(function(x){return x.kind==='gshape'})[0];if(!c)return 'noclip';
 var b=document.createElement('canvas');b.width=400;b.height=400;var x=b.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,400,400);
 DRAW.render(x,c,1,400,400,{x:.5,y:.5,w:.7,op:1});var d=x.getImageData(0,0,400,400).data,n=0;
 for(var i=0;i<d.length;i+=4){if(d[i]+d[i+1]+d[i+2]>150)n++}return JSON.stringify({nonBlack:n})})()`)]);
// C7 tlHide restore
await ev("document.getElementById('gmTallBtn').click()"); await sleep(2000);
await ev("document.getElementById('gmTallBtn').click()"); await sleep(2400);
R.push(['tlHide restore', await ev(`(function(){var e=document.getElementById('bAst');return JSON.stringify({cls:e.className,w:Math.round(e.getBoundingClientRect().width),txt:(e.innerText||'').trim()})})()`)]);
for(const [k,v] of R) console.log(k+': '+v);
ws.close();
