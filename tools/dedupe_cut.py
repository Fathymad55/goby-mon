#!/usr/bin/env python3
"""tools/dedupe_cut.py — يقص قسم كامل من app/app.tail.js (بلوك واحد بس في المرة).

الاستخدام:  python3 tools/dedupe_cut.py "<جزء من نص الهيدر>" <رقم-التكرار 1-based> [--dry]
بيطبع بداية/نهاية القسم، وبعدين بيحذفه. البوابة بعدها: sync-bundle --fix app.tail.js + node tools/gate.mjs
"""
import sys
ls = open('app/app.tail.js').read().split('\n')
needle, occ = sys.argv[1], int(sys.argv[2])
dry = '--dry' in sys.argv
heads = [i for i, l in enumerate(ls) if l.strip().startswith('/* ====') or l.strip().startswith('/* ----')]
hits = [i for i in heads if needle in ls[i]]
if len(hits) < occ:
    print(f'✖ مفيش تكرار رقم {occ} لـ«{needle}» (لقيت {len(hits)})'); sys.exit(2)
start = hits[occ - 1]
nxt = [i for i in heads if i > start]
end = (nxt[0] - 1) if nxt else (len(ls) - 1)
# شيل السطور الفاضية في آخر القسم
while end > start and ls[end].strip() == '':
    end -= 1
print(f'القسم: tail[{start+1}..{end+1}] = {end-start+1} سطر')
print(f'أول سطر: {ls[start][:100]}')
print(f'آخر سطر: {ls[end][:100]}')
if dry:
    sys.exit(0)
out = ls[:start] + ls[end + 1:]
open('app/app.tail.js', 'w').write('\n'.join(out))
print(f'اتحذف. السطور: {len(ls)} → {len(out)}')
