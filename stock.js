/* stock.js — مكتبة الخامات جوه البرنامج (تبويب «خامات» في المكتبة).
   السكربت ده والكتالوج بيتحمّلوا أول مرة المستخدم يفتح التبويب بس،
   والصور المصغّرة loading="lazy" — فمفيش أي وزن على بداية التشغيل.
   الكتالوج: stock/catalog.json  (شوف stock/README.md للشكل بالتفصيل)
   كل عنصر: صورة مصغّرة حقيقية + بحث بالاسم + فلتر تصنيف + سحب على التايم لاين أو دوسة. */
(function () {
  var CAT = null, P = null, Q = '', CUR = 'all', BASE = '';

  function isEN() { return !!(window.I18N && I18N.lang === 'en'); }
  function label(it) { return (isEN() && it.en) ? it.en : it.ar; }
  function toast(m) { try { window.toast && window.toast(m); } catch (e) {} }
  /* بحث عربي متسامح: همزات وألف مقصورة وتاء مربوطة وتشكيل مش بتفرق */
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064b-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
  }

  function load() {
    if (P) return P;
    P = fetch('stock/catalog.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('catalog HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      CAT = j || {};
      CAT.items = CAT.items || [];
      CAT.categories = CAT.categories || [];
      BASE = 'stock/' + (CAT.base || '');
      return CAT;
    });
    return P;
  }

  function matches(it) {
    if (CUR !== 'all' && it.cat !== CUR) return false;
    if (!Q) return true;
    var hay = norm([it.ar, it.en, it.use, it.cat].join(' '));
    var parts = norm(Q).split(' ').filter(Boolean);
    for (var i = 0; i < parts.length; i++) if (hay.indexOf(parts[i]) < 0) return false;
    return true;
  }

  /* الإضافة للتايم لاين: نفس مسار «ميديا» بتاع البرنامج (useMedia → addClip)
     عشان الكليب الناتج يبقى زي أي كليب ميديا عادي في كل حاجة */
  function place(m) {
    if (typeof window.useMedia === 'function') { window.useMedia(m); return; }
    window.addClip({ type: 'media', track: 'media', el: m.el, name: m.name, dur: m.dur || 5, p: { fit: 'cover', kb: m.kind === 'image' } });
  }
  function addItem(it) {
    var url = BASE + it.file, name = label(it);
    if (it.kind === 'video') {
      var v = document.createElement('video');
      v.src = url; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      var done = false;
      var go = function () { if (done) return; done = true; place({ kind: 'video', el: v, name: name, dur: it.dur || 2 }); };
      v.addEventListener('loadeddata', go);
      v.addEventListener('error', function () { if (!done) { done = true; toast('مقدرتش أحمّل ' + name); } });
      setTimeout(go, 1500);
    } else {
      var im = new Image();
      im.onload = function () { place({ kind: 'image', el: im, name: name }); };
      im.onerror = function () { toast('مقدرتش أحمّل ' + name); };
      im.src = url;
    }
  }

  function render(g, add) {
    g.classList.add('stkgrid');
    /* لو الشبكة اتبنت أكتر من مرة، آخر رسمة بس هي اللي تفضل */
    g.querySelectorAll('.stkHead,.stkBody,.stkMsg').forEach(function (n) { n.remove(); });
    var head = document.createElement('div');
    head.className = 'stkHead'; head.style.gridColumn = '1/-1';
    var s = document.createElement('input');
    s.type = 'search'; s.className = 'stkSearch';
    s.placeholder = isEN() ? 'Search by name…' : 'دوّر بالاسم… مطر، دخان، بوكيه';
    s.oninput = function () { Q = s.value; paint(); };
    head.appendChild(s);
    var chips = document.createElement('div'); chips.className = 'stkChips'; head.appendChild(chips);
    var cnt = document.createElement('div'); cnt.className = 'stkCnt'; head.appendChild(cnt);
    g.appendChild(head);
    var body = document.createElement('div'); body.className = 'stkBody'; body.style.gridColumn = '1/-1';
    g.appendChild(body);
    var msg = document.createElement('div'); msg.className = 'stkMsg'; msg.style.gridColumn = '1/-1';
    g.appendChild(msg);

    function chip(id, txt) {
      var b = document.createElement('button');
      b.className = 'stkChip' + (CUR === id ? ' on' : '');
      b.textContent = txt;
      b.onclick = function () { CUR = id; paint(); };
      return b;
    }
    function paint() {
      if (!CAT) return;
      chips.innerHTML = '';
      var cats = CAT.categories.slice();
      var counts = {};
      CAT.items.forEach(function (it) { counts[it.cat] = (counts[it.cat] || 0) + 1; });
      chips.appendChild(chip('all', (isEN() ? 'All ' : 'الكل ') + CAT.items.length));
      cats.forEach(function (c) { chips.appendChild(chip(c.id, (isEN() ? c.en || c.ar : c.ar) + ' ' + (counts[c.id] || 0))); });
      body.innerHTML = '';
      var list = CAT.items.filter(matches);
      list.forEach(function (it) {
        var img = document.createElement('img');
        img.className = 'stkth';
        img.loading = 'lazy'; img.decoding = 'async';
        img.alt = label(it);
        img.src = BASE + it.thumb;
        /* البلاطة بتتحط جوه جسم المكتبة (stkBody) مش في شبكة المكتبة نفسها،
           عشان البحث والفلتر يعيدوا رسم المكتبة من غير تكرار */
        var tile = (typeof window.item === 'function')
          ? window.item(label(it), img, function () { addItem(it); })
          : add(label(it), img, function () { addItem(it); });
        body.appendChild(tile);
        if (tile) {
          tile.title = it.use ? it.use : label(it);
          var bd = tile.querySelector('.itb');
          if (bd) bd.textContent = it.kind === 'video' ? (it.dur || 0) + 's' : 'صورة';
        }
      });
      cnt.textContent = list.length + (isEN() ? ' items' : ' عنصر');
      msg.textContent = list.length ? '' : (isEN() ? 'Nothing matches this search' : 'مفيش عنصر بالاسم ده — جرّب كلمة تانية');
      try { window.refreshLib && window.refreshLib(); } catch (e) {}
    }
    /* الكتالوج بيتجاب أول مرة هنا بس — والمكتبة بتفضل تقول «بيحمّل» لحد ما يوصل */
    cnt.textContent = isEN() ? 'Loading…' : 'بيحمّل…';
    load().then(paint).catch(function (e) {
      cnt.textContent = '';
      msg.textContent = (isEN() ? 'Catalog failed: ' : 'مشكلة في كتالوج الخامات: ') + (e && e.message || e);
    });
  }

  window.STOCK = {
    render: render,
    count: function () { return CAT ? CAT.items.length : 0; },
    catalog: function () { return CAT; }
  };
})();
