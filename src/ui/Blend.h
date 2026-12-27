// How a layer mixes with what is under it. One implementation for the whole
// app: the compositor uses it for the preview and for the export, and a test can
// call it directly, so a blend mode cannot mean two different things.
#pragma once

#include "ui/Painter.h"

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace goby {

inline double lum3(double r, double g, double b) {
    return 0.3 * r + 0.59 * g + 0.11 * b;
}
inline double sat3(double r, double g, double b) {
    return std::max(r, std::max(g, b)) - std::min(r, std::min(g, b));
}
inline void clipColor(double& r, double& g, double& b) {
    double l = lum3(r, g, b);
    double n = std::min(r, std::min(g, b));
    double x = std::max(r, std::max(g, b));
    if (n < 0.0) {
        double d = l - n;
        if (d > 1e-9) {
            r = l + (r - l) * l / d;
            g = l + (g - l) * l / d;
            b = l + (b - l) * l / d;
        }
    }
    if (x > 1.0) {
        double d = x - l;
        if (d > 1e-9) {
            r = l + (r - l) * (1.0 - l) / d;
            g = l + (g - l) * (1.0 - l) / d;
            b = l + (b - l) * (1.0 - l) / d;
        }
    }
}
inline void setLum(double& r, double& g, double& b, double l) {
    double d = l - lum3(r, g, b);
    r += d;
    g += d;
    b += d;
    clipColor(r, g, b);
}
inline void setSat(double& r, double& g, double& b, double s) {
    double mx = std::max(r, std::max(g, b)), mn = std::min(r, std::min(g, b));
    if (mx - mn < 1e-9) {
        r = g = b = 0.0;
        return;
    }
    r = (r - mn) * s / (mx - mn);
    g = (g - mn) * s / (mx - mn);
    b = (b - mn) * s / (mx - mn);
}

// One blend mode per channel pair, on 0..1 values. The list is the full set the
// compositor offers: normal, add, multiply, screen, overlay, soft light, hard
// light, colour dodge, colour burn, darken, lighten, difference, exclusion, hue,
// saturation, colour and luminosity. Preview and export share this function, so
// the file cannot disagree with the picture.
inline double blendChannel(int mode, double d, double s) {
    switch (mode) {
        case 1: return std::min(1.0, d + s);                       // add
        case 2: return d * s;                                      // multiply
        case 3: return 1.0 - (1.0 - d) * (1.0 - s);                // screen
        case 4: return d < 0.5 ? 2.0 * d * s : 1.0 - 2.0 * (1.0 - d) * (1.0 - s);   // overlay
        case 5: {                                                  // soft light
            if (s <= 0.5) return d - (1.0 - 2.0 * s) * d * (1.0 - d);
            double g = d <= 0.25 ? ((16.0 * d - 12.0) * d + 4.0) * d : std::sqrt(d);
            return d + (2.0 * s - 1.0) * (g - d);
        }
        case 6: return s < 0.5 ? 2.0 * d * s : 1.0 - 2.0 * (1.0 - d) * (1.0 - s);   // hard light
        case 7: return s >= 1.0 ? 1.0 : std::min(1.0, d / (1.0 - s));               // dodge
        case 8: return s <= 0.0 ? 0.0 : 1.0 - std::min(1.0, (1.0 - d) / s);         // burn
        case 9: return std::min(d, s);                             // darken
        case 10: return std::max(d, s);                            // lighten
        case 11: return std::fabs(d - s);                          // difference
        case 12: return d + s - 2.0 * d * s;                       // exclusion
        default: return s;                                         // normal
    }
}

inline uint32_t blendPixel(uint32_t dst, uint32_t src, int a, int mode) {
    if (a <= 0) return dst;
    double dr = ((dst >> 16) & 255) / 255.0, dg = ((dst >> 8) & 255) / 255.0,
           db = (dst & 255) / 255.0;
    double sr = ((src >> 16) & 255) / 255.0, sg = ((src >> 8) & 255) / 255.0,
           sb = (src & 255) / 255.0;
    double r = sr, g = sg, b = sb;
    if (mode >= 13 && mode <= 16) {
        // The non-separable modes work on the colour as a whole.
        double rr = sr, gg = sg, bb = sb;
        switch (mode) {
            case 13: setSat(rr, gg, bb, sat3(dr, dg, db)); setLum(rr, gg, bb, lum3(dr, dg, db)); break;
            case 14: setSat(rr, gg, bb, sat3(sr, sg, sb)); setLum(rr, gg, bb, lum3(dr, dg, db)); break;
            case 15: setLum(rr, gg, bb, lum3(dr, dg, db)); break;
            default: setLum(rr, gg, bb, lum3(sr, sg, sb)); break;
        }
        r = rr;
        g = gg;
        b = bb;
    } else {
        r = blendChannel(mode, dr, sr);
        g = blendChannel(mode, dg, sg);
        b = blendChannel(mode, db, sb);
    }
    double al = a / 255.0;
    r = dr * (1.0 - al) + r * al;
    g = dg * (1.0 - al) + g * al;
    b = db * (1.0 - al) + b * al;
    return rgb((int)std::lround(std::max(0.0, std::min(1.0, r)) * 255.0),
               (int)std::lround(std::max(0.0, std::min(1.0, g)) * 255.0),
               (int)std::lround(std::max(0.0, std::min(1.0, b)) * 255.0));
}


} // namespace goby
