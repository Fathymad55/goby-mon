p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---- inspector: fixed header, scrolling body, a scrollbar you can drag ----
old_head = '''void App::drawInspector(Painter& p, const Layout& L) {
    int w = L.rightW, x = width_ - w, y = L.contentTop, h = L.contentBottom - L.contentTop;
    p.fillRect(x, y, w, h, kPanel);
    p.vline(x, y, y + h, kBorder);
    p.fillRect(x, y, w, 30, kPanelAlt);
    y -= inspectorScroll_;
    p.hline(x, x + w, y + 29, kBorder);
    p.fillRoundRect(x + 12, y + 9, 12, 12, 3, kGreen);
    p.textRight("الخصائص", x + w - 14, y + 8, 12, kText, true);
'''
new_head = '''void App::drawInspector(Painter& p, const Layout& L) {
    int w = L.rightW, x = width_ - w, y0 = L.contentTop, h = L.contentBottom - L.contentTop;
    p.fillRect(x, y0, w, h, kPanel);
    p.vline(x, y0, y0 + h, kBorder);
    // The title bar stays put; only the body below it scrolls.
    p.fillRect(x, y0, w, 30, kPanelAlt);
    p.hline(x, x + w, y0 + 29, kBorder);
    p.fillRoundRect(x + 12, y0 + 9, 12, 12, 3, kGreen);
    p.textRight("الخصائص", x + w - 14, y0 + 8, 12, kText, true);
    const int bodyTop = y0 + 30;
    int y = bodyTop - inspectorScroll_;
'''
assert old_head in s
s = s.replace(old_head, new_head, 1)

old_tail = '''    p.textRight(src, x + w - 14, ry + 20, 12, kText);
}
'''
new_tail = '''    p.textRight(src, x + w - 14, ry + 20, 12, kText);

    // How far the body runs, so the wheel stops at the end and the thumb is
    // the right size. The body is clipped: nothing spills over the title bar.
    inspectorContentH_ = ry + 30 + inspectorScroll_ - bodyTop;
    inspectorViewH_ = h - 30;
    int maxS = std::max(0, inspectorContentH_ - inspectorViewH_);
    if (inspectorScroll_ > maxS) inspectorScroll_ = maxS;
    if (maxS > 0) {
        int trackY = bodyTop + 4, trackH = inspectorViewH_ - 8;
        int barH = std::max(30, trackH * inspectorViewH_ / std::max(1, inspectorContentH_));
        int barY = trackY + (trackH - barH) * inspectorScroll_ / maxS;
        p.fillRoundRect(x + w - 8, trackY, 5, trackH, 2, rgb(0x1b, 0x20, 0x27));
        p.fillRoundRect(x + w - 8, barY, 5, barH, 2, rgb(0x4a, 0x54, 0x62));
    }
}
'''
assert old_tail in s
s = s.replace(old_tail, new_tail, 1)

# ---- wheel: clamp against the real content height ------------------------
old_wheel = '''                inspectorScroll_ = std::max(0, inspectorScroll_ - ev.wheel * 40);'''
new_wheel = '''                int maxS = std::max(0, inspectorContentH_ - inspectorViewH_);
                inspectorScroll_ = std::max(0, std::min(maxS, inspectorScroll_ - ev.wheel * 40));'''
assert old_wheel in s
s = s.replace(old_wheel, new_wheel, 1)

# ---- press on the bar drags it ------------------------------------------
old_press = '''            if (drag_ == Drag::Slider || typingParam_ != 0) break;'''
new_press = '''            // The inspector's scrollbar is a control: grab it and it follows.
            if (ev.x >= width_ - 12 && ev.y >= L.contentTop + 30 &&
                inspectorContentH_ > inspectorViewH_) {
                int maxS = std::max(0, inspectorContentH_ - inspectorViewH_);
                int trackY = L.contentTop + 34, trackH = inspectorViewH_ - 8;
                int barH = std::max(30, trackH * inspectorViewH_ / std::max(1, inspectorContentH_));
                int barY = trackY + (trackH - barH) * inspectorScroll_ / maxS;
                if (ev.y >= barY && ev.y < barY + barH) {
                    drag_ = Drag::InspScroll;
                    inspDragGrab_ = ev.y - barY;
                    inspDragTrackH_ = trackH - barH;
                    inspDragMax_ = maxS;
                } else {
                    drag_ = Drag::InspScroll;
                    inspDragGrab_ = barH / 2;
                    inspDragTrackH_ = trackH - barH;
                    inspDragMax_ = maxS;
                    inspectorScroll_ = std::max(0, std::min(maxS,
                        (ev.y - trackY - barH / 2) * maxS / std::max(1, trackH - barH)));
                }
                dirty_ = true;
                break;
            }
            if (drag_ == Drag::Slider || typingParam_ != 0) break;'''
assert old_press in s
s = s.replace(old_press, new_press, 1)

# ---- motion for the drag ------------------------------------------------
old_motion = '''            if (drag_ == Drag::Slider) {
                int dx = ev.x - (int)dragGrab_;
                double want = sliderValueFromDrag(sliderStartVal_, sliderLo_, sliderHi_,
                                                  sliderStep_, dx, ev.shift);'''
new_motion = '''            if (drag_ == Drag::InspScroll) {
                int off = ev.y - (int)inspDragGrab_ - (L.contentTop + 34);
                inspectorScroll_ = std::max(0, std::min((int)inspDragMax_,
                    off * (int)inspDragMax_ / std::max(1, (int)inspDragTrackH_)));
                dirty_ = true;
            } else if (drag_ == Drag::Slider) {
                int dx = ev.x - (int)dragGrab_;
                double want = sliderValueFromDrag(sliderStartVal_, sliderLo_, sliderHi_,
                                                  sliderStep_, dx, ev.shift);'''
assert old_motion in s
s = s.replace(old_motion, new_motion, 1)
open(p, 'w', encoding='utf-8').write(s)

h = 'src/ui/App.h'
t = open(h, encoding='utf-8').read()
t = t.replace('''        PathKey      // dragging one motion-path point in the preview
    };''', '''        PathKey,     // dragging one motion-path point in the preview
        InspScroll   // dragging the inspector's scrollbar
    };''', 1)
t = t.replace('''    int inspectorScroll_ = 0;     // pixels scrolled inside the inspector''',
'''    int inspectorScroll_ = 0;     // pixels scrolled inside the inspector
    int inspectorContentH_ = 0, inspectorViewH_ = 0;   // measured each frame
    double inspDragGrab_ = 0, inspDragTrackH_ = 1, inspDragMax_ = 0;''', 1)
open(h, 'w', encoding='utf-8').write(t)
print('ok')
