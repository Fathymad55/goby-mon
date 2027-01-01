/* libstack.js — شريط عناوين المكتبة يترصّ فوق بعضه بدل ما يتداخل.
   المكتبة فيها أكتر من هيدر ملزوق (شريط الأقسام، شريط العنوان/العدد، شريط الفلاتر)،
   وكلهم كانوا pinned على top:0 فبيتراكبوا فوق بعض في مساحة ارتفاعها ارتفاع أطولهم،
   والبلاطات كانت بتعدّي من الفراغ اللي تحتهم وتطلع بينهم (شرايط بلاطات مقطوعة).
   هنا بنقيس ارتفاع كل هيدر وبنحطّ التاني تحته بالظبط، وكل هيدر بياخد خلفية معتمة
   كاملة العرض (شريط ::before بلون خلفية اللوحة) وأول واحد بيمدّها فوق شريط الـpadding،
   عشان البلاطات ما تعديش بينهم ولا في الشريط اللي فوقهم. في حالة السكون مفيش أي فرق
   بصري: الهيدرز في مكانهم الطبيعي في التدفق، والشريط بلون خلفية اللوحة نفسه. */
(function () {
  if (window.LIBSTACK) return; window.LIBSTACK = 1;

  function stack() {
    var g = document.getElementById('grid');
    if (!g || !g.isConnected) return;
    var cs = getComputedStyle(g);
    if (cs.display === 'none') return;
    /* الهيدرز اللي بتترصّ: شريط العنوان (.gmbar)، شريط المكتبة (.libBar)، وشريط
       الفلاتر — بيتبني .it في تاب المؤثرات البصرية وبـdiv من غير كلاس في تابات
       تانية. بنعتمد على إن الهيدر شريط رفيع: أي عنصر sticky مباشر في الشبكة
       وطوله ≤ 200px. الحاويات الكبيرة (زي .stkHead في تاب الخامات) مش شرايط
       وبتفضل في مكانها. */
    var heads = [].slice.call(g.children).filter(function (k) {
      if (getComputedStyle(k).position !== 'sticky') return false;
      return k.getBoundingClientRect().height <= 200;
    });
    if (!heads.length) return;
    heads.forEach(function (k) { k.style.removeProperty('top'); k.classList.remove('stkTop'); k.classList.remove('stkCap'); });
    var padTop = parseFloat(cs.paddingTop) || 0;
    var y = 0;
    heads.forEach(function (k, i) {
      k.classList.add('stkCap');
      /* important عشان بعض شرايط الفلاتر بتاخد top من ستايل شيت بـ!important
         وبتفضل مركونة على 0 فوق شريط المكتبة. */
      var t = y + 'px';
      if (k.style.getPropertyValue('top') !== t || k.style.getPropertyPriority('top') !== 'important') {
        k.style.setProperty('top', t, 'important');
      }
      if (i === 0 && padTop > 0) {
        /* الشريط اللي فوق أول هيدر (padding اللوحة) كان بيبان فيه البلاطات وهي بتعدي:
           .stkTop::before بيدهن المسافة دي بلون خلفية اللوحة — في السكون هو فوق نفس
           اللون فمفيش أي فرق، ووقت السكرول بيمنع البلاطات إنها تبان في الشريط. */
        k.classList.add('stkTop');
      }
      y += Math.round(k.getBoundingClientRect().height);
    });
    g.__stackH = y;
  }

  function boot() {
    var g = document.getElementById('grid');
    if (!g) return;
    if (!g.__stackObs) {
      g.__stackObs = 1;
      var run = function () { requestAnimationFrame(function () { try { stack() } catch (e) {} }) };
      try { new MutationObserver(run).observe(g, { childList: true, subtree: true }); } catch (e) {}
      addEventListener('resize', function () { clearTimeout(g.__stk); g.__stk = setTimeout(run, 150) });
      /* بعض التابات بتعيد بناء شريط الفلاتر وقت السكرول، فبنعيد الترصيص مع كل
         سكرول (محدود بـrAF) عشان ما يفضلش شريط مركون على top:0 فوق التاني. */
      var pending = 0;
      g.addEventListener('scroll', function () {
        if (pending) return;
        pending = 1;
        requestAnimationFrame(function () { pending = 0; try { stack() } catch (e) {} });
      }, { passive: true });
      [0, 250, 700, 1600, 3000].forEach(function (ms) { setTimeout(run, ms) });
    }
    stack();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(boot, 1200); setTimeout(boot, 3500);
  window.LIBSTACK_RUN = stack;
})();
