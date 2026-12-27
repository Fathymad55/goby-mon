import re

# ---- chart tool: step through the rows -----------------------------------
p = 'src/tools/ChartTool.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''    HotColour, HotLabel, HotFullPreview,
};''', '''    HotColour, HotLabel, HotFullPreview, HotRowPrev, HotRowNext,
};''', 1)
s = s.replace('''            case HotColour: picking_ = !picking_; return;''',
'''            case HotColour: picking_ = !picking_; return;
            case HotRowPrev:
                if (!chart_.rows.empty())
                    selected_ = (selected_ + (int)chart_.rows.size() - 1) % (int)chart_.rows.size();
                return;
            case HotRowNext:
                if (!chart_.rows.empty()) selected_ = (selected_ + 1) % (int)chart_.rows.size();
                return;''', 1)
# the stepper sits right after the name field, so a chart with more rows than
# fit can be walked through one at a time
s = s.replace('''            hot_.push_back({bx - 3, cy + 3, 126, 20, HotLabel});
            bx += 130;''',
'''            hot_.push_back({bx - 3, cy + 3, 126, 20, HotLabel});
            bx += 130;
            // Walk the rows: with more than the six that fit, this is the scroll.
            for (int step = 0; step < 2; ++step) {
                p.fillRoundRect(bx, cy + 3, 20, 20, 3, kBtn);
                p.textCentered(step == 0 ? "\\u25c0" : "\\u25b6", bx + 10, cy + 6, 10, kText);
                hot_.push_back({bx, cy + 3, 20, 20, step == 0 ? HotRowPrev : HotRowNext});
                bx += 22;
            }
            {
                char pos[24];
                snprintf(pos, sizeof pos, "%d/%d", selected_ + 1, (int)chart_.rows.size());
                p.text(pos, bx, cy + 6, 10, kDim);
                bx += p.textWidth(pos, 10) + 8;
            }''', 1)
open(p, 'w', encoding='utf-8').write(s)

# ---- strips wider, taller rows -------------------------------------------
p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''    if (count == 0 || bodyH < 12) return b;
    int bandH = std::max(6, std::min(15, bodyH / (count + 1)));''',
'''    if (count == 0 || bodyH < 12) return b;
    // The strips take the clip's body when they are shown: a point you cannot
    // hit is not a control.
    int bandH = std::max(8, std::min(18, bodyH / count));''', 1)
s = s.replace('''    applyDemoM5();
    trackH_ = 38;''', '''    applyDemoM5();
    trackH_ = 54;''', 1)

# ---- inspector: a scrollbar you can see and drag -------------------------
s = s.replace('''    p.textRight("الخصائص", x + w - 14, y + 8, 12, kText, true);
    if (inspectorScroll_ > 0) {
        // A hairline scroll indicator: the panel scrolls with the wheel.
        p.fillRect(x + w - 3, y + 40, 2, 60, kAccent);
    }''',
'''    p.textRight("الخصائص", x + w - 14, y + 8, 12, kText, true);''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
