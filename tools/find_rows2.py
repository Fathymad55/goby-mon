from PIL import Image
im = Image.open('/downloads/goby-native/283-after-candle.png').convert('RGB')
w, h = im.size
# The active tab is the accent colour; find its bounding box.
accents = {}
for y in range(0, h, 1):
    for x in range(0, w, 1):
        c = im.getpixel((x, y))
        if c[2] > 180 and c[0] < 140 and c[1] > 110:   # a blue-ish chip
            accents.setdefault('chip', []).append((x, y))
pts = accents.get('chip', [])
if pts:
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    print('accent chip x', min(xs), max(xs), 'y', min(ys), max(ys), 'count', len(pts))
# Row bands: kPanelAlt around 0x1e2227-ish; scan a column with no text, x=1180.
for x in (1180, 1250, 1300):
    runs = []
    cur = None
    for y in range(150, 800):
        c = im.getpixel((x, y))
        grey = abs(c[0] - c[1]) < 4 and abs(c[1] - c[2]) < 6 and 25 <= c[0] <= 60
        if grey:
            cur = [y, y] if cur is None else [cur[0], y]
        else:
            if cur and cur[1] - cur[0] > 12:
                runs.append((cur[0], cur[1]))
            cur = None
    print('x', x, 'bands', runs[:12])
