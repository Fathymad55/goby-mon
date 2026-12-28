c = '/workspace/goby-native/src/ui/App.cpp'
s = open(c).read()

start = s.index("    canvasBtn_.clear();\n    {\n        int ty2 = y + 6, tx2 = x + 14;")
end_marker = "    y += 30;\n    h -= 30;\n\n    int pad = 22;"
end = s.index(end_marker)
new_block = '''    canvasBtn_.clear();
    int barH = 30;
    {
        struct ChipSpec { int id; std::string label; bool on; int minW; int gapBefore; };
        char zl[16];
        snprintf(zl, sizeof zl, "%.0f%%", previewZoom_ * 100.0);
        std::vector<ChipSpec> specs = {
            {1, "تحديد", canvasTool_ == 0, 52, 0},
            {2, "تحريك", canvasTool_ == 1, 52, 0},
            {8, "قص", canvasTool_ == 2, 44, 0},
            {9, "منظور", canvasTool_ == 3, 58, 0},
            {10, "إعدادات المعاينة ▾", canvasDrop_ == 0, 132, 0},
            {3, "-", false, 26, 10},
            {4, zl, false, 54, 0},
            {5, "+", false, 26, 0},
            {6, "ملاءمة", false, 58, 0},
            {7, "1:1", false, 44, 0},
        };
        // The row wraps inside the panel instead of running out of it. At a
        // narrow window the zoom buttons drop to a second row and the picture
        // starts below them; nothing is ever drawn outside the panel.
        int availW = w - 28;
        int rows = 1, runW = 0;
        for (const auto& sp : specs) {
            int cw = std::max(sp.minW, p.textWidth(sp.label, 12, true) + 20);
            int add = (runW == 0 ? cw : cw + 6 + sp.gapBefore);
            if (runW > 0 && runW + add > availW) { ++rows; runW = cw; }
            else runW += add;
        }
        barH = rows * 26 + 4;
        p.fillRect(x + 1, y, w - 2, barH, kPanelAlt);
        p.hline(x, x + w, y + barH, kBorder);
        int ty2 = y + 4, tx2 = x + 14;
        auto chip = [&](int id, const std::string& label, bool on, int minW, int gapBefore) {
            int cw = std::max(minW, p.textWidth(label, 12, true) + 20);
            if (tx2 > x + 14 && tx2 + gapBefore + cw > x + w - 14) {
                tx2 = x + 14;
                ty2 += 26;
            } else {
                tx2 += gapBefore;
            }
            bool hover = mouseX_ >= tx2 && mouseX_ < tx2 + cw && mouseY_ >= ty2 &&
                         mouseY_ < ty2 + 22;
            p.fillRoundRect(tx2, ty2, cw, 22, 5,
                            on ? kAccent : (hover ? rgb(0x3a, 0x40, 0x48) : rgb(0x2c, 0x31, 0x37)));
            p.textCentered(label, tx2 + cw / 2, ty2 + 4, 12, on ? rgb(0x0d, 0x10, 0x14) : kText,
                           true);
            canvasBtn_.push_back({id, tx2, ty2, cw, 22});
            tx2 += cw + 6;
        };
        for (const auto& sp : specs) chip(sp.id, sp.label, sp.on, sp.minW, sp.gapBefore);
        // The list hangs under its own chip, inside the panel, and is drawn at
        // the very end of the preview so the picture can never paint over it.
        canvasDropRect_[0] = 0;
        if (canvasDrop_ == 0) {
            for (const auto& b : canvasBtn_) {
                if (b.id != 10) continue;
                int ow2 = std::max(132, b.w);
                int ox2 = b.x + b.w - ow2;
                ox2 = std::max(x + 4, std::min(ox2, x + w - ow2 - 4));
                canvasDropRect_[0] = ox2;
                canvasDropRect_[1] = b.y + b.h + 2;
                canvasDropRect_[2] = ow2;
                canvasDropRect_[3] = 24 * 5 + 6;
                break;
            }
        }
    }
    y += barH;
    h -= barH;

    int pad = 22;'''
s = s[:start] + new_block + s[end + len(end_marker) - len("    int pad = 22;"):]

tail = '''        p.text("تشغيل", vx + 152, vy + 15, 12, rgb(0x9d, 0xe0, 0xb8));
    }
}'''
assert s.count(tail) == 1, s.count(tail)
new_tail = '''        p.text("تشغيل", vx + 152, vy + 15, 12, rgb(0x9d, 0xe0, 0xb8));
    }
    // ---- the canvas options list, over the picture it acts on --------------
    if (canvasDrop_ == 0 && canvasDropRect_[0] > 0) {
        p.clearClip();
        int ox2 = canvasDropRect_[0], oy = canvasDropRect_[1];
        int ow2 = canvasDropRect_[2];
        p.fillRect(ox2, oy, ow2, canvasDropRect_[3], rgb(0x1e, 0x22, 0x27));
        struct Opt { const char* label; int id; bool on; };
        Opt opts[5] = {{"خطوط الأثلاث", 20, thirds_},
                       {"شبكة", 21, grid_},
                       {"مناطق الأمان", 22, safeAreas_},
                       {"خلفية الكانفس", 23, canvasBg_ != 0},
                       {"مقاس المشروع", 24, false}};
        for (const auto& o : opts) {
            p.fillRect(ox2 + 2, oy + 3, ow2 - 4, 20,
                       o.on ? rgb(0x2c, 0x4a, 0x38) : rgb(0x26, 0x2b, 0x31));
            p.textRight(std::string(o.on ? "✓ " : "") + o.label, ox2 + ow2 - 8, oy + 6, 11,
                        o.on ? rgb(0xa8, 0xe6, 0xc2) : kText);
            canvasBtn_.push_back({o.id, ox2, oy, ow2, 22});
            oy += 24;
        }
        p.strokeRect(ox2, canvasDropRect_[1], ow2, canvasDropRect_[3], kBorder);
    }
}'''
s = s.replace(tail, new_tail, 1)
open(c, 'w').write(s)
print('cpp patched')
