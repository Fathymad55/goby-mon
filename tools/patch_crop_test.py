p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
anchor = """                              "the inspector shows three dropdowns, and one opens its full list",
                              ddet);"""
add = anchor + """

                    // Crop: a real window on the source, in the compositor the
                    // preview and the export share, saved with the clip and
                    // undone like any other edit.
                    {
                        goby::TimelineModel cm;
                        int tr = cm.addTrack(goby::TrackKind::Video);
                        goby::Clip cl2;
                        cl2.srcPath = mediaA;
                        cl2.duration = 4.0;
                        cm.tracks[tr].clips.push_back(cl2);
                        auto render = [&](goby::TimelineModel& mm, std::vector<uint32_t>& buf) {
                            buf.assign((size_t)320 * 180, 0xff000000u);
                            goby::Painter pp2(buf.data(), 320, 180);
                            pp2.setFont(&f5);
                            pp2.setShaper(&s5);
                            goby::Compositor cp;
                            cp.render(mm, 1.0, pp2, 320, 180, 30.0);
                        };
                        std::vector<uint32_t> plain, cropped;
                        render(cm, plain);
                        cm.tracks[tr].clips[0].cropL = 0.5;
                        render(cm, cropped);
                        // With the left half cropped away, the bar that used to
                        // sit in the middle now sits at the left edge.
                        auto px2 = [](const std::vector<uint32_t>& b, int x, int y) {
                            return b[(size_t)y * 320 + x];
                        };
                        uint32_t midPlain = px2(plain, 160, 90);
                        uint32_t leftCropped = px2(cropped, 20, 90);
                        uint32_t leftPlain = px2(plain, 20, 90);
                        char cdet2[240];
                        snprintf(cdet2, sizeof cdet2, "middle %06x, cropped left %06x, plain left %06x",
                                 midPlain & 0xffffff, leftCropped & 0xffffff, leftPlain & 0xffffff);
                        check((leftCropped & 0xffffff) == (midPlain & 0xffffff) &&
                                  (leftPlain & 0xffffff) != (leftCropped & 0xffffff),
                              "crop takes a real window of the source in the compositor", cdet2);

                        // The crop is saved with the clip and read back.
                        std::string err3;
                        goby::saveProject(cm, "/tmp/goby-crop-test.goby", &err3);
                        goby::TimelineModel cback;
                        goby::loadProject("/tmp/goby-crop-test.goby", cback, &err3);
                        double back = cback.tracks.empty() || cback.tracks[0].clips.empty()
                                          ? -1.0
                                          : cback.tracks[0].clips[0].cropL;
                        char cdet3[120];
                        snprintf(cdet3, sizeof cdet3, "cropL %.2f saved and loaded %.2f", 0.5, back);
                        check(std::fabs(back - 0.5) < 0.001,
                              "the crop is saved with the clip and comes back", cdet3);

                        // And the crop tool drags the edge, inside undo.
                        t.selectFirstClipForTest();
                        t.cropDragForTest(60);
                        goby::Clip* sel2 = t.selectedClipForTest();
                        double cropAfter = sel2 ? sel2->cropL : -1.0;
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        goby::Clip* sel3 = t.selectedClipForTest();
                        double cropUndo = sel3 ? sel3->cropL : -1.0;
                        char cdet4[140];
                        snprintf(cdet4, sizeof cdet4, "drag gave %.2f, undo %.2f", cropAfter,
                                 cropUndo);
                        check(cropAfter > 0.05 && std::fabs(cropUndo) < 1e-6,
                              "the crop edge follows the mouse and undoes", cdet4);
                    }"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
open(p, 'w').write(s)
print('test ok')
