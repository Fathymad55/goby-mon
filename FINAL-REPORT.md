# النسخة النهائية — ست محاور على أساس ui16

## الفرع على GitHub
- الريبو: github.com/Fathymad55/goby-mon
- الفرع: `merged-ui17`
- commit: `602024ea266155ecd4a612a68cd61429f18c9b9c`
- ١٩٤٧ ملف، صفر سيملينك، صفر `node_modules`
- `git clone -b merged-ui17 https://github.com/Fathymad55/goby-mon.git`
- ملاحظة: GitHub حذّر إن `app/vendor/asr/ar-w2v2/onnx/model_q4.onnx` (٨٥.٦ ميجا) أكبر من الموصى به
  (٥٠ ميجا). الـpush نجح لأن الحد الصارم ١٠٠ ميجا. لو الريبو بقى تقيل، الحل نقله لـLFS أو Release.

## ترتيب الدمج
| # | المحور | الحالة |
|---|---|---|
| 1 | التصدير (expv3 + draw.js + b9) | ✅ نضيف |
| 2 | الكابشن (capstudio) | ✅ تعارض index.html |
| 3 | القوالب (gm-templates-hub) | ✅ تعارض index.html |
| 4 | الواجهة (ui16.js/css) | ✅ تعارض index.html |
| 5 | التايم لاين (tl-cam + drag + b5/b7) | ✅ تعارض index.html |
| 6 | المكتبة v2 (gms-library-animation-v2) | ✅ نضيف (`git apply -p2`، مساراته `electron/...`) |

التعارضات: ٤ كلهم في `app/index.html` (سطور `<script defer>`)، والحل ترتيب التحميل:
`_b/b9.js` → `capstudio.js` → `gm-templates-hub.js` → `ui16.js` → `tl-cam.js` + `ui16.css`.

## الاختبارات على النسخة النهائية
| الاختبار | النتيجة |
|---|---|
| التصدير الآلي (٥ حالات) | pass=true، صفر أخطاء صفحة |
| الجهارة | −16.96 و −15.55 LUFS (الهدف −16)، القمة −1.75 و −5.54 dBTP |
| المقاسات | 1920×1080 / 1080×1920 / 1080×1080 |
| الإلغاء أثناء الصوت | الملف مش بيتحفظ ✅ |
| المكتبة v2 | تبويب «أشكال جاهزة» → ٤٠ كارت + معاينات حية، إضافة كليب `gshape`، رسم ٩٧٧٤ بكسل، صفر أخطاء |
| تحميل الصفحة 1366 و1920 | صفر أخطاء |
| `tests/gms-merge-check.mjs` | بيفشل عند خطوة الضغط بالسوذج (سكرول عمود التبويبات) — نفس الخطوات بالكود بتنجح |

## الملفات
- `goby-FINAL-delta-v2.zip` — ٢٢ ملف، يفك فوق شجرة الأساس الكاملة.
- `FINAL-merged-all6-v2.patch` — git diff من الأساس للنسخة النهائية (احتياطي).
