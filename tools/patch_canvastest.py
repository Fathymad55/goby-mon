h = '/workspace/goby-native/src/ui/App.h'
s = open(h).read()
anchor = "    int lastSnapCountForTest() const { return lastSnapCount_; }\n"
assert s.count(anchor) == 1
add = '''    void setCanvasDropForTest(int id) { canvasDrop_ = id; dirty_ = true; }
    // Pixels of one exact colour inside the picture: how a guide proves it was
    // really drawn, not only switched on in a variable.
    int previewPixelsOfColourForTest(uint32_t colour) {
        int n = 0;
        int fx = previewFrame_[0], fy = previewFrame_[1];
        int fw = previewFrame_[2], fh = previewFrame_[3];
        for (int yy = std::max(0, fy); yy < std::min(height_, fy + fh); ++yy) {
            for (int xx = std::max(0, fx); xx < std::min(width_, fx + fw); ++xx) {
                if (fb_[(size_t)yy * (size_t)width_ + (size_t)xx] == colour) ++n;
            }
        }
        return n;
    }
    // The wheel over the picture zooms the view around the pointer, and never
    // the frame it renders.
    double wheelOverPreviewForTest(int notches) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        int cx = previewFrame_[0] + previewFrame_[2] / 2;
        int cy = previewFrame_[1] + previewFrame_[3] / 2;
        for (int i = 0; i < std::abs(notches); ++i) {
            InputEvent ev;
            ev.type = InputEvent::Wheel;
            ev.x = cx;
            ev.y = cy;
            ev.wheel = notches > 0 ? 1 : -1;
            handleEvent(ev);
            draw();
        }
        return previewZoom_;
    }
'''
s = s.replace(anchor, anchor + add, 1)
open(h, 'w').write(s)
print('hooks added')

c = '/workspace/goby-native/src/main.cpp'
s = open(c).read()
anchor2 = '''                    check(std::fabs(panAfter - 60.0) < 1.0 && std::fabs(clipXAfter - clipXBefore) < 1e-9,
                          "the pan tool moves the view and leaves the clip where it is", pandet2);
'''
assert s.count(anchor2) == 1
newtest = anchor2 + '''
                    // The canvas options: the thirds, the grid and the wheel.
                    // Every one of them is proven in the pixels of the picture,
                    // not in a flag that says it was asked for.
                    {
                        const uint32_t kThirds = goby::rgb(0x70, 0x78, 0x84);
                        const uint32_t kGrid = goby::rgb(0x3c, 0x42, 0x4a);
                        t.setPreviewZoomForTest(1.0);
                        if (t.thirdsForTest()) t.setCanvasOptionForTest(0);
                        if (t.gridForTest()) t.setCanvasOptionForTest(1);
                        t.drawnTextsForTest(1280, 800);
                        int noneThirds = t.previewPixelsOfColourForTest(kThirds);
                        int noneGrid = t.previewPixelsOfColourForTest(kGrid);
                        t.setCanvasOptionForTest(0);   // thirds on
                        t.drawnTextsForTest(1280, 800);
                        int onThirds = t.previewPixelsOfColourForTest(kThirds);
                        t.setCanvasOptionForTest(0);   // off again
                        t.setCanvasOptionForTest(1);   // grid on
                        t.drawnTextsForTest(1280, 800);
                        int onGrid = t.previewPixelsOfColourForTest(kGrid);
                        int offThirds = t.previewPixelsOfColourForTest(kThirds);
                        t.setCanvasOptionForTest(1);   // off again
                        char gdet[220];
                        snprintf(gdet, sizeof gdet,
                                 "thirds %d -> %d -> %d, grid %d -> %d", noneThirds, onThirds,
                                 offThirds, noneGrid, onGrid);
                        check(noneThirds == 0 && onThirds > 200 && offThirds == 0 && noneGrid == 0 &&
                                  onGrid > 200,
                              "the thirds and the grid are drawn on the picture and taken off again",
                              gdet);
                        // The wheel zooms the view around the pointer. The frame
                        // it renders keeps its size: the export never changes.
                        t.setPreviewZoomForTest(1.0);
                        t.drawnTextsForTest(1280, 800);
                        size_t pxBefore = t.previewBufferPixelsForTest();
                        int projW = t.projectWidthForTest();
                        int projH = t.projectHeightForTest();
                        double zIn = t.wheelOverPreviewForTest(2);
                        size_t pxAfter = t.previewBufferPixelsForTest();
                        double zOut = t.wheelOverPreviewForTest(-2);
                        char wzdet[220];
                        snprintf(wzdet, sizeof wzdet,
                                 "zoom %.2f -> %.2f, buffer %zu -> %zu, project %dx%d", 1.0, zIn,
                                 pxBefore, pxAfter, projW, projH);
                        check(zIn > 1.2 && zOut < 1.0 && pxBefore == pxAfter && projW == 1920 &&
                                  projH == 1080,
                              "the wheel over the picture zooms the view and not the frame", wzdet);
                        t.setPreviewZoomForTest(1.0);
                        // The options list opens inside the panel, at the
                        // smallest window the program supports, and closes.
                        t.setCanvasDropForTest(0);
                        std::string why;
                        int v = t.layoutViolationsForTest(1024, 700, &why);
                        int items = t.canvasButtonCountForTest();
                        t.setCanvasDropForTest(-1);
                        char ddet[220];
                        snprintf(ddet, sizeof ddet, "%d faults%s%s, %d controls with the list open",
                                 v, why.empty() ? "" : " - ", why.c_str(), items);
                        check(v == 0 && items >= 15,
                              "the canvas options list opens inside the panel and shows its items",
                              ddet);
                    }
'''
s = s.replace(anchor2, newtest, 1)
open(c, 'w').write(s)
print('test added')
