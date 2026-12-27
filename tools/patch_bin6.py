p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---- typing in the bin's search field -----------------------------------
s = s.replace('''        case InputEvent::KeyDown: {
            if (openToolModule_ >= 0) {''',
'''        case InputEvent::KeyDown: {
            if (mediaSearchFocus_ && dialogMode_ == DialogMode::None) {
                if (ev.key == Key::Escape) {
                    mediaQuery_.clear();
                    mediaSearchFocus_ = false;
                } else if (ev.key == Key::Delete) {
                    mediaQuery_.clear();
                } else if (ev.key == Key::Return) {
                    mediaSearchFocus_ = false;
                } else if (ev.ch && ev.ch >= 0x20) {
                    // Arabic and Latin both arrive as code points.
                    mediaQuery_ += (char)ev.ch;
                }
                dirty_ = true;
                break;
            }
            if (openToolModule_ >= 0) {''', 1)

# ---- the bin row's own menu ---------------------------------------------
s = s.replace('''    if (styleSheet_) drawStyleSheet(p);''',
'''    if (binMenuRow_ >= 0 && binMenuRow_ < (int)mediaBin_.size()) {
        const MediaItem& m = mediaBin_[binMenuRow_];
        const char* items[2] = {"إضافة عند المؤشر", "حذف من المكتبة"};
        int acts[2] = {ActBinInsertHere, ActBinRemove};
        int iw = 190, ih = 8 + 2 * 28;
        int ix = std::min(binMenuX_, width_ - iw - 8);
        int iy = std::min(binMenuY_, height_ - ih - 8);
        p.fillRect(ix + 2, iy + 3, iw, ih, rgb(0x0b, 0x0d, 0x11));
        p.fillRect(ix, iy, iw, ih, kMenuBg);
        p.strokeRect(ix, iy, iw, ih, kBorder);
        p.textRight(m.name, ix + iw - 12, iy + 4, 10, kTextDim, true);
        for (int i = 0; i < 2; ++i) {
            p.textRight(items[i], ix + iw - 14, iy + 22 + i * 28, 12, kText);
            addHot(ix + 4, iy + 18 + i * 28, iw - 8, 26, acts[i], true);
        }
    }
    if (styleSheet_) drawStyleSheet(p);''', 1)

# any click closes it, unless it landed on one of its rows
s = s.replace('''            dirty_ = true;
            // A slider owns its rect: drag on the track, click the field to type.''',
'''            dirty_ = true;
            if (binMenuRow_ >= 0) {
                bool onMenu = false;
                for (const Hot& h : hots_)
                    if (h.action == ActBinInsertHere || h.action == ActBinRemove)
                        if (ev.x >= h.x && ev.x < h.x + h.w && ev.y >= h.y && ev.y < h.y + h.h)
                            onMenu = true;
                if (!onMenu) {
                    binMenuRow_ = -1;
                    dirty_ = true;
                }
            }
            // A slider owns its rect: drag on the track, click the field to type.''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
