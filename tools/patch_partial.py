c = '/workspace/goby-native/src/ui/App.cpp'
s = open(c).read()

# 1. draw() learns the partial path.
old = """void App::draw() {
    if (!dirty_) return;
    dirty_ = false;
    hots_.clear();
    sliders_.clear();
    Layout L = layout();
    Painter& p = *painter_;
    p.clear(kBg);"""
new = """void App::draw() {
    if (!dirty_) return;
    dirty_ = false;
    // A partial repaint happens when the playhead is the only thing that moved:
    // the picture, the transport and the timeline are painted again, and the
    // header, the tool column and the inspector keep the pixels they have.
    const bool partial = partialRepaint_;
    partialRepaint_ = false;
    hots_.clear();
    sliders_.clear();
    Layout L = layout();
    Painter& p = *painter_;
    if (!partial) p.clear(kBg);"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

old = """    region(1, 0, 0, width_, L.headerH);
    drawHeader(p, L);
    drawMenuBar(p, L);
    region(2, 0, L.contentTop, L.leftW, L.contentBottom - L.contentTop);
    drawToolsPanel(p, L);
    drawTabStrip(p, L);
    p.clearClip();"""
new = """    if (!partial) {
        region(1, 0, 0, width_, L.headerH);
        drawHeader(p, L);
        drawMenuBar(p, L);
        region(2, 0, L.contentTop, L.leftW, L.contentBottom - L.contentTop);
        drawToolsPanel(p, L);
        drawTabStrip(p, L);
        p.clearClip();
    }"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

old = """    region(4, width_ - L.rightW, L.contentTop, L.rightW, L.contentBottom - L.contentTop);
    drawToolPanel(p, L);
    drawInspector(p, L);
    p.clearClip();"""
new = """    if (!partial) {
        region(4, width_ - L.rightW, L.contentTop, L.rightW, L.contentBottom - L.contentTop);
        drawToolPanel(p, L);
        drawInspector(p, L);
        p.clearClip();
    }"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# 2. Playback is the partial case: only the playhead moved.
old = """    if (t >= model_.duration()) { stopPlayback(); return; }
    retargetIfNeeded();
    dirty_ = true;
}"""
new = """    if (t >= model_.duration()) { stopPlayback(); return; }
    retargetIfNeeded();
    dirty_ = true;
    partialRepaint_ = true;   // the playhead moved, nothing else
}"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(c, 'w').write(s)
print('cpp ok')

h = '/workspace/goby-native/src/ui/App.h'
s = open(h).read()
a = "    bool previewFull_ = false;   // the picture alone, the whole window\n"
assert s.count(a) == 1
s = s.replace(a, a + "    bool partialRepaint_ = false;  // only the picture, transport and timeline\n", 1)

a2 = "    void setPreviewFullForTest(bool on) { previewFull_ = on; dirty_ = true; }\n"
assert s.count(a2) == 1
s = s.replace(a2, a2 + """    void setPlayheadForTest(double t) {
        model_.playhead = t;
        dirty_ = true;
    }
    // One frame the way playback asks for it: only the moving parts repainted.
    void drawPartialForTest() {
        partialRepaint_ = true;
        dirty_ = true;
        draw();
    }
    // A cheap fingerprint of one band of the window, so a check can prove a
    // band was left exactly as it was.
    uint64_t bandChecksumForTest(int x, int y, int w, int h) const {
        uint64_t sum = 0;
        for (int yy = std::max(0, y); yy < std::min(height_, y + h); ++yy)
            for (int xx = std::max(0, x); xx < std::min(width_, x + w); ++xx)
                sum = sum * 1099511628211ull + fb_[(size_t)yy * (size_t)width_ + (size_t)xx];
        return sum;
    }
""", 1)
open(h, 'w').write(s)
print('h ok')
