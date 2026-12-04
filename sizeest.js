// ===== تقدير حجم التصدير =====
// بيحسب الحجم المتوقع من نفس البِت ريت اللي الإنكودر بيستخدمه فعلًا + مدة التصدير.
(function(){
 if(window.SZEST)return;
 function vbit(){return (S.w*S.h>1.5e6?10e6:6e6)*(window.QBR||1)}
 function abits(k){return k==="wav"?null:(k==="mp3"?192000:(k==="m4a"?192000:128000))}
 function fmt(b){
  return b>=1073741824?(b/1073741824).toFixed(2)+" جيجا":(b>=1048576?(b/1048576).toFixed(1)+" ميجا":Math.max(1,Math.round(b/1024))+" كيلو");
 }
 function estimate(k,D){
  D=Math.max(.05,+D||S.dur||1);
  if(k==="wav"){const bytes=Math.round(48000*2*2*D);return {bytes,k,D,v:0,a:null}}
  const v=(k==="mp3"||k==="m4a")?0:vbit();
  const a=abits(k)||128000;
  return {bytes:Math.round((v+a)/8*D),k,D,v,a};
 }
 function append(k,D){
  const el=document.getElementById("exInfo");if(!el)return;
  const base=String(el.textContent||"").split("\nالحجم المتوقع")[0];
  const r=estimate(k,D);
  const extra="\nالحجم المتوقع ≈ "+fmt(r.bytes)+(r.v?(" — فيديو "+Math.round(r.v/1000)+"k + صوت "+Math.round(r.a/1000)+"k"):" — صوت 48kHz استيريو");
  el.textContent=base+extra;
 }
 window.SZEST={estimate,append,fmt};
})();
