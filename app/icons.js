/* ==========================================================
   icons.js — عيلة أيقونات واحدة للمحرر (SVG أصلية، بدون إيموجي)
   شبكة 24×24، خط 1.8، أطراف مدورة، وبتاخد لون النص الحالي.
   الاستخدام: IG("film",14) بيرجّع <svg> جاهز وسط أي نص HTML.
   GL/GC/ICON في app.js لسه مسؤولة عن أيقونات الشريط الملوّنة (مربعات متدرجة).
   ========================================================== */
(function(){
 if(window.IG)return;
 const P={
  film:"M4 6h16v12H4zM4 9.5h16M4 14.5h16M8 6v12M16 6v12",
  sliders:"M4 7h9M17 7h3M4 12h4M12 12h8M4 17h11M19 17h1M13 5v4M8 10v4M15 15v4",
  drum:"M7 10h10l-1 8H8zM6 7h12M9 10V7M15 10V7M7 10l10 8",
  palette:"M12 3a9 9 0 0 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h3a3 3 0 0 0 0-6 9 9 0 0 0-4-4zM8 8v.01M11 6v.01M6 11v.01",
  snow:"M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9M12 7l-2-2M12 7l2-2M12 17l-2 2M12 17l2 2",
  sparkle:"M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z",
  link:"M10 13a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7L11.5 6M14 11a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7L12.5 18",
  chart:"M4 20V4M4 20h16M8 17v-5M12 17V8M16 17v-3M20 17v-8",
  compass:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z",
  plane:"M3 13l18-7-6 15-3-6z",
  car:"M4 15h16v-3l-2-4H6L4 12zM7 15v3M17 15v3M8 12h8",
  ship:"M4 13l2-4h12l2 4M4 13l8 6 8-6M12 9V4M9 6h6",
  train:"M6 4h12v11H6zM6 15l-2 4M18 15l2 4M6 8h12M9 19h6",
  map:"M9 4l6 2 5-2v14l-5 2-6-2-5 2V6zM9 4v14M15 6v14",
  cube:"M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 3v9M12 12l8-4.5M12 12l-8-4.5M12 12v9",
  person:"M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20c0-3.3 3.1-6 7-6s7 2.7 7 6",
  mic:"M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 12a6 6 0 0 0 12 0M12 18v3M9 21h6",
  speaker:"M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12",
  camera:"M4 8h3l2-3h6l2 3h3v11H4zM12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  scroll:"M5 5h11a3 3 0 0 1 3 3v9a2 2 0 0 0 2 2H8a3 3 0 0 1-3-3zM8 9h8M8 13h8",
  phone:"M8 3h8v18H8zM11 18h2",
  scissors:"M7 4l10 12M17 4L7 16M6 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM18 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  pin:"M12 3a6 6 0 0 1 6 6c0 5-6 12-6 12S6 14 6 9a6 6 0 0 1 6-6zM12 9v.01",
  gear:"M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M4.2 7.5l2.6 1.5M17.2 15l2.6 1.5M4.2 16.5l2.6-1.5M17.2 9l2.6-1.5",
  check:"M5 13l4 4L19 7",
  close:"M6 6l12 12M18 6L6 18",
  star:"M12 4l2.5 5.5L20 10l-4 4 1 6-5-2.7L7 20l1-6-4-4 5.5-.5z",
  warn:"M12 4l9 16H3zM12 10v4M12 17v.01",
  note:"M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  download:"M12 4v10M8 11l4 4 4-4M5 19h14",
  refresh:"M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5",
  plus:"M12 5v14M5 12h14",
  brush:"M4 20l3-1 9-9-2-2-9 9zM16 4l4 4-2 2-4-4z",
  pen:"M4 20l1-4 11-11 3 3-11 11zM14 6l3 3",
  magic:"M5 19l9-9M15 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.7 1.4 1.4.6-1.4.6-.7 1.4-.7-1.4-1.4-.6 1.4-.6z",
  wave:"M3 12h2l2-6 3 12 3-9 2 3h6",
  lock:"M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3"
 };
 const IG=(n,sz,extra)=>{
  const d=P[n]||P.plus,s=sz||14;
  return '<svg class="ig" viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"'+(extra?' '+extra:'')+'><path d="'+d+'"/></svg>';
 };
 const IGF=(n,sz,extra)=>{
  const d=P[n]||P.plus,s=sz||14;
  return '<svg class="ig igf" viewBox="0 0 24 24" width="'+s+'" height="'+s+'" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true" focusable="false"'+(extra?' '+extra:'')+'><path d="'+d+'"/></svg>';
 };
 window.IG=IG; window.IGF=IGF; window.IGP=P;
})();
