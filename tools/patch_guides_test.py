p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
anchor = """                              "the corner handle follows the mouse and undoes", pdet4);"""
add = anchor + """

                    // Smart guides: dragging a layer near the canvas centre
                    // snaps it exactly there and shows the line, and the line is
                    // gone once the drag ends.
                    {
                        t.selectFirstClipForTest();
                        int gx0 = t.guideXForTest();
                        // Put the layer off centre, then drag it to within a few
                        // pixels of the centre: it has to land exactly on 0.5.
                        goby::Clip* gc = t.selectedClipForTest();
                        if (gc) {
                            gc->posX = 0.47;
                            gc->posY = 0.30;
                        }
                        int ccx = 0, ccy = 0;
                        t.previewCentreForTest(&ccx, &ccy);
                        t.layerDragForTest(ccx, ccy, ccx + 2, ccy);
                        goby::Clip* gc2 = t.selectedClipForTest();
                        double snappedX = gc2 ? gc2->posX : -1.0;
                        double snappedY = gc2 ? gc2->posY : -1.0;
                        int guidesDuring = t.lastSnapCountForTest();
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        goby::Clip* gc3 = t.selectedClipForTest();
                        double backX = gc3 ? gc3->posX : -1.0;
                        char gdet[240];
                        snprintf(gdet, sizeof gdet,
                                 "snapped %.3f/%.3f (%d guides), before drag %.3f, guide at %d",
                                 snappedX, snappedY, guidesDuring, backX, gx0);
                        check(std::fabs(snappedX - 0.5) < 0.004 && std::fabs(snappedY - 0.5) < 0.004 &&
                                  guidesDuring >= 1 && std::fabs(backX - 0.47) < 0.001,
                              "a dragged layer snaps to the canvas centre and the guide shows",
                              gdet);
                    }"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
open(p, 'w').write(s)
print('guide test ok')
