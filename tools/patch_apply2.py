p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---- the track label carries the kind it holds --------------------------
old = '''            p.fillRoundRect(labelX, ty + 4, labelW, 18, 4, kindColor);
            std::string tn = p.fitText(tr.name, 10, labelW - 6, true);
            p.textCentered(tn, labelX + labelW / 2, ty + 6, 10, rgb(0x12, 0x15, 0x18), true);'''
new = '''            p.fillRoundRect(labelX, ty + 4, labelW, 18, 4, kindColor);
            std::string tn = p.fitText(tr.name, 10, labelW - 6, true);
            p.textCentered(tn, labelX + labelW / 2, ty + 6, 10, rgb(0x12, 0x15, 0x18), true);
            // The kind of thing the row holds, drawn from the same item icon the
            // clip badge uses, so the row and its clips agree.
            if (style_) {
                Icon kicon = tr.kind == TrackKind::Audio ? Icon::ItemAudio : Icon::ItemVideo;
                drawIcon(p, kicon, labelX + labelW + 2, ty + 7, 12,
                         tr.kind == TrackKind::Audio ? goby::itemColor(1) : goby::itemColor(0));
            }'''
assert old in s
s = s.replace(old, new, 1)

# ---- every clip says what it is ----------------------------------------
old = '''                struct Badge { std::string text; uint32_t bg; Icon icon; };
                std::vector<Badge> list;'''
new = '''                struct Badge { std::string text; uint32_t bg; Icon icon; };
                std::vector<Badge> list;
                if (style_) {
                    // The kind first, so it is the leftmost badge and reads like
                    // a label on the clip rather than another status.
                    int kindIdx = c.type == ClipType::Text ? 2
                                : c.type == ClipType::Image ? 3
                                : c.type == ClipType::Chart ? 4
                                : c.kind == TrackKind::Audio ? 1 : 0;
                    Icon kicon = c.type == ClipType::Text ? Icon::ItemText
                               : c.type == ClipType::Image ? Icon::ItemImage
                               : c.type == ClipType::Chart ? Icon::ItemChart
                               : c.kind == TrackKind::Audio ? Icon::ItemAudio : Icon::ItemVideo;
                    list.push_back({"", goby::itemColor(kindIdx), kicon});
                }'''
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)

# ---- the old look, for a before/after ----------------------------------
p = 'src/main.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''        else if (a == "--style-sample") styleSample = true;''',
'''        else if (a == "--style-sample") styleSample = true;
        else if (a == "--style-old") styleOld = true;''', 1)
s = s.replace('''    bool styleSample = false;''', '''    bool styleSample = false;
    bool styleOld = false;''', 1)
s = s.replace('''    if (styleSample) {''', '''    if (styleOld) {
        app.setOldStyle();
        goby::setTheme(0);
    }
    if (styleSample) {''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
