/* tools/serve-range.mjs — إرسال ملف ثابت لدعم HTTP Range.
   كروم مش بيعرف يتنقّل جوه فيديو لو السيرفر مش بيرد 206 Partial Content:
   currentTime بيفضل ٠ و seekable = [0,0]. وبالتالي أي اختبار للمصغّرات
   (أو أي تنقّل في الفيديو) بيبان مكسور وهو مش مكسور.
   الاستخدام: sendFile(req, res, filePath, MIME) — بترد 206 لو الطلب فيه Range. */
import fs from 'fs';
import path from 'path';

export function sendFile(req, res, file, MIME) {
  fs.readFile(file, (e, b) => {
    if (e) return res.writeHead(404).end('nf');
    const mime = (MIME && MIME[path.extname(file).toLowerCase()]) || 'application/octet-stream';
    const range = req.headers && req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      let start = m[1] ? parseInt(m[1], 10) : 0;
      let end = m[2] ? parseInt(m[2], 10) : b.length - 1;
      if (!isFinite(start) || start < 0) start = 0;
      if (!isFinite(end) || end >= b.length) end = b.length - 1;
      if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + b.length }).end();
      const chunk = b.subarray(start, end + 1);
      res.writeHead(206, {
        'Content-Type': mime, 'Accept-Ranges': 'bytes',
        'Content-Range': 'bytes ' + start + '-' + end + '/' + b.length,
        'Content-Length': chunk.length, 'Cache-Control': 'no-store'
      });
      return res.end(chunk);
    }
    res.writeHead(200, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
    res.end(b);
  });
}
