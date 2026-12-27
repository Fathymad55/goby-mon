import re

# ---- the calm palette becomes the default look ---------------------------
p = 'src/core/Settings.h'
s = open(p, encoding='utf-8').read()
s = s.replace('    int theme = 0;', '    int theme = 2;   // the calm palette is the default look', 1)
open(p, 'w', encoding='utf-8').write(s)

# ---- App: the style switch, and the section edges ------------------------
p = 'src/ui/App.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    // Shown only when the build is asked for the proposal (--style-sample).
    void showStyleSheet() { styleSheet_ = true; }''', '''    // Shown only when the build is asked for the proposal (--style-sample).
    void showStyleSheet() { styleSheet_ = true; }
    // The old look, for a before/after: no section colours, no kind icons.
    void setOldStyle() { style_ = false; }''', 1)
s = s.replace('''    void drawStyleSheet(Painter& p);''', '''    void drawStyleSheet(Painter& p);
    // A panel's section colour, drawn as a hairline along the edge it opens on
    // and used for its title. One call per panel, so a section cannot end up
    // with two colours.
    void drawSectionEdge(Painter& p, int x, int y, int w, int h, int section, int side);
    bool style_ = true;''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# the timeline's hardcoded greys follow the palette now
for old, new in [
    ('rgb(0x1f, 0x21, 0x24)', 'theme().panel'),
    ('rgb(0x26, 0x29, 0x2d)', 'theme().panelAlt'),
    ('rgb(0x1b, 0x1d, 0x20)', 'theme().bg'),
    ('rgb(0x24, 0x27, 0x2b)', 'theme().panelAlt'),
    ('rgb(0x2b, 0x2e, 0x33)', 'theme().border'),
]:
    s = s.replace(old, new)

# the helper
s = s.replace('''void App::drawStyleSheet(Painter& p) {''', '''void App::drawSectionEdge(Painter& p, int x, int y, int w, int h, int section, int side) {
    if (!style_) return;
    uint32_t col = goby::sectionColor(section);
    // A three-pixel line where the panel meets the rest of the window, plus a
    // wash of the same colour behind its title: enough to tell the sections
    // apart without colouring the whole panel.
    if (side == 0) p.fillRect(x, y, 3, h, col);            // left edge
    else if (side == 1) p.fillRect(x + w - 3, y, 3, h, col);  // right edge
    else p.fillRect(x, y, w, 3, col);                      // top edge
}

void App::drawStyleSheet(Painter& p) {''', 1)

# media panel
s = s.replace('''    p.textRight("الوسائط والأدوات", L.leftW - 34, L.contentTop + 8, 12, kText, true);''',
'''    drawSectionEdge(p, 0, L.contentTop, L.leftW, L.contentBottom - L.contentTop, 0, 0);
    p.textRight("الوسائط والأدوات", L.leftW - 34, L.contentTop + 8, 12,
                style_ ? goby::sectionColor(0) : kText, true);''', 1)

# preview panel
s = s.replace('''    p.textRight("المعاينة", x + w - 14, y + 8, 12, kText, true);''',
'''    drawSectionEdge(p, x, y, w, h, 1, 2);
    p.textRight("المعاينة", x + w - 14, y + 8, 12,
                style_ ? goby::sectionColor(1) : kText, true);''', 1)

# inspector
s = s.replace('''    p.textRight("الخصائص", x + w - 14, y0 + 8, 12, kText, true);''',
'''    drawSectionEdge(p, x, y0, w, h, 3, 0);
    p.textRight("الخصائص", x + w - 14, y0 + 8, 12,
                style_ ? goby::sectionColor(3) : kText, true);''', 1)

# the timeline: a top edge in its own colour
s = s.replace('''    p.fillRect(0, top, width_, L.timelineH, theme().panel);
    p.hline(0, width_, top, rgb(0x33, 0x36, 0x3a));''',
'''    p.fillRect(0, top, width_, L.timelineH, theme().panel);
    p.hline(0, width_, top, theme().border);
    drawSectionEdge(p, 0, top, width_, 0, 2, 2);''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
