p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
s = s.replace("""        LayerRotate, // dragging its rotation handle""",
"""        LayerRotate, // dragging its rotation handle
        LayerCrop,   // dragging one of the crop edges""", 1)
s = s.replace("""    int layerHandle_ = -1;          // 0..7 around the box, 8 is the rotation handle""",
"""    int layerHandle_ = -1;          // 0..7 around the box, 8 is the rotation handle
    double dragStartCrop_ = 0.0;""", 1)
s = s.replace("""    double previewPanForTest() const { return previewPanX_; }""",
"""    double previewPanForTest() const { return previewPanX_; }
    // A crop drag on the left edge of the selected layer, driven by the mouse.
    void cropDragForTest(int dx) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        Clip* c = selectedClip();
        if (!c) return;
        int cx, cy, hw, hh;
        double rot;
        layerBox(*c, &cx, &cy, &hw, &hh, &rot);
        canvasTool_ = 2;
        int ex = cx - hw + 1, ey = cy;
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = ex;
        down.y = ey;
        handleEvent(down);
        InputEvent move;
        move.type = InputEvent::MouseMove;
        move.x = ex + dx;
        move.y = ey;
        handleEvent(move);
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = ex + dx;
        up.y = ey;
        handleEvent(up);
        canvasTool_ = 0;
    }""", 1)
open(p, 'w').write(s)
print('h ok')

p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

# toolbar: a third tool
s = s.replace('''        chip(2, "تحريك", canvasTool_ == 1, 52);''',
'''        chip(2, "تحريك", canvasTool_ == 1, 52);
        chip(8, "قص", canvasTool_ == 2, 44);''', 1)
s = s.replace('''                    case 2: canvasTool_ = 1; break;''',
'''                    case 2: canvasTool_ = 1; break;
                    case 8: canvasTool_ = 2; break;''', 1)

# press: the crop edges own the picture when the crop tool is on
old = """            // The select tool works on the layer: a handle resizes or turns it,"""
new = """            // The crop tool: the four edges of the layer's box are the handles,
            // and a drag moves one of them. The file is never touched.
            if (canvasTool_ == 2 && previewFrame_[2] > 0 &&
                ev.y >= previewFrame_[1] - 14 && ev.y < previewFrame_[1] + previewFrame_[3] + 14 &&
                ev.x >= previewFrame_[0] - 14 && ev.x < previewFrame_[0] + previewFrame_[2] + 14) {
                if (Clip* cc = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*cc, &cx2, &cy2, &hw2, &hh2, &rot2);
                    int edge = -1;
                    if (std::abs(ev.x - (cx2 - hw2)) <= 14) edge = 0;
                    else if (std::abs(ev.x - (cx2 + hw2)) <= 14) edge = 1;
                    else if (std::abs(ev.y - (cy2 - hh2)) <= 14) edge = 2;
                    else if (std::abs(ev.y - (cy2 + hh2)) <= 14) edge = 3;
                    if (edge >= 0) {
                        pushUndo();
                        layerHandle_ = edge;
                        dragStartCrop_ = edge == 0 ? cc->cropL : edge == 1 ? cc->cropR
                                       : edge == 2 ? cc->cropT : cc->cropB;
                        previewPanGrabX_ = ev.x;
                        previewPanGrabY_ = ev.y;
                        drag_ = Drag::LayerCrop;
                        return;
                    }
                }
            }
            // The select tool works on the layer: a handle resizes or turns it,"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# move: the crop edge follows the pointer, as a fraction of the box
old2 = """            } else if (drag_ == Drag::LayerMove) {"""
new2 = """            } else if (drag_ == Drag::LayerCrop) {
                if (Clip* cc = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*cc, &cx2, &cy2, &hw2, &hh2, &rot2);
                    double spanX = std::max(8.0, (double)hw2 * 2.0);
                    double spanY = std::max(8.0, (double)hh2 * 2.0);
                    double v = dragStartCrop_;
                    if (layerHandle_ == 0)
                        v += (ev.x - (int)previewPanGrabX_) / spanX;
                    else if (layerHandle_ == 1)
                        v -= (ev.x - (int)previewPanGrabX_) / spanX;
                    else if (layerHandle_ == 2)
                        v += (ev.y - (int)previewPanGrabY_) / spanY;
                    else
                        v -= (ev.y - (int)previewPanGrabY_) / spanY;
                    v = std::max(0.0, std::min(0.45, v));
                    if (layerHandle_ == 0) cc->cropL = v;
                    else if (layerHandle_ == 1) cc->cropR = v;
                    else if (layerHandle_ == 2) cc->cropT = v;
                    else cc->cropB = v;
                    dirty_ = true;
                }
            } else if (drag_ == Drag::LayerMove) {"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

# draw: the crop edges, only while the crop tool is on
old3 = """void App::drawTransformOverlay(Painter& p) {
    Clip* c = selectedClip();
    if (!c || c->type == ClipType::Audio) return;"""
new3 = """void App::drawTransformOverlay(Painter& p) {
    Clip* c = selectedClip();
    if (!c || c->type == ClipType::Audio) return;
    if (canvasTool_ == 2) {
        // The crop tool marks the four edges it can pull in, and shows how much
        // is already taken off each side.
        int bx, by, bhw, bhh;
        double brot;
        layerBox(*c, &bx, &by, &bhw, &bhh, &brot);
        const uint32_t cropLine = rgb(0xf0, 0xc8, 0x8a);
        p.fillRect(bx - bhw - 2, by - bhh, 4, bhh * 2, cropLine);
        p.fillRect(bx + bhw - 2, by - bhh, 4, bhh * 2, cropLine);
        p.fillRect(bx - bhw, by - bhh - 2, bhw * 2, 4, cropLine);
        p.fillRect(bx - bhw, by + bhh - 2, bhw * 2, 4, cropLine);
        char cl[64];
        snprintf(cl, sizeof cl, "قص %.0f/%.0f/%.0f/%.0f", c->cropL * 100, c->cropR * 100,
                 c->cropT * 100, c->cropB * 100);
        p.textRight(cl, bx + bhw, by - bhh - 20, 11, cropLine, true);
        return;
    }"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)

# the overlay must draw with the crop tool too
s = s.replace("""            if (canvasTool_ == 0) drawTransformOverlay(p);""",
"""            if (canvasTool_ == 0 || canvasTool_ == 2) drawTransformOverlay(p);""", 1)
open(p, 'w').write(s)
print('crop ui ok')
