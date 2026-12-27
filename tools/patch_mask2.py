p = 'src/core/Model.cpp'
s = open(p, encoding='utf-8').read()
anchor = 'std::string TimelineModel::newClipId(const std::string& prefix) const {'
assert anchor in s

impl = r'''namespace {

double clamp01(double v) { return v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v); }

// Distance from a point to a segment, in frame fractions.
double distToSegment(double px, double py, double ax, double ay, double bx, double by) {
    double vx = bx - ax, vy = by - ay;
    double wx = px - ax, wy = py - ay;
    double len2 = vx * vx + vy * vy;
    double t = len2 > 1e-12 ? (wx * vx + wy * vy) / len2 : 0.0;
    t = clamp01(t);
    double cx = ax + vx * t, cy = ay + vy * t;
    return std::sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
}

} // namespace

MaskKey maskAt(const Mask& m, double local) {
    MaskKey k;
    k.x = m.x + m.w * 0.5;
    k.y = m.y + m.h * 0.5;
    k.scale = 1.0;
    k.rotation = 0.0;
    if (m.keys.empty()) return k;
    const MaskKey* a = &m.keys.front();
    const MaskKey* b = &m.keys.back();
    if (local <= a->t) {
        b = a;
    } else if (local >= b->t) {
        a = b;
    } else {
        for (size_t i = 0; i + 1 < m.keys.size(); ++i)
            if (local >= m.keys[i].t && local <= m.keys[i + 1].t) {
                a = &m.keys[i];
                b = &m.keys[i + 1];
                break;
            }
    }
    double span = b->t - a->t;
    double f = span > 1e-6 ? (local - a->t) / span : 0.0;
    f = clamp01(f);
    k.t = local;
    k.x = a->x + (b->x - a->x) * f;
    k.y = a->y + (b->y - a->y) * f;
    k.scale = a->scale + (b->scale - a->scale) * f;
    k.rotation = a->rotation + (b->rotation - a->rotation) * f;
    if (k.scale < 0.01) k.scale = 0.01;
    return k;
}

double maskCoverage(const Mask& m, double x, double y, double local) {
    if (!m.active()) return 1.0;
    MaskKey k = maskAt(m, local);
    double cx0 = m.x + m.w * 0.5, cy0 = m.y + m.h * 0.5;
    // The key says where the shape's centre is; the shape itself is written in
    // its own coordinates, so the sample point is turned back into them.
    double dx = x - k.x, dy = y - k.y;
    double ang = -k.rotation * 3.14159265358979 / 180.0;
    double ca = std::cos(ang), sa = std::sin(ang);
    double rx = dx * ca - dy * sa;
    double ry = dx * sa + dy * ca;
    double px = cx0 + rx / k.scale;
    double py = cy0 + ry / k.scale;

    double cov = 0.0;
    if (m.shape == MaskShape::Rect) {
        double d = std::min(std::min(px - m.x, m.x + m.w - px),
                            std::min(py - m.y, m.y + m.h - py));
        cov = m.feather > 1e-6 ? clamp01(d / m.feather) : (d >= 0.0 ? 1.0 : 0.0);
    } else if (m.shape == MaskShape::Ellipse) {
        double rx2 = std::max(1e-6, m.w * 0.5), ry2 = std::max(1e-6, m.h * 0.5);
        double u = (px - cx0) / rx2, v = (py - cy0) / ry2;
        double r = std::sqrt(u * u + v * v);
        double edge = (1.0 - r) * std::min(rx2, ry2);
        cov = m.feather > 1e-6 ? clamp01(edge / m.feather) : (edge >= 0.0 ? 1.0 : 0.0);
    } else if (m.shape == MaskShape::Polygon) {
        size_t n = m.points.size();
        if (n >= 3) {
            bool inside = false;
            double best = 1e9;
            for (size_t i = 0, j = n - 1; i < n; j = i++) {
                double xi = m.points[i].x, yi = m.points[i].y;
                double xj = m.points[j].x, yj = m.points[j].y;
                if (((yi > py) != (yj > py)) &&
                    (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi))
                    inside = !inside;
                best = std::min(best, distToSegment(px, py, xi, yi, xj, yj));
            }
            double edge = inside ? best : -best;
            cov = m.feather > 1e-6 ? clamp01(edge / m.feather) : (inside ? 1.0 : 0.0);
        }
    }
    if (m.invert) cov = 1.0 - cov;
    return clamp01(cov * clamp01(m.opacity));
}

'''
s = s.replace(anchor, impl + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
