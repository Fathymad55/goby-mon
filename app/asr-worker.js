/* asr-worker.js — التفريغ الصوتي في خيط منفصل.
   ليه: موديل المصري 303 ميجا كان بيقتل تاب التطبيق على المقاطع الطويلة (جولة 30 ديسمبر).
   الخيط ده بيشيل الموديل والتنسورات، والصفحة بتفضل خفيفة. لو الخيط مات، الصفحة تعيد بناءه
   من غير ما المشروع يتأثر. */
let T=null, proc=null, net=null, vocab=null;

function ctcDecode(logits,V,F,d,vb){
  const id2t={}; for(const k in vb) id2t[vb[k]]=k;
  const pad=vb['<pad>'], unk=vb['<unk>'], delim=vb['|'];
  const words=[]; let cur='', curStart=0, prev=-1;
  for(let t=0;t<F;t++){
    let best=0,bv=-1e9;
    for(let v=0;v<V;v++){const x=d[t*V+v]; if(x>bv){bv=x;best=v}}
    if(best!==prev){
      if(best===delim){ if(cur){words.push({t0:curStart,t1:t,text:cur}); cur=''} }
      else if(best!==pad&&best!==unk&&id2t[best]!==undefined){ if(!cur)curStart=t; cur+=id2t[best] }
    }
    prev=best;
  }
  if(cur)words.push({t0:curStart,t1:F,text:cur});
  return words;
}
function group(words,frameSec,maxChars,maxSec){
  const segs=[]; let cur=null;
  for(const w of words){
    const s=w.t0*frameSec, e=Math.max(s+0.25,w.t1*frameSec);
    if(!cur)cur={start:s,end:e,text:w.text};
    else if((cur.text.length+w.text.length+1)>maxChars||(e-cur.start)>maxSec){segs.push(cur);cur={start:s,end:e,text:w.text}}
    else {cur.text+=' '+w.text; cur.end=e}
  }
  if(cur)segs.push(cur);
  return segs.map(s=>({start:+s.start.toFixed(2),end:+s.end.toFixed(2),text:s.text}));
}

self.onmessage=async function(ev){
  const m=ev.data||{};
  try{
    if(m.type==='init'){
      const base=new URL('vendor/asr/',m.pageBase).href;
      T=await import(new URL('vendor/asr/transformers.min.js',m.pageBase).href);
      T.env.allowRemoteModels=false; T.env.allowLocalModels=true;
      T.env.localModelPath=base; T.env.backends.onnx.wasm.wasmPaths=base;
      T.env.backends.onnx.wasm.numThreads=1;
      self.postMessage({type:'stage',msg:'المكتبة اتحمّلت'});
      proc=await T.AutoProcessor.from_pretrained(m.dir);
      self.postMessage({type:'stage',msg:'المعالج جاهز'});
      net=await T.AutoModelForCTC.from_pretrained(m.dir,{dtype:'q8'});
      self.postMessage({type:'stage',msg:'الموديل جاهز'});
      vocab=await (await fetch(new URL('vendor/asr/'+m.dir+'/vocab.json',m.pageBase).href)).json();
      self.postMessage({type:'ready'});
      return;
    }
    if(m.type==='run'){
      if(!net){ self.postMessage({type:'error',err:'الموديل مش محمّل'}); return }
      const audio=m.audio;
      const CH=(m.chunk||12)*16000, OV=16000/4, FR=320;
      const chunks=Math.max(1,Math.ceil(audio.length/CH));
      const all=[]; let frames=0;
      for(let c=0;c<chunks;c++){
        const keepFrom=Math.floor(c*CH/FR);
        const a0=Math.max(0,c*CH-(c?OV:0)), b0=Math.min(audio.length,(c+1)*CH);
        self.postMessage({type:'progress',frac:c/chunks,c:c,total:chunks});
        const inp=await proc(audio.subarray(a0,b0));
        const out=await net(inp);
        const F=out.logits.dims[1], V=out.logits.dims[2];
        const ws=ctcDecode(out.logits,V,F,out.logits.data,vocab);
        const base=Math.floor(a0/FR);
        for(const w of ws){
          const t0=w.t0+base;
          if(t0<keepFrom)continue;
          all.push({t0:t0,t1:w.t1+base,text:w.text});
        }
        frames=Math.max(frames,Math.floor(b0/FR));
        try{for(const k in inp){const v=inp[k];if(v&&v.dispose)v.dispose()}}catch(e){}
        try{if(out.logits&&out.logits.dispose)out.logits.dispose()}catch(e){}
      }
      const frameSec=(audio.length/16000)/Math.max(1,frames);
      const segs=group(all,frameSec,42,3.6);
      self.postMessage({type:'done',segments:segs,text:segs.map(s=>s.text).join(' ')});
      return;
    }
  }catch(err){
    self.postMessage({type:'error',err:String((err&&err.message)||err)});
  }
};
