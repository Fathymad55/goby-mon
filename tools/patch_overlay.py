import re
p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

impl = '''
// ---- the layer's box in the picture -----------------------------------------
// The compositor places a layer with its centre at (posX, posY), its size scaled
// by `scale` and turned by `rotation`. The overlay uses the same numbers, so the
// box always sits exactly on the picture it describes.
void App::layerBox(const Clip& c, int* cx, int* cy, int* hw, int* hh, double* rotDeg) {
    const int ox = previewFrame_[0], oy = previewFrame_[1];
    const int ow = previewFrame_[2], oh = previewFrame_[3];
    double px = c.posX, py = c.posY, sc = c.scale, rot = c.rotation;
    if (!c.anim.empty()) {
        double local = currentTime() - c.start;
        const AnimKey* a = &c.anim.front();
        const AnimKey* b = &c.anim.back();
        if (local <= a->t) b = a;
        else if (local >= b->t) a = b;
        else
            for (size_t i = 0; i + 1 < c.anim.size(); ++i)
                if (local >= c.anim[i].t && local <= c.anim[i + 1].t) {
                    a = &c.anim[i];
                    b = &c.anim[i + 1];
                    break;
                }
        double span = b->t - a->t;
        double f = span > 1e-6 ? std::max(0.0, std::min(1.0, (local - a->t) / span)) : 0.0;
        px = a->posX + (b->posX - a->posX) * f;
        py = a->posY + (b->posY - a->posY) * f;
        sc = a->scale + (b->scale - a->scale) * f;
        rot = a->rotation + (b->rotation - a->rotation) * f;
    }
    *cx = ox + (int)std::lround(px * ow);
    *cy = oy + (int)std::lround(py * oh);
    *hw = std::max(4, (int)std::lround(ow * sc * 0.5));
    *hh = std::max(4, (int)std::lround(oh * sc * 0.5));
    *rotDeg = rot;
}

namespace {
// The eight handle positions around a box, in the box's own turned frame.
void boxHandlePoint(int cx, int cy, int hw, int hh, double rotDeg, int i, int* x, int* y) {
    static const double ux[8] = {-1, 0, 1, 1, 1, 0, -1, -1};
    static const double uy[8] = {-1, -1, -1, 0, 1, 1, 1, 0};
    double a = rotDeg * 3.14159265358979 / 180.0;
    double dx = ux[i] * hw, dy = uy[i] * hh;
    *x = cx + (int)std::lround(dx * std::cos(a) - dy * std::sin(a));
    *y = cy + (int)std::lround(dx * std::sin(a) + dy * std::cos(a));
}
}  // namespace

int App::hitLayerHandle(const Clip& c, int mx, int my) {
    int cx, cy, hw, hh;
    double rot;
    layerBox(c, &cx, &cy, &hw, &hh, &rot);
    const int r = 9;
    for (int i = 0; i < 8; ++i) {
        int hx, hy;
        boxHandlePoint(cx, cy, hw, hh, rot, i, &hx, &hy);
        if (std::abs(mx - hx) <= r && std::abs(my - hy) <= r) return i;
    }
    double a = rot * 3.14159265358979 / 180.0;
    int rx = cx + (int)std::lround(-(hh + 26) * std::sin(a));
    int ry = cy + (int)std::lround(-(hh + 26) * std::cos(a));
    if (std::abs(mx - rx) <= 10 && std::abs(my - ry) <= 10) return 8;
    return -1;
}

bool App::pointInLayer(const Clip& c, int mx, int my) {
    int cx, cy, hw, hh;
    double rot;
    layerBox(c, &cx, &cy, &hw, &hh, &rot);
    double a = -rot * 3.14159265358979 / 180.0;
    double dx = mx - cx, dy = my - cy;
    double lx = dx * std::cos(a) - dy * std::sin(a);
    double ly = dx * std::sin(a) + dy * std::cos(a);
    return std::abs(lx) <= hw && std::abs(ly) <= hh;
}

Clip* App::clipUnderPreviewPoint(int mx, int my) {
    for (int t = (int)model_.tracks.size() - 1; t >= 0; --t) {
        auto& clips = model_.tracks[t].clips;
        for (int i = (int)clips.size() - 1; i >= 0; --i) {
            Clip& c = clips[i];
            if (c.type == ClipType::Audio) continue;
            if (currentTime() < c.start || currentTime() > c.start + c.duration) continue;
            if (pointInLayer(c, mx, my)) {
                selTrack_ = t;
                selClip_ = i;
                return &c;
            }
        }
    }
    return nullptr;
}

void App::drawTransformOverlay(Painter& p) {
    Clip* c = selectedClip();
    if (!c || c->type == ClipType::Audio) return;
    int cx, cy, hw, hh;
    double rot;
    layerBox(*c, &cx, &cy, &hw, &hh, &rot);
    int px[8], py[8];
    for (int i = 0; i < 8; ++i) boxHandlePoint(cx, cy, hw, hh, rot, i, &px[i], &py[i]);
    const uint32_t line = rgb(0x6f, 0xb2, 0xe0);
    for (int i = 0; i < 4; ++i) {
        int a = i * 2, b = ((i + 1) * 2) % 8;
        p.line(px[a], py[a], px[b], py[b], line);
    }
    for (int i = 0; i < 8; ++i) {
        p.fillRect(px[i] - 4, py[i] - 4, 8, 8, rgb(0xf2, 0xf6, 0xfa));
        p.fillRect(px[i] - 4, py[i] - 4, 8, 1, line);
        p.fillRect(px[i] - 4, py[i] + 3, 8, 1, line);
    }
    double a = rot * 3.14159265358979 / 180.0;
    int rx = cx + (int)std::lround(-(hh + 26) * std::sin(a));
    int ry = cy + (int)std::lround(-(hh + 26) * std::cos(a));
    int tx = cx + (int)std::lround(-hh * std::sin(a));
    int ty2 = cy + (int)std::lround(-hh * std::cos(a));
    p.line(tx, ty2, rx, ry, line);
    p.fillRoundRect(rx - 5, ry - 5, 10, 10, 5, rgb(0xf2, 0xf6, 0xfa));
}

void App::zoomPreview(double factor, int aroundX, int aroundY) {'''

anchor = "void App::zoomPreview(double factor, int aroundX, int aroundY) {"
assert s.count(anchor) == 1
s = s.replace(anchor, impl, 1)
open(p, 'w').write(s)
print('impl ok')
