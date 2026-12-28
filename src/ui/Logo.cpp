#include "ui/Logo.h"

#include "ui/Painter.h"

#include <algorithm>
#include <cmath>

namespace goby {
namespace {

uint32_t mix(uint32_t a, uint32_t b, double t) {
    t = t < 0.0 ? 0.0 : (t > 1.0 ? 1.0 : t);
    int ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    int br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return ((uint32_t)(ar + (br - ar) * t) << 16) | ((uint32_t)(ag + (bg - ag) * t) << 8) |
           (uint32_t)(ab + (bb - ab) * t);
}

uint32_t shade(uint32_t c, double f) {  // f > 1 lightens toward white, < 1 darkens
    if (f >= 1.0) return mix(c, 0xffffffu, std::min(1.0, f - 1.0));
    return mix(c, 0x000000u, std::min(1.0, 1.0 - f));
}

// A soft ellipse drawn row by row, with alpha. Used for the contact shadow,
// which sits under the mark and stops at its edge instead of spreading out.
void softEllipse(Painter& p, int cx, int cy, int rx, int ry, int alpha) {
    if (rx <= 0 || ry <= 0) return;
    for (int y = -ry; y <= ry; ++y) {
        double t = (double)y / ry;
        int w = (int)std::lround(rx * std::sqrt(std::max(0.0, 1.0 - t * t)));
        if (w > 0) p.fillRectAlpha(cx - w, cy + y, 2 * w, 1, 0x000000, alpha);
    }
}

void contactShadow(Painter& p, int cx, int cy, int rx, int ry, int strength) {
    softEllipse(p, cx, cy + ry / 2, rx, ry, strength * 3 / 5);
    softEllipse(p, cx, cy, rx * 4 / 5, ry * 3 / 5, strength * 4 / 5);
}

// A vertical gradient inside a rectangle, one row at a time: the top catches the
// light and the bottom falls into shade.
void vgrad(Painter& p, int x, int y, int w, int h, uint32_t top, uint32_t bottom) {
    for (int i = 0; i < h; ++i)
        p.fillRect(x, y + i, w, 1, mix(top, bottom, (double)i / std::max(1, h - 1)));
}

}  // namespace

void drawLogoMark(Painter& p, int x, int y, int size, int variant) {
    const uint32_t base = 0x2f6fb8u;      // the accent the program already uses
    const int depth = std::max(2, size / 14);

    if (variant == 2) {
        // The mark the program used before: one flat rounded tile and a play
        // triangle. Kept so the before/after is honest.
        p.fillRoundRect(x, y, size, size, size / 6, base);
        int t = size / 3;
        p.fillTriangle(x + size / 2 - t / 3, y + size / 2 - t / 2,
                       x + size / 2 - t / 3, y + size / 2 + t / 2,
                       x + size / 2 + t / 2, y + size / 2, 0xffffffu);
        return;
    }

    contactShadow(p, x + size / 2, y + size - depth / 2, size / 2 - 1, size / 8, 70);

    if (variant == 1) {
        // Round badge: the extrusion is a stack of circles stepping down and
        // back, so the rim reads as a solid edge rather than a line.
        int cx = x + size / 2, cy = y + size / 2 - depth;
        int r = size / 2 - 1;
        for (int i = depth; i > 0; --i)
            p.fillEllipse(cx, cy + i, r, r, shade(base, 0.55 - 0.02 * i));
        p.fillEllipse(cx, cy, r, r, base);
        // Light from the top left: a bright arc there, a dark one opposite.
        for (int i = 0; i < std::max(1, size / 32); ++i)
            p.fillEllipse(cx - i / 2, cy - i / 2, r - i, r - i, mix(base, 0xffffffu, 0.22 - i * 0.05));
        p.fillEllipse(cx, cy + 1, r - std::max(1, size / 32), r - std::max(1, size / 32),
                      mix(base, 0x000000u, 0.18));
        p.textCentered("GM", cx, cy - size / 8, std::max(8, size / 3), 0xf2f6fbu, true);
        return;
    }

    // The tile: extruded body, lit face, bevelled edge.
    int tile = size - depth;
    for (int i = depth; i > 0; --i)
        p.fillRoundRect(x, y + i, tile, tile, std::max(3, size / 6),
                        shade(base, 0.5 - 0.015 * i));
    // Face with the light falling from the top left.
    int r = std::max(3, size / 6);
    p.fillRoundRect(x, y, tile, tile, r, base);
    for (int i = 0; i < tile; ++i) {
        double t = (double)i / std::max(1, tile - 1);
        double f = 1.16 - 0.34 * t;                 // bright top, darker bottom
        int inset = (i < r) ? (int)std::lround((r - std::sqrt(std::max(0.0, (double)r * r - (r - i) * (r - i))))) : 0;
        p.fillRect(x + inset, y + i, tile - 2 * inset, 1, shade(base, f));
    }
    // Bevel: a rim that follows the rounded corners. It is light all round and
    // darker along the bottom and right, which is how a raised edge reads under
    // one light from the top left.
    int b = std::max(1, size / 24);
    p.fillRoundRect(x + b, y + b, tile - 2 * b, tile - 2 * b, std::max(2, r - b),
                    mix(base, 0xffffffu, 0.34));
    p.fillRoundRect(x + 2 * b, y + 2 * b, tile - 4 * b, tile - 4 * b, std::max(2, r - 2 * b),
                    base);
    p.fillRect(x + r, y + tile - 2 * b, tile - 2 * r, b, mix(base, 0x000000u, 0.30));
    p.fillRect(x + tile - 2 * b, y + r, b, tile - 2 * r, mix(base, 0x000000u, 0.22));

    // The monogram in relief: a dark edge below and right, a light edge above
    // and left, then the face colour on top. No blur anywhere.
    int px = std::max(10, size / 3);
    int tx = x + tile / 2, ty = y + tile / 2 - px / 2;
    p.textCentered("GM", tx + 1, ty + 1, px, mix(base, 0x000000u, 0.40), true);
    p.textCentered("GM", tx - 1, ty - 1, px, mix(base, 0xffffffu, 0.45), true);
    p.textCentered("GM", tx, ty, px, 0xf4f8ffu, true);
}

void drawLogoSample(Painter& p, int w, int h) {
    p.fillRect(0, 0, w, h, 0x1b1f25u);
    p.textCentered("الشكل الحالى", w / 4, 40, 13, 0x9aa4b2u, true);
    p.textCentered("الشكل المقترح ١", w / 2, 40, 13, 0x9aa4b2u, true);
    p.textCentered("الشكل المقترح ٢", 3 * w / 4, 40, 13, 0x9aa4b2u, true);
    int size = std::min(w / 5, h / 3);
    int cy = h / 2 - size / 2;
    drawLogoMark(p, w / 4 - size / 2, cy, size, 2);
    drawLogoMark(p, w / 2 - size / 2, cy, size, 0);
    drawLogoMark(p, 3 * w / 4 - size / 2, cy, size, 1);
    // The same two marks small, at the size the header uses, because a mark that
    // only works large is not a mark.
    int small = 22;
    int sy = cy + size + 40;
    p.textCentered("بمقاس الهيدر", w / 2, sy - 26, 11, 0x6d7887u);
    drawLogoMark(p, w / 4 - small / 2, sy, small, 2);
    drawLogoMark(p, w / 2 - small / 2, sy, small, 0);
    drawLogoMark(p, 3 * w / 4 - small / 2, sy, small, 1);
}

}  // namespace goby
