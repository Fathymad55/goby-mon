#!/usr/bin/env python3
"""tools/dedupe_range.py — يحذف مدى بين هيدرين (بلوك واحد في المرة).

الاستخدام: python3 tools/dedupe_range.py "<نص-هيدر-البداية>" <تكرار> "<نص-هيدر-النهاية>" <تكرار> [--dry]
بيعتبر الهيدر = سطر يبدأ بـ /* ==== (حدود الموديولات)، والهيدر الفرعي /* ---- بيتخطى.
"""
import sys
ls = open('app/app.tail.js').read().split('\n')
sneed, socc, eneed, eocc = sys.argv[1], int(sys.argv[2]), sys.argv[3], int(sys.argv[4])
dry = '--dry' in sys.argv
mods = [i for i, l in enumerate(ls) if l.strip().startswith('/* ====')]
def pick(needle, occ):
    hits = [i for i in mods if needle in ls[i]]
    if len(hits) < occ:
        print(f'✖ مفيش {needle} #{occ} (لقيت {len(hits)})'); sys.exit(2)
    return hits[occ - 1]
start = pick(sneed, socc)
end = pick(eneed, eocc) - 1
while end > start and ls[end].strip() == '':
    end -= 1
print(f'هيحذف tail[{start+1}..{end+1}] = {end-start+1} سطر')
print(f'  من: {ls[start][:90]}')
print(f'  لـ : {ls[end][:90]}')
print(f'  اللي بعده: {ls[end+1][:90] if end+1 < len(ls) else "(نهاية الملف)"}')
if dry:
    sys.exit(0)
out = ls[:start] + ls[end + 1:]
open('app/app.tail.js', 'w').write('\n'.join(out))
print(f'اتحذف. السطور: {len(ls)} → {len(out)}')
