p = '/workspace/goby-native/src/core/Model.h'
s = open(p).read()
old = """    // Crop, as fractions of the source taken off each side."""
new = """    // Corner pin: each corner can be pulled anywhere, in fractions of the
    // frame, which turns the layer into a perspective quad. All zero means the
    // layer is the plain rectangle it always was.
    double pin[8] = {0, 0, 0, 0, 0, 0, 0, 0};   // dx,dy per corner: TL, TR, BR, BL
    bool pinActive() const {
        for (double v : pin)
            if (std::fabs(v) > 0.0005) return true;
        return false;
    }

    // Crop, as fractions of the source taken off each side."""
assert s.count(old) == 1
s = s.replace(old, new, 1)
if '#include <cmath>' not in s:
    s = s.replace('#include <string>', '#include <cmath>\n#include <string>', 1)
open(p, 'w').write(s)
print('model ok')

# --- the compositor: a perspective quad, sampled through its inverse ---------
p = '/workspace/goby-native/src/ui/Compositor.cpp'
s = open(p).read()
helper = '''
namespace {
// The projective map from the unit square to a quad, and its inverse. Heckbert's
// closed form: four points and no solver needed.
struct QuadMap {
    double m[3][3];
    bool invert(double out[3][3]) const {
        const double(*a)[3] = m;
        double det = a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) -
                     a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) +
                     a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
        if (std::fabs(det) < 1e-12) return false;
        const double inv = 1.0 / det;
        out[0][0] = (a[1][1] * a[2][2] - a[1][2] * a[2][1]) * inv;
        out[0][1] = (a[0][2] * a[2][1] - a[0][1] * a[2][2]) * inv;
        out[0][2] = (a[0][1] * a[1][2] - a[0][2] * a[1][1]) * inv;
        out[1][0] = (a[1][2] * a[2][0] - a[1][0] * a[2][2]) * inv;
        out[1][1] = (a[0][0] * a[2][2] - a[0][2] * a[2][0]) * inv;
        out[1][2] = (a[0][2] * a[1][0] - a[0][0] * a[1][2]) * inv;
        out[2][0] = (a[1][0] * a[2][1] - a[1][1] * a[2][0]) * inv;
        out[2][1] = (a[0][1] * a[2][0] - a[0][0] * a[2][1]) * inv;
        out[2][2] = (a[0][0] * a[1][1] - a[0][1] * a[1][0]) * inv;
        return true;
    }
};

QuadMap squareToQuad(const double x[4], const double y[4]) {
    // x/y are TL, TR, BR, BL in pixels.
    QuadMap q{};
    const double dx1 = x[1] - x[2], dx2 = x[3] - x[2], dx3 = x[0] - x[1] + x[2] - x[3];
    const double dy1 = y[1] - y[2], dy2 = y[3] - y[2], dy3 = y[0] - y[1] + y[2] - y[3];
    if (std::fabs(dx3) < 1e-9 && std::fabs(dy3) < 1e-9) {
        q.m[0][0] = x[1] - x[0];
        q.m[0][1] = x[2] - x[1];
        q.m[0][2] = x[0];
        q.m[1][0] = y[1] - y[0];
        q.m[1][1] = y[2] - y[1];
        q.m[1][2] = y[0];
        q.m[2][0] = 0.0;
        q.m[2][1] = 0.0;
        q.m[2][2] = 1.0;
        return q;
    }
    const double den = dx1 * dy2 - dx2 * dy1;
    const double g = den != 0.0 ? (dx3 * dy2 - dx2 * dy3) / den : 0.0;
    const double h = den != 0.0 ? (dx1 * dy3 - dx3 * dy1) / den : 0.0;
    q.m[0][0] = x[1] - x[0] + g * x[1];
    q.m[0][1] = x[3] - x[0] + h * x[3];
    q.m[0][2] = x[0];
    q.m[1][0] = y[1] - y[0] + g * y[1];
    q.m[1][1] = y[3] - y[0] + h * y[3];
    q.m[1][2] = y[0];
    q.m[2][0] = g;
    q.m[2][1] = h;
    q.m[2][2] = 1.0;
    return q;
}
}  // namespace
'''
anchor = 'void Compositor::drawClip('
assert s.count(anchor) == 1
s = s.replace(anchor, helper + '\n' + anchor, 1)
open(p, 'w').write(s)
print('helper ok')
