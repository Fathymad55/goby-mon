c = '/workspace/goby-native/src/ui/App.cpp'
s = open(c).read()

# 1. Full-screen: the picture, the whole window, nothing else.
old = """    region(3, L.previewX, L.previewY, L.previewW, L.previewH);
    drawPreview(p, L);"""
new = """    if (previewFull_) {
        // The picture alone, filling the window. F turns it on and off, Esc
        // leaves it; nothing else is drawn while it is on.
        Layout F = L;
        F.previewX = 0;
        F.previewY = 0;
        F.previewW = width_;
        F.previewH = height_;
        region(3, 0, 0, width_, height_);
        drawPreview(p, F);
        p.clearClip();
        return;
    }
    region(3, L.previewX, L.previewY, L.previewW, L.previewH);
    drawPreview(p, L);"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# 2. In full screen the panel header and the toolbar are not drawn: the picture
#    gets the whole window.
old = """void App::drawPreview(Painter& p, const Layout& L) {
    int x = L.previewX, y = L.previewY, w = L.previewW, h = L.previewH;
    p.fillRect(x, y, w, h, kBg);
    p.fillRect(x, y, w, 30, kPanelAlt);"""
new = """void App::drawPreview(Painter& p, const Layout& L) {
    int x = L.previewX, y = L.previewY, w = L.previewW, h = L.previewH;
    const bool full = previewFull_;
    p.fillRect(x, y, w, h, kBg);
    if (full) {
        // Full screen: the frame on the canvas surface, nothing around it.
        int vx0 = x, vy0 = y, vw0 = w, vh0 = h;
        p.fillRect(vx0, vy0, vw0, vh0, theme().previewBg);
        if (model_.canvasBg == 1) p.fillRect(vx0, vy0, vw0, vh0, rgb(0x4a, 0x4e, 0x54));
        else if (model_.canvasBg == 2) p.fillRect(vx0, vy0, vw0, vh0, rgb(0xe6, 0xe6, 0xe6));
        double aspect0 = (double)std::max(16, model_.projectWidth) /
                         (double)std::max(16, model_.projectHeight);
        int ow0 = vw0, oh0 = (int)((double)vw0 / aspect0);
        if (oh0 > vh0) { oh0 = vh0; ow0 = (int)((double)vh0 * aspect0); }
        int fitW0 = ow0, fitH0 = oh0;
        ow0 = std::max(8, (int)std::lround(fitW0 * previewZoom_));
        oh0 = std::max(8, (int)std::lround(fitH0 * previewZoom_));
        int ox0 = vx0 + (vw0 - ow0) / 2 + (int)std::lround(previewPanX_);
        int oy0 = vy0 + (vh0 - oh0) / 2 + (int)std::lround(previewPanY_);
        previewFrame_[0] = ox0;
        previewFrame_[1] = oy0;
        previewFrame_[2] = ow0;
        previewFrame_[3] = oh0;
        previewBuf_.assign((size_t)fitW0 * fitH0, 0xff000000u);
        Painter pp(previewBuf_.data(), fitW0, fitH0);
        pp.setFont(p.font());
        pp.setShaper(&shaper_);
        comp_.render(model_, currentTime(), pp, fitW0, fitH0, 30.0);
        p.setClip(vx0, vy0, vw0, vh0);
        p.drawImageFit(previewBuf_.data(), fitW0, fitH0, ox0, oy0, ow0, oh0);
        p.clearClip();
        return;
    }
    p.fillRect(x, y, w, 30, kPanelAlt);"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# 3. F toggles the full screen, Esc leaves it.
old = """        case InputEvent::KeyDown: {
            if (mediaSearchFocus_ && dialogMode_ == DialogMode::None) {"""
new = """        case InputEvent::KeyDown: {
            // The picture on its own: F takes the whole window, Esc gives it back.
            if (previewFull_ && ev.key == Key::Escape) {
                previewFull_ = false;
                dirty_ = true;
                break;
            }
            if (dialogMode_ == DialogMode::None && !mediaSearchFocus_ && !textFocus() &&
                ev.key == Key::F && !ev.ctrl) {
                previewFull_ = !previewFull_;
                dirty_ = true;
                break;
            }
            if (mediaSearchFocus_ && dialogMode_ == DialogMode::None) {"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(c, 'w').write(s)
print('cpp ok')

h = '/workspace/goby-native/src/ui/App.h'
s = open(h).read()
a = "    int canvasBgForTest() const { return model_.canvasBg; }\n"
assert s.count(a) == 1
s = s.replace(a, a + """    void setPreviewFullForTest(bool on) { previewFull_ = on; dirty_ = true; }
    bool previewFullForTest() const { return previewFull_; }
    // A key press, driven the way the keyboard drives it.
    void keyForTest(int key, char32_t ch = 0) {
        InputEvent ev;
        ev.type = InputEvent::KeyDown;
        ev.key = key;
        ev.ch = ch;
        handleEvent(ev);
        draw();
    }
""", 1)
open(h, 'w').write(s)
print('h hooks ok')
