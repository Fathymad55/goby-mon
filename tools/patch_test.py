p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
anchor = """    int previewFrameXForTest() const { return previewFrame_[0]; }"""
add = """    // Where a handle of the selected layer sits on screen, so a test can press
    // exactly on it instead of guessing at pixels.
    bool layerHandlePointForTest(int handle, int* x, int* y) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        Clip* c = selectedClip();
        if (!c || handle < 0 || handle > 8) return false;
        int cx, cy, hw, hh;
        double rot;
        layerBox(*c, &cx, &cy, &hw, &hh, &rot);
        if (handle < 8) {
            static const double ux[8] = {-1, 0, 1, 1, 1, 0, -1, -1};
            static const double uy[8] = {-1, -1, -1, 0, 1, 1, 1, 0};
            double a = rot * 3.14159265358979 / 180.0;
            double dx = ux[handle] * hw, dy = uy[handle] * hh;
            *x = cx + (int)std::lround(dx * std::cos(a) - dy * std::sin(a));
            *y = cy + (int)std::lround(dx * std::sin(a) + dy * std::cos(a));
        } else {
            double a = rot * 3.14159265358979 / 180.0;
            *x = cx + (int)std::lround(-(hh + 26) * std::sin(a));
            *y = cy + (int)std::lround(-(hh + 26) * std::cos(a));
        }
        return true;
    }
    int previewFrameXForTest() const { return previewFrame_[0]; }"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
open(p, 'w').write(s)
print('hook ok')

p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
anchor2 = """                          "the pan tool moves the view and leaves the clip where it is", pandet2);"""
add2 = anchor2 + """

                    // The transform overlay: the box is on the picture, and its
                    // handles really move, resize and turn the selected layer.
                    t.selectFirstClipForTest();
                    Clip* lc = t.selectedClipForTest();
                    const double px0 = lc ? lc->posX : -1.0;
                    const double py0 = lc ? lc->posY : -1.0;
                    const double sc0 = lc ? lc->scale : -1.0;
                    const double rt0 = lc ? lc->rotation : -1.0;
                    int cx0 = 0, cy0 = 0;
                    t.previewCentreForTest(&cx0, &cy0);
                    // move: press the middle and drag right
                    t.layerDragForTest(cx0, cy0, cx0 + 40, cy0);
                    lc = t.selectedClipForTest();
                    const double px1 = lc ? lc->posX : -1.0;
                    const bool moved = px1 > px0 + 0.02;
                    t.undoForTest();
                    t.selectFirstClipForTest();
                    lc = t.selectedClipForTest();
                    const double pxUndo = lc ? lc->posX : -1.0;
                    // resize: press the bottom-right handle and pull outwards
                    t.selectFirstClipForTest();
                    int hx = 0, hy = 0;
                    bool haveHandle = t.layerHandlePointForTest(4, &hx, &hy);
                    t.layerDragForTest(hx, hy, hx + 70, hy + 40);
                    lc = t.selectedClipForTest();
                    const double sc1 = lc ? lc->scale : -1.0;
                    t.undoForTest();
                    t.selectFirstClipForTest();
                    lc = t.selectedClipForTest();
                    const double sc2 = lc ? lc->scale : -1.0;
                    // rotate: press the rotation handle and swing to the side
                    t.selectFirstClipForTest();
                    int rx = 0, ry = 0;
                    bool haveRot = t.layerHandlePointForTest(8, &rx, &ry);
                    t.layerDragForTest(rx, ry, rx + 80, ry + 80);
                    lc = t.selectedClipForTest();
                    const double rt1 = lc ? lc->rotation : -1.0;
                    char tdet2[260];
                    snprintf(tdet2, sizeof tdet2,
                             "move %.2f->%.2f undo %.2f, scale %.2f->%.2f undo %.2f, rot %.1f->%.1f",
                             px0, px1, pxUndo, sc0, sc1, sc2, rt0, rt1);
                    check(moved && std::fabs(pxUndo - px0) < 1e-6 && haveHandle &&
                              sc1 > sc0 + 0.02 && std::fabs(sc2 - sc0) < 1e-6 && haveRot &&
                              std::fabs(rt1 - rt0) > 5.0,
                          "the handles move, resize and turn the layer, and undo puts it back",
                          tdet2);
                    (void)py0;"""
assert s.count(anchor2) == 1
s = s.replace(anchor2, add2, 1)
open(p, 'w').write(s)
print('test ok')
