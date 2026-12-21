# stock-site

الملفات المنشورة على https://goby-stock.pages.dev/ (مشروع Cloudflare Pages: goby-stock):

- `index.html` — المعرض: بيقرا `catalog.json` (دفعة ١) و`batch2/catalog.json` (دفعة ٢) ويدمجهم، وكل مسار بيتحول لرابط كامل من `base` بتاع كتالوجه.
- `404.html` — صفحة «الصفحة مش موجودة» بشكل الموقع.
- `_redirects` — سطر واحد `/* /404.html 404` عشان أي مسار مش موجود يرجّع 404 حقيقي بدل ما Pages ترجّع 200 بصفحة index (soft 404).

الميديا مرفوعة على نفس المشروع تحت `/videos`, `/images`, `/thumbs` و`/batch2/...`.

## النشر
الـdeployment في Cloudflare Pages **snapshot كامل**: لازم مانيفست فيه كل الملفات (٢٠٠٩ ملف)، وأي مانيفست ناقص بيمسح الباقي.
الطريقة: `POST /pages/projects/goby-stock/upload-token` → `assets/check-missing` → `assets/upload` (base64) → `assets/upsert-hashes` → `POST /pages/projects/goby-stock/deployments` بمانيفست كـmultipart (`-F "manifest=< file.json"`) — JSON body بيترفض بـ8000096.
