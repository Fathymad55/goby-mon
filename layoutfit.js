/* layoutfit.js — بيمنع تراكب الأيقونات على أي سكيل/DPI (100/125/150%) على ويندوز.
   CSS متأخر بيكسب على طبقات الـoverrides القديمة: شريط الأدوات ما بيتضغطش (بيسكرول وزرار التصدير ثابت)،
   تبويبات المكتبة ما بتتعصرش تحت شريط البحث، ورؤوس المسارات ليها عرض أدنى وأزرارها ما بتتراكبش. */
(function(){
 const css=`
#top{flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:thin;column-gap:6px!important}
#top>*{flex:0 0 auto!important;min-width:0;white-space:nowrap}
#top>.sp{flex:1 1 0!important;min-width:0!important}
#top>button,#top>select{max-width:none!important}
#top input{width:auto!important}
#top h1{margin:0 6px!important;flex:0 0 auto!important}
#top>#bExp{order:-2}
@media (max-width:1250px){#top #brandTxt{display:none}}
#lib{overflow-y:auto!important;overflow-x:hidden!important;min-height:0!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding-bottom:calc(26px + env(safe-area-inset-bottom,0px))!important}
html body #lib>#medialib{flex:0 0 auto!important}
html body #lib{padding-bottom:calc(30px + env(safe-area-inset-bottom,0px))!important}
html body #lib>#grid{padding-bottom:calc(26px + env(safe-area-inset-bottom,0px))!important}
html body #lib #tabs{flex:0 0 auto!important;min-height:0!important;max-height:40%!important;overflow-x:hidden!important;overflow-y:auto!important;flex-direction:row!important;flex-wrap:wrap!important;scrollbar-width:thin;padding:4px 6px!important;position:sticky!important;top:0!important;background:var(--p1,#16181d)!important;z-index:8}
html body #lib #tabs>button{writing-mode:horizontal-tb!important;width:auto!important;flex:0 0 auto!important;min-height:0!important;height:30px!important;padding:4px 8px!important;font-size:12px!important;white-space:nowrap}
html body #lib #tabs>.tgb{flex:0 0 100%!important;height:auto!important;width:100%!important}
html body #lib>#grid{flex:0 0 auto!important;min-height:0!important;overflow:visible!important;align-content:start!important;padding-bottom:calc(20px + env(safe-area-inset-bottom,0px))!important}
#libBar{top:0!important}
#libBar .lb-r1,#libBar .lb-r2{flex-wrap:nowrap}
#libBar .lb-q{min-width:0!important}
html body #tl #names{width:max(176px,var(--namew,0px))!important;min-width:176px!important}
#tl #names .lrow{flex-wrap:nowrap!important;overflow:hidden!important;gap:2px!important;padding-inline:4px!important}
#tl #names .lrow>*{flex:0 0 auto!important}
#tl #names .lrow .lnm{flex:1 1 0!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
#tl #names .lrow .lb{width:14px!important;height:14px!important;min-width:14px!important;padding:0!important;border-radius:4px!important;font-size:8px!important}
#tlbar{flex-wrap:wrap!important;row-gap:4px!important;height:auto!important;max-height:none!important}
#tlbar>*{flex:0 0 auto!important}
`;
 function put(){const st=document.createElement("style");st.id="layoutfitCss";st.textContent=css;(document.body||document.head).appendChild(st)}
 if(document.body)put();else document.addEventListener("DOMContentLoaded",put);
})();
