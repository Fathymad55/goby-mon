"""Every action the interface can fire, with its value, read from the enum in
App.h. The dump of hot regions uses these numbers, so this turns the numbers
back into names for the inventory."""
import re
import sys

src = open('/workspace/goby-native/src/ui/App.h').read()
start = src.index('    ActNone = 0,')
end = src.index('};', start)
body = src[start:end]
value = 0
out = []
for line in body.split('\n'):
    line = line.split('//')[0].strip().rstrip(',')
    if not line:
        continue
    # Forms: Name, Name = N, Name = Other + N, First, Last = First + N
    m = re.match(r'([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z_][A-Za-z0-9_]*)\s*\+\s*(\d+)', line)
    if m:
        base = dict(out).get(m.group(1), None)
        # resolve against the already-recorded name
        name = m.group(2)
        base_val = next((v for n, v in out if n == name), 0)
        value = base_val + int(m.group(3))
        out.append((m.group(1), value))
        continue
    m = re.match(r'([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)', line)
    if m:
        value = int(m.group(2))
        out.append((m.group(1), value))
        continue
    m = re.match(r'([A-Za-z_][A-Za-z0-9_]*)$', line)
    if m:
        out.append((m.group(1), value))
        value += 1
        continue

names = {}
for n, v in out:
    names.setdefault(v, n)
if len(sys.argv) > 1:
    for line in open(sys.argv[1]):
        parts = line.split()
        if len(parts) != 5:
            print(line.rstrip())
            continue
        x, y, w, h, a = parts
        print(f"{names.get(int(a), 'act' + a):32s} x={x:>5} y={y:>4} w={w:>4} h={h:>3}")
else:
    for n, v in out:
        print(v, n)
