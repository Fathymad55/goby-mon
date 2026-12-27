#include "ui/ColorPicker.h"

#include "ui/Painter.h"

#include <algorithm>
#include <cmath>

namespace goby {
namespace {

inline double clamp01(double v) { return v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v); }

} // namespace

Hsv rgbToHsv(uint32_t c) {
    double r = ((c >> 16) & 255) / 255.0, g = ((c >> 8) & 255) / 255.0, b = (c & 255) / 255.0;
    double mx = std::max(r, std::max(g, b)), mn = std::min(r, std::min(g, b));
    Hsv out;
    out.v = mx;
    out.s = mx <= 0.0 ? 0.0 : (mx - mn) / mx;
    double d = mx - mn;
    if (d <= 1e-9) {
        out.h = 0.0;
    } else if (mx == r) {
        out.h = std::fmod((g - b) / d, 6.0) / 6.0;
    } else if (mx == g) {
        out.h = ((b - r) / d + 2.0) / 6.0;
    } else {
        out.h = ((r - g) / d + 4.0) / 6.0;
    }
    if (out.h < 0.0) out.h += 1.0;
    return out;
}

uint32_t hsvToRgb(Hsv c) {
    double h = clamp01(c.h), s = clamp01(c.s), v = clamp01(c.v);
    double hh = h * 6.0;
    int i = (int)std::floor(hh);
    double f = hh - i;
    double p = v * (1.0 - s), q = v * (1.0 - s * f), t = v * (1.0 - s * (1.0 - f));
    double r = v, g = t, b = p;
    switch (i % 6) {
        case 0: r = v; g = t; b = p; break;
        case 1: r = q; g = v; b = p; break;
        case 2: r = p; g = v; b = t; break;
        case 3: r = p; g = q; b = v; break;
        case 4: r = t; g = p; b = v; break;
        default: r = v; g = p; b = q; break;
    }
    return rgb((int)std::lround(r * 255.0), (int)std::lround(g * 255.0), (int)std::lround(b * 255.0));
}

bool ColorPickerRects::inside(int x, int y) const {
    bool inHue = x >= hueX && x < hueX + hueW && y >= hueY && y < hueY + hueH;
    bool inSv = x >= svX && x < svX + svW && y >= svY && y < svY + svH;
    return inHue || inSv;
}

ColorPickerRects drawColorPicker(Painter& p, int x, int y, int w, int h, uint32_t color) {
    ColorPickerRects r;
    int gap = 8;
    int strip = std::max(12, w / 9);
    r.svX = x;
    r.svY = y;
    r.svW = std::max(20, w - strip - gap);
    r.svH = std::max(20, h);
    r.hueX = r.svX + r.svW + gap;
    r.hueY = y;
    r.hueW = strip;
    r.hueH = r.svH;

    Hsv hsv = rgbToHsv(color);
    // Saturation across, value down: the square is drawn from the pure hue.
    for (int yy = 0; yy < r.svH; ++yy) {
        double v = 1.0 - (double)yy / std::max(1, r.svH - 1);
        for (int xx = 0; xx < r.svW; ++xx) {
            double s = (double)xx / std::max(1, r.svW - 1);
            Hsv c;
            c.h = hsv.h;
            c.s = s;
            c.v = v;
            p.fillRect(r.svX + xx, r.svY + yy, 1, 1, hsvToRgb(c));
        }
    }
    // The hue strip, one row per hue step.
    for (int yy = 0; yy < r.hueH; ++yy) {
        Hsv c;
        c.h = (double)yy / std::max(1, r.hueH - 1);
        c.s = 1.0;
        c.v = 1.0;
        p.fillRect(r.hueX, r.hueY + yy, r.hueW, 1, hsvToRgb(c));
    }
    // The current colour's marker on both parts.
    int mx = r.svX + (int)std::lround(hsv.s * (r.svW - 1));
    int my = r.svY + (int)std::lround((1.0 - hsv.v) * (r.svH - 1));
    p.strokeRect(mx - 3, my - 3, 7, 7, 0x00ffffff, 1);
    p.strokeRect(mx - 4, my - 4, 9, 9, 0x00000000, 1);
    int hy = r.hueY + (int)std::lround(hsv.h * (r.hueH - 1));
    p.fillRect(r.hueX - 1, hy - 1, r.hueW + 2, 3, 0x00ffffff);
    return r;
}

uint32_t colorPickedAt(const ColorPickerRects& r, uint32_t color, int x, int y) {
    Hsv hsv = rgbToHsv(color);
    if (x >= r.hueX && x < r.hueX + r.hueW && y >= r.hueY && y < r.hueY + r.hueH) {
        hsv.h = clamp01((double)(y - r.hueY) / std::max(1, r.hueH - 1));
        // A grey has no hue to keep, so picking one from grey gives that hue at
        // full strength: picking red from grey and getting dark red reads as broken.
        if (hsv.s < 0.1) {
            hsv.s = 1.0;
            hsv.v = 1.0;
        }
        return hsvToRgb(hsv);
    }
    if (x >= r.svX && x < r.svX + r.svW && y >= r.svY && y < r.svY + r.svH) {
        hsv.s = clamp01((double)(x - r.svX) / std::max(1, r.svW - 1));
        hsv.v = 1.0 - clamp01((double)(y - r.svY) / std::max(1, r.svH - 1));
        return hsvToRgb(hsv);
    }
    return color;
}

} // namespace goby
