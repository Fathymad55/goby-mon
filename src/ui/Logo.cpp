#include "ui/Logo.h"

#include "ui/Painter.h"

#include <algorithm>
#include <cmath>
#include <vector>

namespace goby {
namespace {

uint32_t mix(uint32_t a, uint32_t b, double t) {
    t = t < 0.0 ? 0.0 : (t > 1.0 ? 1.0 : t);
    int ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    int br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return ((uint32_t)(ar + (br - ar) * t) << 16) | ((uint32_t)(ag + (bg - ag) * t) << 8) |
           (uint32_t)(ab + (bb - ab) * t);
}

uint32_t shade(uint32_t c, double f) {
    if (f >= 1.0) return mix(c, 0xffffffu, std::min(1.0, f - 1.0));
    return mix(c, 0x000000u, std::min(1.0, 1.0 - f));
}

// One colour per pixel of the mark, built once per size: the extrusion, the lit
// face and the bevel. No blur, so the edge stays an edge.
struct Relief {
    int w = 0, h = 0;
    std::vector<unsigned char> mask;     // 1 where a letter is
    std::vector<unsigned char> cover;    // how much of the pixel the letter covers
    std::vector<int> edgeDist;           // 0 on the outline, growing inward
};

void buildRelief(Relief& r, int w, int h) {
    r.w = w;
    r.h = h;
    r.edgeDist.assign((size_t)w * h, 99);
    // Two passes of a simple distance transform: enough to know how far a pixel
    // is from the outline, which is what the bevel needs.
    for (int y = 0; y < h; ++y)
        for (int x = 0; x < w; ++x) {
            size_t i = (size_t)y * w + x;
            if (!r.mask[i]) continue;
            bool border = x == 0 || y == 0 || x == w - 1 || y == h - 1 ||
                          !r.mask[i - 1] || !r.mask[i + 1] ||
                          !r.mask[i - w] || !r.mask[i + w];
            r.edgeDist[i] = border ? 0 : 99;
        }
    for (int pass = 1; pass < 6; ++pass)
        for (int y = 1; y < h - 1; ++y)
            for (int x = 1; x < w - 1; ++x) {
                size_t i = (size_t)y * w + x;
                if (!r.mask[i]) continue;
                int best = r.edgeDist[i];
                best = std::min(best, r.edgeDist[i - 1] + 1);
                best = std::min(best, r.edgeDist[i + 1] + 1);
                best = std::min(best, r.edgeDist[i - w] + 1);
                best = std::min(best, r.edgeDist[i + w] + 1);
                r.edgeDist[i] = best;
            }
}

}  // namespace

void drawLogoMark(Painter& p, const Font& font, TextShaper& shaper, int x, int y, int size) {
    const uint32_t base = 0x3f7fd0u;      // the accent the interface already uses
    // The depth is the same at every size, by request: the letters keep their
    // side and their bevel even at 22px. The room for it comes from the spacing
    // between the letters rather than from flattening the mark.
    const int depth = std::max(2, size / 14);
    const int bevelPx = std::max(1, size / 24);

    // The letters, drawn once into a scratch mask at the requested size.
    int bw = (int)std::lround(size * 1.24), bh = (int)std::lround(size * 1.12);
    std::vector<uint32_t> buf((size_t)bw * bh, 0x00000000u);
    {
        Painter bp(buf.data(), bw, bh);
        bp.setFont(const_cast<Font*>(&font));
        bp.setShaper(&shaper);
        int px = std::max(8, (int)std::lround(size * 0.70));
        // Centre the word on its own box rather than on the font's line box, so
        // the mark is optically centred at every size.
        // The two letters are placed separately: the gap between them is the
        // room the depth needs at small sizes, so the mark never has to flatten.
        int wG = bp.textWidth("G", px, true);
        int wM = bp.textWidth("M", px, true);
        int gap = std::max(1, size / 10);
        int total = wG + gap + wM;
        int left = (bw - total) / 2;
        int ty = (bh - px) / 2 + px / 10;
        bp.text("G", left, ty, px, 0xffffffffu, true);
        bp.text("M", left + wG + gap, ty, px, 0xffffffffu, true);
    }
    Relief rel;
    rel.mask.assign((size_t)bw * bh, 0);
    // The painter blends into the colour channels and leaves the alpha byte
    // alone, so the shape is read from the colour, not from the alpha.
    rel.cover.assign(buf.size(), 0);
    for (size_t i = 0; i < buf.size(); ++i) {
        unsigned char c = (unsigned char)((buf[i] >> 16) & 255);   // white text: red is coverage
        rel.cover[i] = c;
        rel.mask[i] = c > 24 ? 1 : 0;
    }
    buildRelief(rel, bw, bh);

    // The shadow: a dark navy at partial opacity, a short way under the letters.
    // It reads as the contact shadow a solid object casts, not as a black drop.
    const uint32_t shadowColor = 0x0d1a2bu;
    int so = std::max(1, depth / 2);
    for (int sy = 0; sy < bh; ++sy)
        for (int sx = 0; sx < bw; ++sx) {
            unsigned char c = rel.cover[(size_t)sy * bw + sx];
            if (c < 8) continue;
            int a = (int)(c * 0.34);                 // about a third opacity at the core
            p.blendPixel(x + sx + so, y + sy + so + 1, shadowColor, a);
        }

    // The extrusion: the mask stepped back and down, darkening as it goes, which
    // is what gives the letters a solid side. At header size there is no room for
    // a side, so the depth is one dark edge along the bottom instead.
    for (int d = depth; d >= 1; --d) {
        uint32_t side = shade(base, 0.58 + 0.03 * (depth - d));   // the side, lit from the top
        for (int sy = 0; sy < bh; ++sy)
            for (int sx = 0; sx < bw; ++sx)
                if (rel.mask[(size_t)sy * bw + sx])
                    p.blendPixel(x + sx, y + sy + d, side, rel.cover[(size_t)sy * bw + sx]);
    }

    // The face: lit from the top left. The bevel is the first two pixels inside
    // the outline, bright where the light lands and dark opposite it.
    for (int sy = 0; sy < bh; ++sy) {
        for (int sx = 0; sx < bw; ++sx) {
            size_t i = (size_t)sy * bw + sx;
            if (!rel.mask[i]) continue;
            double vertical = (double)sy / std::max(1, bh - 1);   // 0 top, 1 bottom
            double f = 1.45 - 0.66 * vertical;                    // the lit face
            int d = rel.edgeDist[i];
            if (d < bevelPx) {
                // Which side of the letter this pixel is on decides whether the
                // bevel catches the light or falls into shade.
                bool lit = (sy > 0 && !rel.mask[i - bw]) || (sx > 0 && !rel.mask[i - 1]);
                bool dark = (sy < bh - 1 && !rel.mask[i + bw]) || (sx < bw - 1 && !rel.mask[i + 1]);
                if (lit) f += 0.60 - 0.15 * d;
                else if (dark) f -= 0.45 - 0.12 * d;
            }
            p.blendPixel(x + sx, y + sy, shade(base, f), rel.cover[i]);
        }
    }
}

void drawLogoSample(Painter& p, const Font& font, TextShaper& shaper, int w, int h) {
    // A neutral backdrop so the mark is judged on its own; the mark itself is
    // drawn with no plate behind it.
    p.fillRect(0, 0, w, h, 0x1b1f25u);
    int big = std::min(w / 4, h / 3);
    drawLogoMark(p, font, shaper, w / 2 - big / 2, 120, big);

    // The same mark at the size the header uses, and at 32, because a mark that
    // only works large is not a mark.
    int sy = 120 + big + 70;
    p.textCentered("بمقاس الهيدر 22px", w / 2 - 90, sy - 26, 11, 0x6d7887u);
    drawLogoMark(p, font, shaper, w / 2 - 90 - 11, sy, 22);
    p.textCentered("32px", w / 2 + 60, sy - 26, 11, 0x6d7887u);
    drawLogoMark(p, font, shaper, w / 2 + 60 - 16, sy - 4, 32);

    // And on a light backdrop, because a mark has to survive both.
    p.fillRect(w / 2 - 180, sy + 60, 360, 90, 0xe8edf3u);
    drawLogoMark(p, font, shaper, w / 2 - 11, sy + 94, 22);
    drawLogoMark(p, font, shaper, w / 2 + 40, sy + 89, 32);
}

}  // namespace goby
