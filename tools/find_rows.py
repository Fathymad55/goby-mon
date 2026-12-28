from PIL import Image
im = Image.open('/downloads/goby-native/283-after-candle.png').convert('RGB')
# The panel rows are flat bands of kPanelAlt; find their vertical runs at x=1200.
x = 1200
runs = []
cur = None
for y in range(100, 850):
    c = im.getpixel((x, y))
    flat = c[0] == c[1] == c[2] or abs(c[0] - c[1]) < 3
    if flat and c[0] < 80:
        if cur is None:
            cur = [y, y, c]
        else:
            cur[1] = y
    else:
        if cur is not None and cur[1] - cur[0] > 10:
            runs.append(tuple(cur))
        cur = None
for r in runs:
    print('band', r[0], r[1], 'height', r[1] - r[0], 'colour', r[2])
