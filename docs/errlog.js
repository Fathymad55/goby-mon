/* ==========================================================
   errlog.js — تسجيل الأخطاء الحقيقية جوه التطبيق
   أي خطأ JS أو promise مرفوض بيتسجل بالرسالة والستاك والنسخة والوقت،
   وبيتحفظ في المتصفح في آخر 200 خطأ، ويتقرأ من الإعدادات > التحديثات.
   الهدف: الخطأ اللي بيحصل عند المستخدم ما يختفيش.
   ========================================================== */
(function(){
"use strict";
if(window.ERRLOG)return;
var K="goby.errlog",buf=[];
try{var raw=localStorage.getItem(K);buf=raw?JSON.parse(raw):[];if(!Array.isArray(buf))buf=[]}catch(e){buf=[]}
function save(){try{localStorage.setItem(K,JSON.stringify(buf))}catch(e){}}
function add(msg,stack,kind,extra){
 var o={t:Date.now(),kind:kind||"error",msg:String(msg==null?"":msg).slice(0,600),stack:String(stack==null?"":stack).slice(0,3000)};
 try{o.v=window.BUILD_VERSION||""}catch(e){}
 try{o.where=location.pathname.split("/").pop()}catch(e){}
 if(extra)try{o.extra=String(extra).slice(0,300)}catch(e){}
 buf.push(o);if(buf.length>200)buf=buf.slice(-200);
 save();
 try{if(window.PERF&&PERF.memNote)PERF.memNote(o)}catch(e){}
}
addEventListener("error",function(e){
 try{
  var st=(e.error&&e.error.stack)||((e.filename||"?")+":"+(e.lineno||0)+":"+(e.colno||0));
  add(e.message,st,"error");
 }catch(_e){}
},true);
addEventListener("unhandledrejection",function(e){
 try{var r=e.reason;add((r&&r.message)||r,(r&&r.stack)||"","promise")}catch(_e){}
});
window.ERRLOG={
 list:function(){return buf.slice()},
 count:function(){return buf.length},
 add:add,
 clear:function(){buf=[];try{localStorage.removeItem(K)}catch(e){}},
 text:function(){
  return buf.map(function(x){
   var d="";try{d=new Date(x.t).toISOString()}catch(e){d=String(x.t)}
   return d+" ["+x.kind+"] v"+(x.v||"?")+" "+(x.where||"")+"\n"+x.msg+"\n"+(x.stack||"")+(x.extra?"\n"+x.extra:"");
  }).join("\n\n");
 },
 download:function(){
  try{
   var b=new Blob([this.text()||"مفيش أخطاء مسجلة"],{type:"text/plain;charset=utf-8"});
   var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="goby-errors.txt";a.click();
   return true;
  }catch(e){return false}
 }
};
})();
/* شبكة أمان للرسائل الغريبة: أي رسالة فيها نص خطأ خام (undefined / is not a function / Cannot read …)
   بتتسجل كاملة في السجل، والمستخدم بيشوف رسالة مفهومة بدالها. */
(function(){
 var tries=0;
 function wrap(){
  try{
   if(window.toast&&!window.toast.__safe){
    var t0=window.toast;
    var w=function(m){
     try{
      var s=String(m==null?"":m);
      if(/undefined|null is not|is not a function|Cannot read|Cannot set|NaN|\[object Object\]|TypeError|SyntaxError|RangeError|out of memory/.test(s)){
       add("toast: "+s,"","ui");
       return t0.call(window,"حصل خطأ غير متوقع — التفاصيل اتسجلت في الإعدادات ← التحديثات ← سجل الأخطاء");
      }
     }catch(e){}
     return t0.apply(window,arguments);
    };
    for(var k in t0){try{w[k]=t0[k]}catch(e){}}
    w.__safe=1;window.toast=w;
    return true;
   }
  }catch(e){}
  return false;
 }
 if(!wrap()){var iv=setInterval(function(){tries++;if(wrap()||tries>40)clearInterval(iv)},250)}
})();
