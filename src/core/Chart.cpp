// The chart renderer. One function draws a chart: the tool panel calls it for
// its preview, the compositor calls it for the program monitor, and the exporter
// gets the picture through the compositor, so there is no second implementation
// to drift. It paints into the painter's own buffer, which lets it honour the
// painter's layer mode (alpha per pixel) instead of only solid rectangles.
#include "core/Chart.h"

#include "ui/Painter.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

namespace goby {
namespace {

const uint32_t kPalettes[6][8] = {
    // Eftekasat: the warm coral and teal of the brand.
    {0x00e4573d, 0x00f2a03d, 0x003aa6a0, 0x002e6f8e, 0x008e5aa8, 0x00c9d6df, 0x00e8c15a, 0x005c6b73},
    // Cool.
    {0x004c8bf5, 0x0034c3a0, 0x008a7bf0, 0x00f2c14e, 0x00e2607a, 0x004fb3d9, 0x00a0b3c4, 0x006e7b8b},
    // Monochrome.
    {0x00ffffff, 0x00d9dee4, 0x00b4bcc6, 0x008e98a5, 0x006b7582, 0x004c5560, 0x00333a44, 0x001e242b},
    // Neon.
    {0x0000e5a0, 0x0000c2ff, 0x007c5cff, 0x00ff4d8d, 0x00ffcc00, 0x0000ffc8, 0x00ff7a00, 0x00b0ff3d},
    // Earth.
    {0x00c97b4a, 0x00a9714b, 0x008c6b4f, 0x00d9a05b, 0x006e8b5b, 0x004f6b57, 0x00e0c9a6, 0x009c8b7a},
    // Pastel.
    {0x00f7b7c3, 0x00fbd8a0, 0x00a8d8c8, 0x00b7c9f2, 0x00d8b7f2, 0x00f2d7b7, 0x00c7e0a8, 0x00e8d8f7},
};
const char* kPaletteAr[6] = {"افتكاسات", "بارد", "رمادى", "نيون", "ترابى", "باستيل"};
const char* kPaletteEn[6] = {"Eftekasat", "Cool", "Mono", "Neon", "Earth", "Pastel"};

const double kPi = 3.14159265358979323846;

inline int clampi(int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

inline double luminance(uint32_t c) {
    return (0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255)) / 255.0;
}

// The pixel writer. It is the only place that touches the buffer, so layer mode
// (the compositor's scratch layer, where the top byte is coverage) is handled
// once instead of in every shape.
struct Ink {
    uint32_t* buf;
    int w, h;
    bool layer;

    explicit Ink(Painter& p)
        : buf(p.buffer()), w(p.width()), h(p.height()), layer(p.layerMode()) {}

    void px(int x, int y, uint32_t color, int cov) {
        if (cov <= 0 || x < 0 || y < 0 || x >= w || y >= h) return;
        uint32_t& d = buf[(size_t)y * w + x];
        if (layer) {
            int existing = (int)(d >> 24);
            d = withAlpha(blend(d, color, cov), std::max(existing, cov));
        } else {
            d = blend(d, color, cov);
        }
    }

    void rect(int x, int y, int rw, int rh, uint32_t color, int cov = 255) {
        if (rw <= 0 || rh <= 0) return;
        int x0 = std::max(0, x), y0 = std::max(0, y);
        int x1 = std::min(w, x + rw), y1 = std::min(h, y + rh);
        for (int yy = y0; yy < y1; ++yy)
            for (int xx = x0; xx < x1; ++xx) px(xx, yy, color, cov);
    }

    void hline(int x0, int x1, int y, uint32_t color, int cov = 255) {
        if (y < 0 || y >= h) return;
        for (int x = std::max(0, x0); x < std::min(w, x1); ++x) px(x, y, color, cov);
    }

    // Anti-aliased disc: each pixel is tested at four sub-points and gets the
    // coverage it earned, so a curved edge does not come out as stairs.
    void discAA(double cx, double cy, double r, uint32_t color, int cov = 255) {
        if (r <= 0.0) return;
        int x0 = (int)std::floor(cx - r), x1 = (int)std::ceil(cx + r);
        int y0 = (int)std::floor(cy - r), y1 = (int)std::ceil(cy + r);
        const double off = 0.25;
        const double sx[4] = {-off, off, -off, off};
        const double sy[4] = {-off, -off, off, off};
        for (int y = y0; y <= y1; ++y)
            for (int x = x0; x <= x1; ++x) {
                int inside = 0;
                for (int k = 0; k < 4; ++k) {
                    double dx = x + 0.5 + sx[k] - cx, dy = y + 0.5 + sy[k] - cy;
                    if (dx * dx + dy * dy <= r * r) ++inside;
                }
                if (inside) px(x, y, color, cov * inside / 4);
            }
    }

    // A rectangle with fractional edges: the border pixels get the part of
    // themselves the rectangle actually covers.
    void rectAA(double x0, double y0, double x1, double y1, uint32_t color, int cov = 255) {
        if (x1 <= x0 || y1 <= y0) return;
        int ix0 = (int)std::floor(x0), ix1 = (int)std::ceil(x1);
        int iy0 = (int)std::floor(y0), iy1 = (int)std::ceil(y1);
        for (int y = iy0; y < iy1; ++y) {
            double oy = std::min(y1, y + 1.0) - std::max(y0, (double)y);
            if (oy <= 0.0) continue;
            for (int x = ix0; x < ix1; ++x) {
                double ox = std::min(x1, x + 1.0) - std::max(x0, (double)x);
                if (ox <= 0.0) continue;
                int c = (int)std::lround(ox * oy * 255.0);
                if (c > 0) px(x, y, color, cov * c / 255);
            }
        }
    }

    // A pie slice between two angles, in radians, measured from the positive x
    // axis going clockwise (screen y grows downwards). An inner radius above
    // zero leaves the donut's hole open.
    void wedge(double cx, double cy, double r0, double r1, double a0, double a1,
               uint32_t color, int cov) {
        if (r1 <= 0.0) return;
        int ri = (int)std::ceil(r1);
        int x0 = std::max(0, (int)std::floor(cx - ri)), x1 = std::min(w - 1, (int)std::ceil(cx + ri));
        int y0 = std::max(0, (int)std::floor(cy - ri)), y1 = std::min(h - 1, (int)std::ceil(cy + ri));
        const double off = 0.25;
        const double sx[4] = {-off, off, -off, off};
        const double sy[4] = {-off, -off, off, off};
        for (int y = y0; y <= y1; ++y) {
            for (int x = x0; x <= x1; ++x) {
                int inside = 0;
                for (int k = 0; k < 4; ++k) {
                    double dx = x + 0.5 + sx[k] - cx, dy = y + 0.5 + sy[k] - cy;
                    double d = std::sqrt(dx * dx + dy * dy);
                    if (d < r0 || d > r1) continue;
                    if (!angleInside(std::atan2(dy, dx), a0, a1)) continue;
                    ++inside;
                }
                if (inside) px(x, y, color, cov * inside / 4);
            }
        }
    }

    // Clockwise from a0 to a1, both radians; a1 may be less than a0.
    static bool angleInside(double a, double a0, double a1) {
        auto norm = [](double v) {
            while (v < 0) v += 2 * kPi;
            while (v >= 2 * kPi) v -= 2 * kPi;
            return v;
        };
        double s = norm(a0), e = norm(a1), v = norm(a);
        double span = norm(e - s);
        double off = norm(v - s);
        return off <= span;
    }

    void thickLine(int x0, int y0, int x1, int y1, uint32_t color, int thickness, int cov = 255) {
        double len = std::hypot((double)(x1 - x0), (double)(y1 - y0));
        int steps = std::max(1, (int)(len * 2));
        double r = std::max(0.5, thickness / 2.0);
        for (int i = 0; i <= steps; ++i) {
            double f = (double)i / steps;
            discAA(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, r, color, cov);
        }
    }
};

// One layout, used by the renderer, by hit testing and by the panel's drag: the
// three can never disagree about where a bar is.
struct Layout {
    int pad = 0, lp = 12, vp = 12, titleH = 0, labelBand = 0;
    int plotX = 0, plotY = 0, plotW = 0, plotH = 0, baseline = 0;
    int legendX = 0, legendW = 0;
    int axisW = 0;                 // room for the numbers on the value axis
    int slot = 0, bw = 0;          // columns
    int rowH = 0, barH = 0, labelW = 0, barSpace = 0, barX = 0;  // horizontal bars
    int cx = 0, cy = 0, r = 0;     // pie and donut
    double scale = 1.0;
};

Layout computeLayout(const Chart& c, int x, int y, int w, int h) {
    Layout L;
    double s = (double)h / 560.0;
    L.scale = s;
    L.lp = clampi((int)std::lround(c.labelPx * s), 8, 400);
    L.vp = clampi((int)std::lround(c.valuePx * s), 8, 400);
    L.pad = std::max(4, (int)std::lround(h * 0.055));
    L.titleH = c.title.empty() ? 0 : (int)std::lround(L.lp * 1.9);
    L.labelBand = L.lp + std::max(4, (int)std::lround(10 * s));

    L.plotX = x + L.pad;
    L.plotY = y + L.pad + L.titleH;
    L.plotW = std::max(10, w - 2 * L.pad);
    L.plotH = std::max(10, h - 2 * L.pad - L.titleH);
    L.baseline = L.plotY + L.plotH;

    // A value axis needs its own strip: numbers on the left for a left-to-right
    // chart, on the right when the chart reads right to left.
    if (c.showGrid && (c.type == ChartType::Column || c.type == ChartType::Bar ||
                       c.type == ChartType::Line || c.type == ChartType::Area)) {
        int widest = 0;
        double maxV0 = 0.0;
        for (const auto& r : c.rows) maxV0 = std::max(maxV0, r.value);
        for (int k = 0; k <= 4; ++k) {
            std::string txt = formatValue(maxV0 * k / 4.0, c.decimals);
            widest = std::max(widest, (int)std::lround((double)L.lp * 0.62 * (double)txt.size()));
        }
        L.axisW = std::min(L.plotW / 3, widest + (int)std::lround(10 * s));
        L.plotW = std::max(10, L.plotW - L.axisW);
        if (!c.rtl) L.plotX = x + L.pad + L.axisW;
    }

    int n = std::max(1, (int)c.rows.size());
    L.slot = std::max(4, L.plotW / n);
    L.bw = std::max(3, (int)std::lround(L.slot * 0.62));

    if (c.type == ChartType::Column) {
        L.plotH = std::max(10, L.plotH - L.labelBand);
        L.baseline = L.plotY + L.plotH;
    }
    if (c.type == ChartType::Bar) {
        L.rowH = std::max(4, L.plotH / n);
        L.barH = std::max(3, (int)std::lround(L.rowH * 0.58));
    }
    if (c.type == ChartType::Pie || c.type == ChartType::Donut) {
        L.legendW = c.showValues ? (int)std::lround(w * 0.34) : 0;
        int pieW = L.plotW - L.legendW;
        L.r = (int)(std::min(pieW, L.plotH) * 0.46);
        L.cx = L.plotX + pieW / 2;
        L.cy = L.plotY + L.plotH / 2;
        L.legendX = L.plotX + pieW + (int)std::lround(8 * s);
    }
    return L;
}

} // namespace

// A label that does not fit is wrapped at a space onto a second line instead of
// being cut: an Arabic label cut in the middle reads as a mistake.
std::vector<std::string> wrapLabel(Painter& p, const std::string& text, int px, int maxW) {
    std::vector<std::string> out;
    if (maxW <= 4 || text.empty()) {
        out.push_back(text);
        return out;
    }
    if (p.textWidth(text, px) <= maxW) {
        out.push_back(text);
        return out;
    }
    size_t best = std::string::npos;
    int bestW = 0;
    for (size_t i = 0; i < text.size(); ++i) {
        if (text[i] != ' ') continue;
        std::string head = text.substr(0, i);
        int w = p.textWidth(head, px);
        if (w <= maxW && (best == std::string::npos || w > bestW)) {
            best = i;
            bestW = w;
        }
    }
    if (best == std::string::npos) {
        out.push_back(p.fitText(text, px, maxW));
        return out;
    }
    out.push_back(text.substr(0, best));
    out.push_back(p.fitText(text.substr(best + 1), px, maxW));
    return out;
}

// ------------------------------------------------------------------ palettes

int paletteCount() { return 6; }
const char* paletteNameAr(int i) { return kPaletteAr[clampi(i, 0, 5)]; }
const char* paletteNameEn(int i) { return kPaletteEn[clampi(i, 0, 5)]; }

uint32_t paletteColor(int palette, int index) {
    int p = clampi(palette, 0, 5);
    int i = ((index % 8) + 8) % 8;
    return kPalettes[p][i];
}

uint32_t rowColor(const Chart& c, int row) {
    if (row < 0 || row >= (int)c.rows.size()) return paletteColor(c.palette, 0);
    if (c.rows[row].color != 0) return c.rows[row].color & 0x00ffffffu;
    return paletteColor(c.palette, row);
}

// --------------------------------------------------------------------- data

bool addRow(Chart& c, const std::string& label, double value) {
    if (c.rows.size() >= 24) return false;
    ChartRow r;
    r.label = label;
    r.value = value;
    c.rows.push_back(r);
    return true;
}

bool removeRow(Chart& c, int index) {
    if (index < 0 || index >= (int)c.rows.size() || c.rows.size() <= 1) return false;
    c.rows.erase(c.rows.begin() + index);
    return true;
}

bool setValue(Chart& c, int index, double value) {
    if (index < 0 || index >= (int)c.rows.size()) return false;
    double v = value;
    if (v < 0.0) v = 0.0;
    if (v > 1e9) v = 1e9;
    if (std::fabs(c.rows[index].value - v) < 1e-9) return false;
    c.rows[index].value = v;
    return true;
}

bool setLabel(Chart& c, int index, const std::string& label) {
    if (index < 0 || index >= (int)c.rows.size()) return false;
    if (c.rows[index].label == label) return false;
    c.rows[index].label = label;
    return true;
}

bool setRowColor(Chart& c, int index, uint32_t color) {
    if (index < 0 || index >= (int)c.rows.size()) return false;
    if (c.rows[index].color == color) return false;
    c.rows[index].color = color;
    return true;
}

bool moveRow(Chart& c, int from, int to) {
    int n = (int)c.rows.size();
    if (from < 0 || from >= n || to < 0 || to >= n || from == to) return false;
    ChartRow r = c.rows[from];
    c.rows.erase(c.rows.begin() + from);
    c.rows.insert(c.rows.begin() + to, r);
    return true;
}

void sortRowsDescending(Chart& c) {
    std::stable_sort(c.rows.begin(), c.rows.end(),
                     [](const ChartRow& a, const ChartRow& b) { return a.value > b.value; });
}

double chartMaxValue(const Chart& c) {
    double m = 0.0;
    for (const auto& r : c.rows) m = std::max(m, r.value);
    return m;
}

double chartTotalValue(const Chart& c) {
    double t = 0.0;
    for (const auto& r : c.rows) t += std::max(0.0, r.value);
    return t;
}

std::string formatValue(double v, int decimals) {
    char buf[64];
    double a = std::fabs(v);
    const char* suffix = "";
    double scaled = v;
    if (a >= 1e9) { scaled = v / 1e9; suffix = "B"; }
    else if (a >= 1e6) { scaled = v / 1e6; suffix = "M"; }
    else if (a >= 1e3) { scaled = v / 1e3; suffix = "k"; }
    int d = decimals;
    if (d < 0) d = 0;
    if (d > 4) d = 4;
    if (suffix[0] != 0 && d == 0) d = 1;   // 1.2k, not 1k
    snprintf(buf, sizeof buf, "%.*f", d, scaled);
    std::string out(buf);
    // 62.0 -> 62, but 62.4 keeps its decimal.
    if (out.find('.') != std::string::npos) {
        while (!out.empty() && out.back() == '0') out.pop_back();
        if (!out.empty() && out.back() == '.') out.pop_back();
    }
    return out + suffix;
}

// ------------------------------------------------------------------- timing

double chartSeconds(const Chart& c) {
    double t = c.enterSeconds + c.holdSeconds + c.exitSeconds;
    return t < 0.1 ? 0.1 : t;
}

double easeProgress(ChartEase e, double p) {
    if (p <= 0.0) return 0.0;
    if (p >= 1.0) return 1.0;
    switch (e) {
        case ChartEase::Linear: return p;
        case ChartEase::EaseInOut:
            return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
        case ChartEase::EaseOut:
        default: {
            double q = 1.0 - p;
            return 1.0 - q * q * q;
        }
    }
}

double chartProgress(const Chart& c, double t) {
    if (t <= 0.0) return 0.0;
    if (c.enterSeconds <= 0.0001) return 1.0;
    if (t >= c.enterSeconds) return 1.0;
    return easeProgress(c.ease, t / c.enterSeconds);
}

double chartAlpha(const Chart& c, double t) {
    double total = chartSeconds(c);
    if (t <= 0.0 || t >= total) return 0.0;
    double outStart = total - c.exitSeconds;
    if (c.exitSeconds <= 0.0001 || t <= outStart) return 1.0;
    double f = (total - t) / c.exitSeconds;
    return std::max(0.0, std::min(1.0, f));
}

bool chartVisible(const Chart& c, double t) { return chartAlpha(c, t) > 0.001; }

// ----------------------------------------------------------------- geometry

std::vector<ChartSlice> pieSlices(const Chart& c) {
    std::vector<ChartSlice> out;
    double total = chartTotalValue(c);
    if (total <= 0.0) return out;
    double a = -kPi / 2.0;   // first slice starts at the top
    for (const auto& r : c.rows) {
        ChartSlice s;
        s.start = a;
        s.sweep = 2 * kPi * std::max(0.0, r.value) / total;
        a += s.sweep;
        out.push_back(s);
    }
    return out;
}

ChartBar chartBar(const Chart& c, int row, int x, int y, int w, int h) {
    ChartBar b;
    int n = (int)c.rows.size();
    if (row < 0 || row >= n) return b;
    Layout L = computeLayout(c, x, y, w, h);
    b.row = row;
    double maxV = chartMaxValue(c);
    double frac = maxV > 0.0 ? std::max(0.0, c.rows[row].value) / maxV : 0.0;
    if (c.type == ChartType::Column) {
        int col = c.rtl ? n - 1 - row : row;
        b.x = L.plotX + col * L.slot + (L.slot - L.bw) / 2;
        b.w = L.bw;
        b.h = (int)std::lround(frac * L.plotH);
        b.y = L.baseline - b.h;
    } else if (c.type == ChartType::Bar) {
        b.y = L.plotY + row * L.rowH + (L.rowH - L.barH) / 2;
        b.h = L.barH;
        b.w = (int)std::lround(frac * L.barSpace);
        b.x = c.rtl ? L.barX + L.barSpace - b.w : L.barX;
    }
    return b;
}

int chartHitRow(const Chart& c, int x, int y, int w, int h, int px, int py) {
    int n = (int)c.rows.size();
    if (n == 0) return -1;
    Layout L = computeLayout(c, x, y, w, h);
    if (c.type == ChartType::Column) {
        if (py < L.plotY || py > L.baseline + L.labelBand) return -1;
        int col = (px - L.plotX) / L.slot;
        if (col < 0 || col >= n) return -1;
        return c.rtl ? n - 1 - col : col;
    }
    if (c.type == ChartType::Bar) {
        if (px < L.plotX || px > L.plotX + L.plotW) return -1;
        int row = (py - L.plotY) / std::max(1, L.rowH);
        return (row < 0 || row >= n) ? -1 : row;
    }
    if (c.type == ChartType::Pie || c.type == ChartType::Donut) {
        double dx = px - L.cx, dy = py - L.cy;
        double d = std::sqrt(dx * dx + dy * dy);
        if (d > L.r) {
            // The legend also picks a row.
            if (L.legendW > 0 && px >= L.legendX) {
                int row = (py - L.plotY) / std::max(1, L.lp * 2);
                return (row < 0 || row >= n) ? -1 : row;
            }
            return -1;
        }
        double a = std::atan2(dy, dx);
        auto slices = pieSlices(c);
        for (int i = 0; i < (int)slices.size(); ++i) {
            double s = slices[i].start;
            double e = c.rtl ? s - slices[i].sweep : s + slices[i].sweep;
            if (Ink::angleInside(a, s, e)) return i;
        }
        return -1;
    }
    // Line, area and big number: the nearest row by x.
    int col = (px - L.plotX) * n / std::max(1, L.plotW);
    if (col < 0 || col >= n) return -1;
    return c.rtl ? n - 1 - col : col;
}

// ---------------------------------------------------------------- rendering

void drawChart(Painter& p, const Chart& c, int x, int y, int w, int h, double t) {
    if (w <= 8 || h <= 8) return;
    double alpha = chartAlpha(c, t);
    if (alpha <= 0.001) return;
    double prog = chartProgress(c, t);
    int A = (int)std::lround(alpha * 255.0);
    Ink ink(p);
    Layout L = computeLayout(c, x, y, w, h);

    // Background: filled, or nothing at all so the video shows through.
    if (!c.transparent) {
        int bg = (int)std::lround(c.backgroundAlpha * alpha);
        ink.rect(x, y, w, h, c.background & 0x00ffffffu, bg);
    }
    bool light = c.transparent ? false : luminance(c.background) > 0.55;
    uint32_t textCol = light ? 0x001b2026u : 0x00f2f5f8u;
    uint32_t dimCol = light ? 0x006a727cu : 0x009aa4b0u;
    uint32_t gridCol = light ? 0x00c9ced6u : 0x00343a44u;

    if (!c.title.empty()) {
        int tp = (int)std::lround(L.lp * 1.15);
        p.textCentered(p.fitText(c.title, tp, L.plotW, true), x + w / 2, y + L.pad, tp, textCol, true);
    }

    int n = (int)c.rows.size();
    double maxV = chartMaxValue(c);

    // The numbers on the value axis, at the same four steps as the grid.
    auto drawAxis = [&]() {
        if (!c.showGrid || L.axisW <= 0) return;
        for (int k = 0; k <= 4; ++k) {
            double v = maxV * k / 4.0;
            std::string label = formatValue(v, c.decimals);
            int ly = L.baseline - L.plotH * k / 4 - L.lp / 2;
            if (c.rtl) p.text(label, L.plotX + L.plotW + (int)(4 * L.scale), ly, L.lp, dimCol);
            else p.textRight(label, L.plotX - (int)(4 * L.scale), ly, L.lp, dimCol);
        }
    };

    switch (c.type) {
        case ChartType::Column: {
            drawAxis();
            if (c.showGrid && maxV > 0.0) {
                for (int k = 1; k <= 4; ++k) {
                    int gy = L.baseline - L.plotH * k / 4;
                    ink.hline(L.plotX, L.plotX + L.plotW, gy, gridCol, (int)(A * 0.55));
                }
            }
            for (int i = 0; i < n; ++i) {
                int col = c.rtl ? n - 1 - i : i;
                int bx = L.plotX + col * L.slot + (L.slot - L.bw) / 2;
                double frac = maxV > 0.0 ? std::max(0.0, c.rows[i].value) / maxV : 0.0;
                double bh = frac * L.plotH * prog;
                double by = L.baseline - bh;
                double yShift = c.entrance == ChartEntrance::Rise
                                    ? (1.0 - prog) * L.plotH * 0.25
                                    : 0.0;
                int cov = c.entrance == ChartEntrance::Fade || c.entrance == ChartEntrance::Rise
                              ? (int)(A * prog)
                              : A;
                double limit = (c.entrance == ChartEntrance::Wipe)
                                   ? L.plotX + L.plotW * prog
                                   : (double)(L.plotX + L.plotW);
                double bxEnd = std::min((double)(bx + L.bw), limit);
                if (bxEnd > bx)
                    ink.rectAA(bx, by + yShift, bxEnd, by + bh + yShift, rowColor(c, i), cov);
                if (c.showValues && cov > 60) {
                    std::string v = formatValue(c.rows[i].value, c.decimals);
                    p.textCentered(v, bx + L.bw / 2,
                                   (int)std::lround(by + yShift) - L.vp - (int)(2 * L.scale),
                                   L.vp, textCol);
                }
                std::vector<std::string> lines =
                    wrapLabel(p, c.rows[i].label, L.lp, std::max(8, L.slot - 4));
                for (size_t li = 0; li < lines.size() && li < 2; ++li)
                    p.textCentered(lines[li], bx + L.bw / 2,
                                   L.baseline + (int)(4 * L.scale) + (int)li * (L.lp + 1), L.lp,
                                   dimCol);
            }
            break;
        }
        case ChartType::Bar: {
            drawAxis();
            // The label column takes what the widest label needs, on the side the
            // language reads from, and the bars grow away from it.
            int lw = 0;
            for (const auto& r : c.rows)
                lw = std::max(lw, p.textWidth(r.label, L.lp));
            lw = std::min(lw, (int)std::lround(L.plotW * 0.42));
            L.labelW = lw;
            int gap = std::max(4, (int)std::lround(10 * L.scale));
            L.barSpace = std::max(6, L.plotW - lw - gap);
            L.barX = c.rtl ? L.plotX : L.plotX + lw + gap;
            for (int i = 0; i < n; ++i) {
                int bandY = L.plotY + i * L.rowH;
                int by = bandY + (L.rowH - L.barH) / 2;
                double frac = maxV > 0.0 ? std::max(0.0, c.rows[i].value) / maxV : 0.0;
                double bw = frac * L.barSpace * prog;
                double bx = c.rtl ? L.barX + L.barSpace - bw : L.barX;
                int cov = (c.entrance == ChartEntrance::Fade) ? (int)(A * prog) : A;
                ink.rectAA(bx, by, bx + bw, by + L.barH, rowColor(c, i), cov);
                std::vector<std::string> lines = wrapLabel(p, c.rows[i].label, L.lp, lw);
                for (size_t li = 0; li < lines.size() && li < 2; ++li) {
                    int ly2 = by + (L.barH - L.lp) / 2 + (int)li * (L.lp + 1) -
                              (lines.size() > 1 ? L.lp / 2 : 0);
                    if (c.rtl) p.textRight(lines[li], x + w - L.pad, ly2, L.lp, dimCol);
                    else p.text(lines[li], L.plotX, ly2, L.lp, dimCol);
                }
                if (c.showValues) {
                    std::string v = formatValue(c.rows[i].value, c.decimals);
                    int vy = by + (L.barH - L.vp) / 2;
                    if (c.rtl)
                        p.text(v, (int)std::lround(bx) - p.textWidth(v, L.vp) - (int)(6 * L.scale),
                               vy, L.vp, textCol);
                    else
                        p.text(v, (int)std::lround(bx + bw) + (int)(6 * L.scale), vy, L.vp, textCol);
                }
            }
            break;
        }
        case ChartType::Pie:
        case ChartType::Donut: {
            auto slices = pieSlices(c);
            double hole = c.type == ChartType::Donut ? L.r * 0.56 : 0.0;
            for (int i = 0; i < (int)slices.size(); ++i) {
                double s = slices[i].start;
                double sweep = slices[i].sweep * prog;
                double e = c.rtl ? s - sweep : s + sweep;
                int cov = (c.entrance == ChartEntrance::Fade) ? (int)(A * prog) : A;
                ink.wedge(L.cx, L.cy, hole, L.r, s, e, rowColor(c, i), cov);
            }
            // A leader from each slice to its legend row: with a dozen slices the
            // colour alone is not enough to tell which is which.
            if (L.legendW > 0 && !slices.empty()) {
                int lineH0 = std::max(L.lp + 6, (int)std::lround(L.lp * 1.9));
                int top0 = L.cy - (n * lineH0) / 2;
                for (int i = 0; i < (int)slices.size(); ++i) {
                    double mid = slices[i].start + (c.rtl ? -1.0 : 1.0) * slices[i].sweep * 0.5;
                    double ex = L.cx + std::cos(mid) * (L.r + 2);
                    double ey = L.cy + std::sin(mid) * (L.r + 2);
                    int ly = top0 + i * lineH0 + L.lp / 2;
                    int anchorX = c.rtl ? L.legendX + L.legendW : L.legendX;
                    ink.hline(std::min((int)ex, anchorX), std::max((int)ex, anchorX), ly,
                              withAlpha(rowColor(c, i), 150), (int)(A * 0.8));
                    ink.thickLine((int)ex, (int)ey, (int)ex + (c.rtl ? 6 : -6), ly,
                                  withAlpha(rowColor(c, i), 150), 1, (int)(A * 0.8));
                }
            }
            if (c.showValues && L.legendW > 0) {
                int lineH = std::max(L.lp + 6, (int)std::lround(L.lp * 1.9));
                int top = L.cy - (n * lineH) / 2;
                for (int i = 0; i < n; ++i) {
                    int ly = top + i * lineH;
                    int sw = std::max(6, (int)std::lround(L.lp * 0.9));
                    ink.rect(L.legendX, ly + (L.lp - sw) / 2 + 2, sw, sw, rowColor(c, i), A);
                    double pct = chartTotalValue(c) > 0.0
                                     ? 100.0 * std::max(0.0, c.rows[i].value) / chartTotalValue(c)
                                     : 0.0;
                    char pbuf[32];
                    snprintf(pbuf, sizeof pbuf, "%.0f%%", pct);
                    std::string v = pbuf;
                    int vw = p.textWidth(v, L.lp);
                    int textX = L.legendX + sw + (int)(6 * L.scale);
                    std::string lab = p.fitText(c.rows[i].label, L.lp,
                                                L.legendX + L.legendW - textX - vw - 6);
                    p.text(lab, textX, ly, L.lp, textCol);
                    p.text(v, L.legendX + L.legendW - vw, ly, L.lp, dimCol);
                }
            }
            break;
        }
        case ChartType::Line:
        case ChartType::Area: {
            drawAxis();
            if (n == 0) break;
            int step = n > 1 ? L.plotW / (n - 1) : 0;
            auto pointX = [&](int i) { return L.plotX + (n > 1 ? i * step : L.plotW / 2); };
            auto pointY = [&](int i) {
                double frac = maxV > 0.0 ? std::max(0.0, c.rows[i].value) / maxV : 0.0;
                return L.baseline - (int)std::lround(frac * L.plotH * prog);
            };
            int limit = (c.entrance == ChartEntrance::Wipe)
                            ? L.plotX + (int)std::lround(L.plotW * prog)
                            : L.plotX + L.plotW;
            uint32_t lineCol = paletteColor(c.palette, 0);
            if (c.type == ChartType::Area) {
                int cov = (int)(A * 0.45 * (c.entrance == ChartEntrance::Fade ? prog : 1.0));
                for (int i = 0; i + 1 < n; ++i) {
                    int x0 = pointX(i), x1 = std::min(pointX(i + 1), limit);
                    if (x1 <= x0) continue;
                    int y0 = pointY(i), y1 = pointY(i + 1);
                    for (int px = x0; px < x1; ++px) {
                        double f = (double)(px - x0) / std::max(1, pointX(i + 1) - x0);
                        int top = (int)std::lround(y0 + (y1 - y0) * f);
                        for (int py = top; py < L.baseline; ++py) ink.px(px, py, lineCol, cov);
                    }
                }
            }
            for (int i = 0; i + 1 < n; ++i) {
                int x0 = pointX(i), x1 = std::min(pointX(i + 1), limit);
                if (x1 <= x0) continue;
                ink.thickLine(x0, pointY(i), x1, pointY(i + 1), lineCol,
                              std::max(1, (int)std::lround(3 * L.scale)), A);
            }
            for (int i = 0; i < n; ++i) {
                if (pointX(i) > limit) continue;
                ink.discAA(pointX(i), pointY(i), std::max(2.0, 4.0 * L.scale), lineCol, A);
                std::string lab = p.fitText(c.rows[i].label, L.lp, std::max(8, step));
                p.textCentered(lab, pointX(i), L.baseline + (int)(4 * L.scale), L.lp, dimCol);
                if (c.showValues) {
                    std::string v = formatValue(c.rows[i].value, c.decimals);
                    p.textCentered(v, pointX(i), pointY(i) - L.vp - (int)(6 * L.scale), L.vp,
                                   textCol);
                }
            }
            break;
        }
        case ChartType::BigNumber: {
            if (n == 0) break;
            // Every row gets its own number: one big figure, the rest smaller
            // under it, so a big-number card can carry three or four facts.
            int shownRows = std::min(n, 4);
            int bigPx = (int)std::lround(h * (shownRows > 1 ? 0.26 : 0.40) * (0.55 + 0.45 * prog));
            int smallPx = (int)std::lround(bigPx * 0.62);
            int gap = (int)std::lround(h * 0.02);
            int totalH = bigPx + (int)(L.lp * 1.3) + (shownRows - 1) * (smallPx + L.lp + gap);
            int cy0 = L.plotY + (L.plotH - totalH) / 2;
            for (int i = 0; i < shownRows; ++i) {
                int px2 = i == 0 ? bigPx : smallPx;
                std::string v = formatValue(c.rows[i].value, c.decimals);
                p.textCentered(p.fitText(v, px2, L.plotW, true), x + w / 2, cy0, px2,
                               rowColor(c, i), true);
                cy0 += px2 + (int)(L.lp * 0.2);
                std::vector<std::string> lines = wrapLabel(p, c.rows[i].label, L.lp, L.plotW);
                for (size_t li = 0; li < lines.size() && li < 2; ++li)
                    p.textCentered(lines[li], x + w / 2, cy0, L.lp, textCol),
                        cy0 += L.lp + 1;
                cy0 += gap;
            }
            break;
        }
        default: break;
    }
}

Chart demoChart() {
    Chart c;
    c.type = ChartType::Column;
    c.palette = 0;
    c.title = "افتعكاسات 2026";
    c.rows = {{"يوتيوب", 62.0, 0}, {"تيك توك", 48.0, 0}, {"ريلز", 81.0, 0},
              {"فيسبوك", 35.0, 0}, {"شورتس", 70.0, 0}};
    return c;
}

} // namespace goby
