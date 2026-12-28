p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
s = s.replace("""        LayerCrop,   // dragging one of the crop edges""",
"""        LayerCrop,   // dragging one of the crop edges
        LayerPin,    // dragging one corner of a corner-pinned layer""", 1)
s = s.replace("""    double dragStartCrop_ = 0.0;""",
"""    double dragStartCrop_ = 0.0;
    // Where a corner was when the pin drag started, in frame fractions.
    double dragStartPinX_ = 0.0, dragStartPinY_ = 0.0;
    // The four corners of a pinned layer on screen, for drawing and hit-testing.
    void pinCorners(const Clip& c, int xs[4], int ys[4]);
    void pinDragForTest(int corner, int dx, int dy) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        Clip* c = selectedClip();
        if (!c) return;
        int xs[4], ys[4];
        pinCorners(*c, xs, ys);
        canvasTool_ = 3;
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = xs[corner];
        down.y = ys[corner];
        handleEvent(down);
        InputEvent move;
        move.type = InputEvent::MouseMove;
        move.x = xs[corner] + dx;
        move.y = ys[corner] + dy;
        handleEvent(move);
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = xs[corner] + dx;
        up.y = ys[corner] + dy;
        handleEvent(up);
        canvasTool_ = 0;
    }""", 1)
open(p, 'w').write(s)
print('h ok')

p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

# toolbar button
s = s.replace('''        chip(8, "قص", canvasTool_ == 2, 44);''',
'''        chip(8, "قص", canvasTool_ == 2, 44);
        chip(9, "منظور", canvasTool_ == 3, 58);''', 1)
s = s.replace('''                    case 8: canvasTool_ = 2; break;''',
'''                    case 8: canvasTool_ = 2; break;
                    case 9: canvasTool_ = 3; break;''', 1)

# the corners of the layer, in screen pixels
anchor = """void App::drawTransformOverlay(Painter& p) {"""
add = """void App::pinCorners(const Clip& c, int xs[4], int ys[4]) {
    int cx, cy, hw, hh;
    double rot;
    layerBox(c, &cx, &cy, &hw, &hh, &rot);
    const int ow = std::max(1, previewFrame_[2]);
    const int oh = std::max(1, previewFrame_[3]);
    const int lx = cx - hw, ty2 = cy - hh, rx = cx + hw, by = cy + hh;
    xs[0] = lx + (int)std::lround(c.pin[0] * ow);
    ys[0] = ty2 + (int)std::lround(c.pin[1] * oh);
    xs[1] = rx + (int)std::lround(c.pin[2] * ow);
    ys[1] = ty2 + (int)std::lround(c.pin[3] * oh);
    xs[2] = rx + (int)std::lround(c.pin[4] * ow);
    ys[2] = by + (int)std::lround(c.pin[5] * oh);
    xs[3] = lx + (int)std::lround(c.pin[6] * ow);
    ys[3] = by + (int)std::lround(c.pin[7] * oh);
}

void App::drawTransformOverlay(Painter& p) {"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)

# draw the pin quad
old2 = """    if (canvasTool_ == 2) {"""
new2 = """    if (canvasTool_ == 3) {
        // The pin tool shows the quad it will warp the picture into, with a
        // square on each corner.
        int xs[4], ys[4];
        pinCorners(*c, xs, ys);
        const uint32_t pinLine = rgb(0xf0, 0xc8, 0x8a);
        for (int i = 0; i < 4; ++i) {
            int j = (i + 1) % 4;
            p.line(xs[i], ys[i], xs[j], ys[j], pinLine);
        }
        for (int i = 0; i < 4; ++i) {
            p.fillRect(xs[i] - 5, ys[i] - 5, 10, 10, rgb(0xf2, 0xf6, 0xfa));
            p.fillRect(xs[i] - 5, ys[i] - 5, 10, 1, pinLine);
            p.fillRect(xs[i] - 5, ys[i] + 4, 10, 1, pinLine);
        }
        return;
    }
    if (canvasTool_ == 2) {"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

# press: the corner handles own the picture
old3 = """            // The crop tool: the four edges of the layer's box are the handles,"""
new3 = """            // The corner pin tool: each corner is its own handle.
            if (canvasTool_ == 3 && previewFrame_[2] > 0) {
                if (Clip* pc2 = selectedClip()) {
                    int xs[4], ys[4];
                    pinCorners(*pc2, xs, ys);
                    for (int i = 0; i < 4; ++i) {
                        if (std::abs(ev.x - xs[i]) <= 12 && std::abs(ev.y - ys[i]) <= 12) {
                            pushUndo();
                            layerHandle_ = i;
                            dragStartPinX_ = pc2->pin[i * 2];
                            dragStartPinY_ = pc2->pin[i * 2 + 1];
                            previewPanGrabX_ = ev.x;
                            previewPanGrabY_ = ev.y;
                            drag_ = Drag::LayerPin;
                            return;
                        }
                    }
                }
            }
            // The crop tool: the four edges of the layer's box are the handles,"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)

# move: the corner follows the pointer
old4 = """            } else if (drag_ == Drag::LayerCrop) {"""
new4 = """            } else if (drag_ == Drag::LayerPin) {
                if (Clip* pc2 = selectedClip()) {
                    const int ow = std::max(1, previewFrame_[2]);
                    const int oh = std::max(1, previewFrame_[3]);
                    const int i = std::max(0, std::min(3, layerHandle_));
                    double nx = dragStartPinX_ + (double)(ev.x - (int)previewPanGrabX_) / ow;
                    double ny = dragStartPinY_ + (double)(ev.y - (int)previewPanGrabY_) / oh;
                    pc2->pin[i * 2] = std::max(-0.9, std::min(0.9, nx));
                    pc2->pin[i * 2 + 1] = std::max(-0.9, std::min(0.9, ny));
                    dirty_ = true;
                }
            } else if (drag_ == Drag::LayerCrop) {"""
assert s.count(old4) == 1
s = s.replace(old4, new4, 1)

s = s.replace("""            if (canvasTool_ == 0 || canvasTool_ == 2) drawTransformOverlay(p);""",
"""            if (canvasTool_ == 0 || canvasTool_ == 2 || canvasTool_ == 3)
                drawTransformOverlay(p);""", 1)
open(p, 'w').write(s)
print('pin ui ok')
