/* lumakey.js — مفتاح سطوع: بيشيل الخلفية السودا (أو الغامقة) من لوجو أو صورة بدل مفتاح اللون الأخضر.
   بيشتغل مع نفس خانة «إزالة الخلفية»: اختار النوع «سطوع». الشفافية بتتحسب من أعلى قناة لون في كل بكسل. */
(function(){
 if(typeof chroma!=="function"||chroma.__lk)return;
 const orig=chroma;
 const w=function(x,W,H,col,tol,soft){
  if(col!=="luma")return orig.apply(this,arguments);
  const d=x.getImageData(0,0,W,H),a=d.data,lo=Math.max(0,(tol==null?.35:tol)*30),sp=Math.max(1,255-lo);
  for(let i=0;i<a.length;i+=4){const m=Math.max(a[i],a[i+1],a[i+2]);const al=Math.pow(Math.max(0,Math.min(1,(m-lo)/sp)),1.1);a[i+3]=Math.round(a[i+3]*al)}
  x.putImageData(d,0,0)};
 w.__lk=1;chroma=w;window.chroma=w;
 function ui(){if(typeof insp!=="function"||insp.__lk)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type!=="media"||!c.p.key)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#lkMode"))return;
   const ck=el.querySelector("#ck");if(!ck)return;const host=ck.closest("label");if(!host)return;
   host.insertAdjacentHTML("afterend",`<label style="display:block;margin:4px 0">نوع المفتاح <select id="lkMode" style="width:auto"><option value="c">لون (أخضر وغيره)</option><option value="l" ${c.p.keyCol==="luma"?"selected":""}>سطوع (خلفية سودا)</option></select></label>`);
   el.querySelector("#lkMode").onchange=e=>{snap();if(e.target.value==="l")c.p.keyCol="luma";else if(c.p.keyCol==="luma")c.p.keyCol="#00ff00";req();insp()}});
  insp.__lk=1;window.insp=insp}
 try{ui()}catch(e){console.error("lumakey ui",e)}
 window.LUMAKEY=true;
 addEventListener("load",()=>{try{MODS.register("lumakey",{label:"مفتاح سطوع"})}catch(e){}});
})();
