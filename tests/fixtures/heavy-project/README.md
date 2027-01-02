# مشروع الاختبار التقيل (heavy)

مشروع ٩:٠٠ دقيقة، ١٠ مسارات، ١٤١ عنصر، ~٣٤٠ ميجا ميديا — لقياس التصدير الطويل
المتواصل على ويندوز حقيقي (المشفّر العتادي، تراكم الرام، الانهيارات).

## الملفات
- `gen_media.sh` — يولّد الميديا بـffmpeg: ٦ فيديو ١٠٨٠p (٩٠ ثانية لكل واحد)، ١٥ صورة،
  ٣ أصوات. بيتولّد في `media/` جنبه (مش بيتحفظ في git).
- `bench.mjs` — الهارنس: `build` / `autosave` / `crash` / `export --t0 0 --t1 540` / `verify`.
  بيشغّل التطبيق في كروم حقيقي، وبيقيس الزمن، فريم/ثانية، الرام، والمشفّر.

## التشغيل في الـCI
`.github/workflows/export-heavy.yml` — `workflow_dispatch` بس:
اختر `fixture=heavy` و`timeout_min=60` و`max_ram_mb=4000` و`min_out_mb=50`.

## محليًا
```bash
bash tests/fixtures/heavy-project/gen_media.sh
GM_APP=$PWD/app GM_MEDIA=$PWD/tests/fixtures/heavy-project/media \
GM_OUT=/tmp/heavy-out node tests/fixtures/heavy-project/bench.mjs export --t0 0 --t1 540
```

## مهم: التصدير مش reproducible بالبايت

نفس المشروع ونفس الكود، تصديرين → ملفين مختلفين. فالمقارنة هنا على الأرقام
(زمن، فريم/ثانية، رام، وجود صورة وصوت) مش على md5 أو مساواة حجم.
