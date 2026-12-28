from PIL import Image
im = Image.open('/downloads/goby-native/278-light-warm.png').convert('RGB')
targets = {'pink': (255, 68, 204), 'blue': (136, 204, 255), 'white': (255, 255, 255)}
for name, c in targets.items():
    pts = [(x, y) for y in range(60, 420) for x in range(1150, 1600) if im.getpixel((x, y)) == c]
    if pts:
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        print(name, 'x', min(xs), max(xs), 'y', min(ys), max(ys))
    else:
        print(name, 'not found')
