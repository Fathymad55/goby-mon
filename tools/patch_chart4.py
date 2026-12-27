p = 'src/core/Chart.cpp'
s = open(p, encoding='utf-8').read()

# --- 1. wrap a long label onto two lines instead of cutting it ------------
helper = r'''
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

} // namespace
'''
# insert before the end of the anonymous namespace (right before "} // namespace" that
# closes it after computeLayout)
anchor = '''    return L;
}

} // namespace
'''
assert anchor in s
s = s.replace(anchor, '''    return L;
}
''' + helper, 1)

# column labels: two lines
s = s.replace('''                std::string lab = p.fitText(c.rows[i].label, L.lp, std::max(8, L.slot - 4));
                p.textCentered(lab, bx + L.bw / 2, L.baseline + (int)(4 * L.scale), L.lp, dimCol);''',
'''                std::vector<std::string> lines =
                    wrapLabel(p, c.rows[i].label, L.lp, std::max(8, L.slot - 4));
                for (size_t li = 0; li < lines.size() && li < 2; ++li)
                    p.textCentered(lines[li], bx + L.bw / 2,
                                   L.baseline + (int)(4 * L.scale) + (int)li * (L.lp + 1), L.lp,
                                   dimCol);''', 1)

# horizontal bar labels: wrap into the label column
s = s.replace('''                if (c.rtl) {
                    std::string lab = p.fitText(c.rows[i].label, L.lp, lw);
                    p.textRight(lab, x + w - L.pad, by + (L.barH - L.lp) / 2, L.lp, dimCol);
                } else {
                    std::string lab = p.fitText(c.rows[i].label, L.lp, lw);
                    p.text(lab, L.plotX, by + (L.barH - L.lp) / 2, L.lp, dimCol);
                }''',
'''                std::vector<std::string> lines = wrapLabel(p, c.rows[i].label, L.lp, lw);
                for (size_t li = 0; li < lines.size() && li < 2; ++li) {
                    int ly2 = by + (L.barH - L.lp) / 2 + (int)li * (L.lp + 1) -
                              (lines.size() > 1 ? L.lp / 2 : 0);
                    if (c.rtl) p.textRight(lines[li], x + w - L.pad, ly2, L.lp, dimCol);
                    else p.text(lines[li], L.plotX, ly2, L.lp, dimCol);
                }''', 1)

# --- 2. pie and donut: leader lines from the slice to its legend row -------
s = s.replace('''            if (c.showValues && L.legendW > 0) {''',
'''            // A leader from each slice to its legend row: with a dozen slices the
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
            if (c.showValues && L.legendW > 0) {''', 1)

# --- 3. big number: one number per row, not one for the chart -------------
s = s.replace('''        case ChartType::BigNumber: {
            if (n == 0) break;
            int bigPx = (int)std::lround(h * 0.40 * (0.55 + 0.45 * prog));
            std::string v = formatValue(c.rows[0].value, c.decimals);
            uint32_t col = rowColor(c, 0);
            p.textCentered(p.fitText(v, bigPx, L.plotW, true), x + w / 2, L.plotY + L.plotH / 2 - bigPx,
                           bigPx, col, true);
            std::string lab = p.fitText(c.rows[0].label, L.lp, L.plotW);
            p.textCentered(lab, x + w / 2, L.plotY + L.plotH / 2 + (int)(6 * L.scale), L.lp,
                           textCol);
            break;
        }''',
'''        case ChartType::BigNumber: {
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
        }''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
