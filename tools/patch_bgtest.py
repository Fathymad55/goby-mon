c = '/workspace/goby-native/src/main.cpp'
s = open(c).read()
anchor = '''                        check(v == 0 && items >= 15,
                              "the canvas options list opens inside the panel and shows its items",
                              ddet);
'''
assert s.count(anchor) == 1
add = anchor + '''
                        // The canvas background is a real surface: the pixel
                        // behind the frame changes through its three states and
                        // comes back to the one it started on.
                        t.setPreviewZoomForTest(1.0);
                        t.setProjectSizeForTest(1920, 1080);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        int sx = t.previewFrameXForTest() - 8;
                        int sy = t.previewFrameYForTest() - 8;
                        uint32_t bg0 = t.pixelAtForTest(sx, sy);
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(23);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        uint32_t bg1 = t.pixelAtForTest(sx, sy);
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(23);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        uint32_t bg2 = t.pixelAtForTest(sx, sy);
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(23);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        uint32_t bg3 = t.pixelAtForTest(sx, sy);
                        char bgdet[220];
                        snprintf(bgdet, sizeof bgdet, "%06x -> %06x -> %06x -> %06x",
                                 bg0 & 0xffffffu, bg1 & 0xffffffu, bg2 & 0xffffffu,
                                 bg3 & 0xffffffu);
                        check(bg0 != bg1 && bg1 != bg2 && bg2 != bg0 && bg3 == bg0,
                              "the canvas background is a real surface behind the frame", bgdet);
                        // The project size cycles and the frame takes the new
                        // shape; the preset it moves to is the next one along.
                        t.setProjectSizeForTest(1920, 1080);
                        t.drawnTextsForTest(1280, 800);
                        int fw0 = t.previewFrameWidthForTest();
                        int fh0 = t.previewFrameHeightForTest();
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(24);
                        int pw = t.projectWidthForTest(), ph = t.projectHeightForTest();
                        int fw1 = t.previewFrameWidthForTest();
                        int fh1 = t.previewFrameHeightForTest();
                        t.setCanvasDropForTest(-1);
                        t.setProjectSizeForTest(1920, 1080);
                        char psdet[220];
                        snprintf(psdet, sizeof psdet, "1920x1080 frame %dx%d -> %dx%d frame %dx%d",
                                 fw0, fh0, pw, ph, fw1, fh1);
                        check(pw == 1280 && ph == 720 && (fw1 != fw0 || fh1 != fh0),
                              "the project size cycles and the frame follows it", psdet);
'''
s = s.replace(anchor, add, 1)
open(c, 'w').write(s)
print('test ok')
