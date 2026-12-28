p = '/workspace/goby-native/src/ui/Painter.h'
s = open(p).read()
s = s.replace("    void vline(int x, int y0, int y1, uint32_t color);",
"""    void vline(int x, int y0, int y1, uint32_t color);
    // A straight line between two points, for the transform box and its arm.
    void line(int x0, int y0, int x1, int y1, uint32_t color);""", 1)
open(p, 'w').write(s)

p = '/workspace/goby-native/src/ui/Painter.cpp'
s = open(p).read()
idx = s.rstrip().rfind('}')
defn = '''
void Painter::line(int x0, int y0, int x1, int y1, uint32_t color) {
    int dx = std::abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    int dy = -std::abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    int err = dx + dy;
    for (;;) {
        fillRect(x0, y0, 1, 1, color);
        if (x0 == x1 && y0 == y1) break;
        int e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
    }
}
'''
s = s[:idx] + defn + s[idx:]
open(p, 'w').write(s)
print('painter line ok')
