# stock-site

`index.html` هو صفحة المعرض المنشورة على https://goby-stock.pages.dev/ (مشروع Cloudflare Pages: goby-stock).
بتقرا `catalog.json` (دفعة ١) و`batch2/catalog.json` (دفعة ٢) وتدمجهم، والميديا نفسها مرفوعة على نفس المشروع تحت `/videos`, `/images`, `/thumbs` و`/batch2/...`.

النشر: رفع الملف كأصل (asset) على نفس المشروع ثم عمل deployment بالمانيفست الكامل — أي deployment بمانيفست ناقص بيمسح باقي الملفات.
