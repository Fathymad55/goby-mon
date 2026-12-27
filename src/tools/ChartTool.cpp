// The chart tool, rebuilt as a real infographic tool: seven chart types, six
// palettes with a colour per element, editable data, Arabic right-to-left order,
// a transparent or filled background, seconds on screen and a real entrance and
// exit. It owns nothing global: its state lives in this object, it reads and
// writes the project only through ToolContext, and it draws with the one chart
// renderer the compositor and the exporter also use.
#include "tools/ToolModule.h"

#include "core/Chart.h"
#include "platform/Window.h"
#include "ui/ColorPicker.h"
#include "ui/Painter.h"
#include "ui/Strings.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

namespace goby {
namespace {

const char* kTypeAr[(int)ChartType::Count] = {"أعمدة", "أشرطة", "دائرى", "دونات",
                                              "خط",    "مساحة", "رقم كبير"};
const char* kTypeEn[(int)ChartType::Count] = {"Column", "Bar", "Pie", "Donut",
                                              "Line",   "Area", "Big number"};

// Panel actions. One number per control, so the panel stays a table instead of a
// tree of ifs, and a click can only ever reach one of them.
enum {
    HotType0 = 1,          // + ChartType
    HotPalette0 = 20,      // + palette
    HotTransparent = 40, HotGrid, HotRtl,
    HotEnterDown, HotEnterUp, HotHoldDown, HotHoldUp, HotExitDown, HotExitUp,
    HotValueDown, HotValueUp,
    HotAddRow, HotDelRow, HotSort, HotInsert,
    HotColour, HotLabel, HotFullPreview, HotRowPrev, HotRowNext,
};

class ChartTool : public ToolModule {
public:
    const char* id() const override { return "chart"; }
    const char* nameAr() const override { return "إنفوجرافيك ورسوم بيانية"; }
    const char* nameEn() const override { return "Infographic charts"; }
    ToolCategory category() const override { return ToolCategory::Charts; }

    bool open(ToolContext& ctx) override {
        chart_ = demoChart();
        ctx_ = &ctx;
        selected_ = 0;
        open_ = true;
        error_.clear();
        return true;
    }

    void close() override {
        std::vector<ChartRow>().swap(chart_.rows);
        std::string().swap(chart_.title);
        hot_.clear();
        open_ = false;
        ctx_ = nullptr;
        selected_ = 0;
    }

    bool isOpen() const override { return open_; }

    size_t bytesHeld() const override {
        if (!open_) return 0;
        return chart_.rows.capacity() * sizeof(ChartRow) + chart_.title.capacity() +
               hot_.capacity() * sizeof(Hot);
    }

    const char* error() const override { return error_.c_str(); }

    // The panel can hand the whole preview area to the chart, so the tool is
    // judged at the size it will be drawn at rather than in a strip.
    bool wantsFullPreview() const override { return fullPreview_; }

    // ------------------------------------------------------------ the panel
    void drawPanel(void* painter, int x, int y, int w, int h) override {
        if (!painter || !open_) return;
        Painter& p = *(Painter*)painter;
        hot_.clear();
        panelX_ = x;
        panelY_ = y;
        panelW_ = w;
        panelH_ = h;
        const int pad = 8;
        const uint32_t kText = rgb(0xd8, 0xde, 0xe6);
        const uint32_t kDim = rgb(0x93, 0x9c, 0xa8);
        const uint32_t kAccent = rgb(0x5b, 0x8c, 0xc4);
        const uint32_t kBtn = rgb(0x2a, 0x30, 0x37);
        const uint32_t kBtnOn = rgb(0x3d, 0x5f, 0x86);

        bool en = std::string(languageCode()) == "en";

        if (fullPreview_) {
            // The whole preview area, the chart at the frame's own proportions,
            // and one way back.
            checker(p, x, y, w, h);
            int boxW = (int)std::lround(h * 16.0 / 9.0);
            if (boxW > w) boxW = w;
            int boxH = (int)std::lround(boxW * 9.0 / 16.0);
            int bx0 = x + (w - boxW) / 2, by0 = y + (h - boxH) / 2;
            drawChart(p, chart_, bx0, by0, boxW, boxH, chart_.enterSeconds + chart_.holdSeconds * 0.5);
            int bw2 = 92;
            p.fillRoundRect(x + w - bw2 - 10, y + 10, bw2, 24, 3, kBtn);
            p.textCentered(en ? "Back" : "رجوع", x + w - bw2 / 2 - 10, y + 16, 11, kText);
            hot_.push_back({x + w - bw2 - 10, y + 10, bw2, 24, HotFullPreview});
            panelX_ = x;
            panelY_ = y;
            panelW_ = w;
            panelH_ = h;
            previewX_ = x;
            previewY_ = y;
            previewW_ = w;
            previewH_ = h;
            return;
        }

        p.fillRect(x, y, w, 24, rgb(0x22, 0x27, 0x2d));
        p.textRight(en ? nameEn() : nameAr(), x + w - pad, y + 5, 12, kText, true);
        {
            int bw2 = en ? 78 : 74;
            p.fillRoundRect(x + pad, y + 3, bw2, 18, 3, kBtn);
            p.textCentered(en ? "Full size" : "حجم كامل", x + pad + bw2 / 2, y + 6, 10, kText);
            hot_.push_back({x + pad, y + 3, bw2, 18, HotFullPreview});
        }

        // --- the chart itself, over a checkerboard so a transparent background
        // is visibly transparent rather than assumed.
        int rowH = 26;
        int controls = rowH * 3 + 10;
        int prevX = x + pad, prevY = y + 28;
        int prevW = std::max(80, w - 2 * pad);
        int prevH = std::max(50, h - 28 - controls);
        checker(p, prevX, prevY, prevW, prevH);
        if (picking_) {
            // The one colour control: the same wheel the rest of the app uses.
            int pw = std::min(prevW - 16, 320);
            int ph = std::max(40, prevH - 16);
            pickRects_ = drawColorPicker(p, prevX + 8, prevY + 8, pw, ph,
                                         selected_ >= 0 && selected_ < (int)chart_.rows.size()
                                             ? rowColor(chart_, selected_)
                                             : paletteColor(chart_.palette, 0));
        } else {
            // Held state: the panel shows the chart as it looks once it is fully in.
            double shownAt = chart_.enterSeconds + chart_.holdSeconds * 0.5;
            drawChart(p, chart_, prevX, prevY, prevW, prevH, shownAt);
        }
        previewX_ = prevX;
        previewY_ = prevY;
        previewW_ = prevW;
        previewH_ = prevH;

        // --- chart type
        int cy = prevY + prevH + 4;
        int tw = (w - 2 * pad - 6 * 4) / 7;
        for (int i = 0; i < (int)ChartType::Count; ++i) {
            int bx = x + pad + i * (tw + 4);
            button(p, bx, cy, tw, rowH - 4, en ? kTypeEn[i] : kTypeAr[i], HotType0 + i,
                   (int)chart_.type == i, kBtn, kBtnOn, kText, kAccent);
        }

        // --- palettes, background, grid, order
        cy += rowH;
        int sx = x + pad;
        for (int i = 0; i < paletteCount(); ++i) {
            int sw = rowH - 2;
            p.fillRect(sx, cy + 1, sw, sw, paletteColor(i, 0));
            p.fillRect(sx + sw / 2, cy + 1, sw - sw / 2, sw, paletteColor(i, 2));
            if (chart_.palette == i) p.strokeRect(sx - 1, cy, sw + 2, sw + 2, kAccent, 2);
            hot_.push_back({sx, cy, sw, sw, HotPalette0 + i});
            sx += sw + 5;
        }
        sx += 6;
        sx = toggle(p, sx, cy, rowH - 2, chart_.transparent ? T(Str::ChartTransparent)
                                                           : T(Str::ChartFilled),
                    HotTransparent, chart_.transparent, kBtn, kBtnOn, kText);
        sx = toggle(p, sx, cy, rowH - 2, T(Str::ChartGrid), HotGrid, chart_.showGrid, kBtn, kBtnOn,
                    kText);
        sx = toggle(p, sx, cy, rowH - 2, T(Str::ChartRtl), HotRtl, chart_.rtl, kBtn, kBtnOn, kText);

        // Seconds on screen, each with its own stepper.
        sx += 6;
        sx = stepper(p, sx, cy, T(Str::ChartEnter), chart_.enterSeconds, HotEnterDown, HotEnterUp,
                     kBtn, kText, kDim);
        sx = stepper(p, sx, cy, T(Str::ChartHold), chart_.holdSeconds, HotHoldDown, HotHoldUp, kBtn,
                     kText, kDim);
        sx = stepper(p, sx, cy, T(Str::ChartExit), chart_.exitSeconds, HotExitDown, HotExitUp, kBtn,
                     kText, kDim);

        // --- the selected row, its value, and the data buttons
        cy += rowH;
        int bx = x + pad;
        p.text(T(Str::ChartData), bx, cy + 6, 12, kDim);
        bx += p.textWidth(T(Str::ChartData), 12) + 8;
        if (selected_ >= 0 && selected_ < (int)chart_.rows.size()) {
            const ChartRow& r = chart_.rows[selected_];
            p.fillRect(bx, cy + 5, 14, 14, rowColor(chart_, selected_));
            p.strokeRect(bx, cy + 5, 14, 14, picking_ ? kAccent : rgb(0x4a, 0x51, 0x59), 1);
            hot_.push_back({bx, cy + 5, 14, 14, HotColour});
            bx += 20;
            std::string shown = typingLabel_ ? (labelBuf_ + "|") : p.fitText(r.label, 12, 120);
            p.fillRoundRect(bx - 3, cy + 3, 126, 20, 3,
                            typingLabel_ ? rgb(0x33, 0x3b, 0x44) : rgb(0x24, 0x29, 0x2f));
            p.text(p.fitText(shown, 12, 120), bx, cy + 6, 12, kText);
            hot_.push_back({bx - 3, cy + 3, 126, 20, HotLabel});
            bx += 130;
            // Walk the rows: with more than the six that fit, this is the scroll.
            for (int step = 0; step < 2; ++step) {
                p.fillRoundRect(bx, cy + 3, 20, 20, 3, kBtn);
                p.textCentered(step == 0 ? "\u25c0" : "\u25b6", bx + 10, cy + 6, 10, kText);
                hot_.push_back({bx, cy + 3, 20, 20, step == 0 ? HotRowPrev : HotRowNext});
                bx += 22;
            }
            {
                char pos[24];
                snprintf(pos, sizeof pos, "%d/%d", selected_ + 1, (int)chart_.rows.size());
                p.text(pos, bx, cy + 6, 10, kDim);
                bx += p.textWidth(pos, 10) + 8;
            }
            char vbuf[32];
            snprintf(vbuf, sizeof vbuf, "%s", formatValue(r.value, chart_.decimals).c_str());
            bx = stepper(p, bx, cy, vbuf, r.value, HotValueDown, HotValueUp, kBtn, kText, kDim);
        }
        // Buttons run from the right edge leftwards, so they stay put whatever the
        // selected label is long.
        int rx = x + w - pad;
        rx = rightButton(p, rx, cy, T(Str::ChartInsert), HotInsert, kBtn, kAccent, kText);
        rx = rightButton(p, rx, cy, T(Str::ChartSortRows), HotSort, kBtn, kBtn, kText);
        rx = rightButton(p, rx, cy, T(Str::ChartDelRow), HotDelRow, kBtn, kBtn, kText);
        rx = rightButton(p, rx, cy, T(Str::ChartAddRow), HotAddRow, kBtn, kBtn, kText);
    }

    // ------------------------------------------------------------- input
    bool onMouse(int mx, int my, int button, bool down, bool shift) override {
        if (!open_) return false;
        if (down) {
            for (const auto& h : hot_)
                if (mx >= h.x && mx < h.x + h.w && my >= h.y && my < h.y + h.h) {
                    apply(h.action, shift);
                    return true;
                }
            if (picking_ && pickRects_.inside(mx, my)) {
                if (selected_ >= 0 && selected_ < (int)chart_.rows.size())
                    setRowColor(chart_, selected_,
                                colorPickedAt(pickRects_, rowColor(chart_, selected_), mx, my));
                return true;
            }
            if (mx >= previewX_ && mx < previewX_ + previewW_ && my >= previewY_ &&
                my < previewY_ + previewH_) {
                int row = chartHitRow(chart_, previewX_, previewY_, previewW_, previewH_, mx, my);
                if (row >= 0) {
                    selected_ = row;
                    dragRow_ = row;
                    dragY_ = my;
                    dragValue_ = chart_.rows[row].value;
                }
                return true;
            }
        } else {
            dragRow_ = -1;
        }
        return mx >= panelX_ && mx < panelX_ + panelW_ && my >= panelY_ && my < panelY_ + panelH_;
    }

    bool onMouseMove(int mx, int my, bool shift) override {
        if (!open_ || dragRow_ < 0 || dragRow_ >= (int)chart_.rows.size()) return false;
        // Dragging on the bar itself changes its value: 1% of the chart's own
        // scale per pixel, ten times finer with Shift held.
        double span = std::max(10.0, chartMaxValue(chart_));
        double step = span / 120.0 * (shift ? 0.1 : 1.0);
        double v = dragValue_ + (dragY_ - my) * step;
        setValue(chart_, dragRow_, v);
        return true;
    }

    bool onKey(int key, char32_t ch, bool shift) override {
        if (!open_) return false;
        if (typingLabel_) {
            if (key == Key::Escape) {
                typingLabel_ = false;
                labelBuf_.clear();
                return true;
            }
            if (key == Key::Return) {
                if (selected_ >= 0 && selected_ < (int)chart_.rows.size())
                    setLabel(chart_, selected_, labelBuf_);
                typingLabel_ = false;
                labelBuf_.clear();
                return true;
            }
            if (key == Key::Delete && !labelBuf_.empty()) {
                labelBuf_.pop_back();
                return true;
            }
            if (ch >= 32 && ch != 127) {
                std::string add;
                char32_t c = ch;
                if (c < 0x80) add.push_back((char)c);
                else if (c < 0x800) {
                    add.push_back((char)(0xC0 | (c >> 6)));
                    add.push_back((char)(0x80 | (c & 0x3F)));
                } else {
                    add.push_back((char)(0xE0 | (c >> 12)));
                    add.push_back((char)(0x80 | ((c >> 6) & 0x3F)));
                    add.push_back((char)(0x80 | (c & 0x3F)));
                }
                if (labelBuf_.size() < 64) labelBuf_ += add;
                return true;
            }
            return true;
        }
        int n = (int)chart_.rows.size();
        switch (key) {
            case Key::Return:
                // Return commits: the same path the insert button takes.
                commitToTimeline();
                return true;
            case Key::Tab:
                if (n) selected_ = (selected_ + 1) % n;
                return true;
            case Key::Up:
                if (selected_ >= 0 && selected_ < n)
                    setValue(chart_, selected_, chart_.rows[selected_].value + (shift ? 0.1 : 1.0));
                return true;
            case Key::Down:
                if (selected_ >= 0 && selected_ < n)
                    setValue(chart_, selected_, chart_.rows[selected_].value - (shift ? 0.1 : 1.0));
                return true;
            default: break;
        }
        if (ch >= U'1' && ch <= U'7') {
            chart_.type = (ChartType)(ch - U'1');
            return true;
        }
        return false;
    }

    // Reachable for the test and for the panel: the chart this tool is editing.
    Chart& chart() { return chart_; }
    int selected() const { return selected_; }
    // Applies one panel action by number, the same path a click takes.
    void applyAction(int action, bool shift = false) { apply(action, shift); }

private:
    struct Hot {
        int x = 0, y = 0, w = 0, h = 0;
        int action = 0;
    };

    void apply(int action, bool shift) {
        if (action >= HotType0 && action < HotType0 + (int)ChartType::Count) {
            chart_.type = (ChartType)(action - HotType0);
            return;
        }
        if (action >= HotPalette0 && action < HotPalette0 + paletteCount()) {
            chart_.palette = action - HotPalette0;
            return;
        }
        switch (action) {
            case HotTransparent: chart_.transparent = !chart_.transparent; return;
            case HotGrid: chart_.showGrid = !chart_.showGrid; return;
            case HotRtl: chart_.rtl = !chart_.rtl; return;
            case HotEnterDown: chart_.enterSeconds = clamp(chart_.enterSeconds - 0.1, 0.0, 10.0); return;
            case HotEnterUp: chart_.enterSeconds = clamp(chart_.enterSeconds + 0.1, 0.0, 10.0); return;
            case HotHoldDown: chart_.holdSeconds = clamp(chart_.holdSeconds - 0.2, 0.0, 60.0); return;
            case HotHoldUp: chart_.holdSeconds = clamp(chart_.holdSeconds + 0.2, 0.0, 60.0); return;
            case HotExitDown: chart_.exitSeconds = clamp(chart_.exitSeconds - 0.1, 0.0, 10.0); return;
            case HotExitUp: chart_.exitSeconds = clamp(chart_.exitSeconds + 0.1, 0.0, 10.0); return;
            case HotValueDown:
            case HotValueUp: {
                if (selected_ < 0 || selected_ >= (int)chart_.rows.size()) return;
                double step = shift ? 0.1 : 1.0;
                double v = chart_.rows[selected_].value + (action == HotValueUp ? step : -step);
                setValue(chart_, selected_, v);
                return;
            }
            case HotAddRow: {
                char label[32];
                snprintf(label, sizeof label, "%s %d",
                         std::string(languageCode()) == "en" ? "Row" : "صف",
                         (int)chart_.rows.size() + 1);
                double v = chart_.rows.empty() ? 50.0 : chartMaxValue(chart_) * 0.5;
                if (addRow(chart_, label, v)) selected_ = (int)chart_.rows.size() - 1;
                return;
            }
            case HotDelRow:
                if (removeRow(chart_, selected_))
                    selected_ = std::min(selected_, (int)chart_.rows.size() - 1);
                return;
            case HotSort: sortRowsDescending(chart_); return;
            case HotColour: picking_ = !picking_; return;
            case HotRowPrev:
                if (!chart_.rows.empty())
                    selected_ = (selected_ + (int)chart_.rows.size() - 1) % (int)chart_.rows.size();
                return;
            case HotRowNext:
                if (!chart_.rows.empty()) selected_ = (selected_ + 1) % (int)chart_.rows.size();
                return;
            case HotFullPreview: fullPreview_ = !fullPreview_; return;
            case HotLabel:
                typingLabel_ = true;
                if (selected_ >= 0 && selected_ < (int)chart_.rows.size())
                    labelBuf_ = chart_.rows[selected_].label;
                return;
            case HotInsert: commitToTimeline(); return;
            default: return;
        }
    }

    bool commitToTimeline() override {
        if (!ctx_ || !ctx_->addChartClip) {
            error_ = "no timeline to insert into";
            return false;
        }
        double seconds = chartSeconds(chart_);
        if (!ctx_->addChartClip(chart_, seconds)) {
            error_ = "insert failed";
            if (ctx_->report) ctx_->report(std::string(T(Str::ChartInsert)) + " ✗", true);
            return false;
        }
        error_.clear();
        if (ctx_->report) ctx_->report(std::string(T(Str::ChartInsert)) + " ✓", false);
        return true;
    }

    static double clamp(double v, double lo, double hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    void checker(Painter& p, int x, int y, int w, int h) {
        const int cell = 12;
        for (int yy = 0; yy < h; yy += cell)
            for (int xx = 0; xx < w; xx += cell) {
                bool light = ((xx / cell) + (yy / cell)) % 2 == 0;
                p.fillRect(x + xx, y + yy, std::min(cell, w - xx), std::min(cell, h - yy),
                           light ? rgb(0x3a, 0x40, 0x47) : rgb(0x2b, 0x30, 0x36));
            }
        p.strokeRect(x - 1, y - 1, w + 2, h + 2, rgb(0x14, 0x18, 0x1c), 1);
    }

    void button(Painter& p, int x, int y, int w, int h, const char* label, int action, bool active,
                uint32_t bg, uint32_t bgOn, uint32_t fg, uint32_t accent) {
        p.fillRoundRect(x, y, w, h, 3, active ? bgOn : bg);
        if (active) p.strokeRect(x, y, w, h, accent, 1);
        p.textCentered(p.fitText(label, 11, w - 6), x + w / 2, y + (h - 11) / 2, 11, fg, active);
        hot_.push_back({x, y, w, h, action});
    }

    // A button that runs from the right edge leftwards: returns the new edge.
    int rightButton(Painter& p, int rightX, int y, const char* label, int action, uint32_t bg,
                    uint32_t bgOn, uint32_t fg) {
        int tw = p.textWidth(label, 11) + 14;
        int x = rightX - tw;
        p.fillRoundRect(x, y + 1, tw, 24, 3, bg);
        p.textCentered(label, x + tw / 2, y + 7, 11, fg);
        hot_.push_back({x, y + 1, tw, 24, action});
        return x - 5;
    }

    // A toggle: the label says what the state is, so there is no guessing.
    int toggle(Painter& p, int x, int y, int h, const char* label, int action, bool on, uint32_t bg,
               uint32_t bgOn, uint32_t fg) {
        int tw = p.textWidth(label, 11) + 14;
        p.fillRoundRect(x, y + 1, tw, 24, 3, on ? bgOn : bg);
        p.textCentered(label, x + tw / 2, y + 7, 11, fg);
        hot_.push_back({x, y + 1, tw, 24, action});
        return x + tw + 5;
    }

    // Label, value, and two arrows: the value is never a dead readout.
    int stepper(Painter& p, int x, int y, const char* label, double value, int downAction,
                int upAction, uint32_t bg, uint32_t fg, uint32_t dim) {
        int lw = p.textWidth(label, 11);
        p.text(label, x, y + 7, 11, dim);
        x += lw + 4;
        p.fillRoundRect(x, y + 1, 16, 24, 3, bg);
        p.textCentered("−", x + 8, y + 7, 12, fg);
        hot_.push_back({x, y + 1, 16, 24, downAction});
        x += 18;
        char buf[32];
        snprintf(buf, sizeof buf, "%.1f", value);
        int vw = std::max(26, p.textWidth(buf, 11) + 6);
        p.textCentered(buf, x + vw / 2, y + 7, 11, fg);
        x += vw;
        p.fillRoundRect(x, y + 1, 16, 24, 3, bg);
        p.textCentered("+", x + 8, y + 7, 12, fg);
        hot_.push_back({x, y + 1, 16, 24, upAction});
        return x + 22;
    }

    bool open_ = false;
    bool picking_ = false;      // the colour wheel is open for the selected row
    bool fullPreview_ = false;  // the chart is shown at the size it will be drawn
    bool typingLabel_ = false;  // the selected row's name is being typed
    std::string labelBuf_;
    ColorPickerRects pickRects_;
    ToolContext* ctx_ = nullptr;
    Chart chart_;
    std::vector<Hot> hot_;
    std::string error_;
    int selected_ = 0;
    int dragRow_ = -1;
    int dragY_ = 0;
    double dragValue_ = 0.0;
    int panelX_ = 0, panelY_ = 0, panelW_ = 0, panelH_ = 0;
    int previewX_ = 0, previewY_ = 0, previewW_ = 0, previewH_ = 0;
};

// The tool is created on first use and registered with the editor: it appears in
// the studio list with no change to the editor's own code.
ToolRegistrar gChartRegistrar("chart", []() -> ToolModule* { return new ChartTool(); });

} // namespace
} // namespace goby
