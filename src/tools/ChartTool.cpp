// The first studio tool, built as a module of the tool system rather than as
// code in the editor: an infographic chart (bars, values, labels). It allocates
// its buffers in open() and releases them in close(), so the memory it uses
// exists only while its panel is open.
#include "tools/ToolModule.h"

#include "ui/Icons.h"
#include "ui/Painter.h"
#include "ui/Strings.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>

namespace goby {
namespace {

class ChartTool : public ToolModule {
public:
    const char* id() const override { return "chart"; }
    const char* nameAr() const override { return "إنفوجرافيك ورسوم بيانية"; }
    const char* nameEn() const override { return "Infographic charts"; }
    ToolCategory category() const override { return ToolCategory::Charts; }

    bool open(ToolContext& ctx) override {
        // Everything the tool needs is allocated here, and only here.
        values_ = {62, 48, 81, 35, 70};
        labels_ = {"A", "B", "C", "D", "E"};
        bars_.assign(720 * 220, 0);   // scratch buffer for the panel
        ctx_ = &ctx;
        open_ = true;
        error_.clear();
        return true;
    }

    void close() override {
        std::vector<int>().swap(values_);
        std::vector<int>().swap(bars_);
        labels_.clear();
        open_ = false;
        ctx_ = nullptr;
    }

    bool isOpen() const override { return open_; }

    size_t bytesHeld() const override {
        if (!open_) return 0;
        return values_.capacity() * sizeof(int) + bars_.capacity() * sizeof(int) +
               labels_.size() * sizeof(std::string);
    }

    const char* error() const override { return error_.c_str(); }

    void drawPanel(void* painter, int x, int y, int w, int h) override {
        if (!painter) return;
        Painter& p = *(Painter*)painter;
        if (!open_) return;
        p.textRight(T(Str::Studio), x + w - 10, y + 6, 12, rgb(0xd8, 0xde, 0xe6), true);
        int chartH = std::max(40, h - 70);
        int n = (int)values_.size();
        if (n == 0) return;
        int gap = 8;
        int bw = std::max(6, (w - 20 - gap * (n - 1)) / n);
        int maxV = *std::max_element(values_.begin(), values_.end());
        for (int i = 0; i < n; ++i) {
            int bh = (int)std::lround((double)values_[i] / std::max(1, maxV) * (chartH - 10));
            int bx = x + 10 + i * (bw + gap);
            p.fillRect(bx, y + 30 + (chartH - bh), bw, bh, rgb(0x5b, 0x8c, 0xc4));
            char val[16];
            snprintf(val, sizeof val, "%d", values_[i]);
            p.textCentered(val, bx + bw / 2, y + 30 + (chartH - bh) - 14, 10, rgb(0xe8, 0xef, 0xf7));
            p.textCentered(labels_[i], bx + bw / 2, y + 34 + chartH, 10, rgb(0x9a, 0xa3, 0xb0));
        }
    }

    // Values are reachable for the test and for a future panel editor.
    const std::vector<int>& values() const { return values_; }

private:
    bool open_ = false;
    ToolContext* ctx_ = nullptr;
    std::vector<int> values_;
    std::vector<int> bars_;
    std::vector<std::string> labels_;
    std::string error_;
};

ToolRegistrar gChartRegistrar("chart", []() -> ToolModule* { return new ChartTool(); });

} // namespace
} // namespace goby
