p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
anchor = """                              "the crop edge follows the mouse and undoes", cdet4);"""
add = anchor + """

                    // Corner pin: the four corners really move the picture in
                    // perspective, the warp is in the shared compositor, and the
                    // corners are saved with the clip and undone.
                    {
                        goby::TimelineModel pm3;
                        int tr3 = pm3.addTrack(goby::TrackKind::Video);
                        goby::Clip cl3;
                        cl3.srcPath = mediaA;
                        cl3.duration = 4.0;
                        pm3.tracks[tr3].clips.push_back(cl3);
                        auto render3 = [&](goby::TimelineModel& mm, std::vector<uint32_t>& buf) {
                            buf.assign((size_t)320 * 180, 0xff000000u);
                            goby::Painter pp3(buf.data(), 320, 180);
                            goby::Compositor cp3;
                            cp3.render(mm, 1.0, pp3, 320, 180, 30.0);
                        };
                        std::vector<uint32_t> before3, after3;
                        render3(pm3, before3);
                        // Pull the top-left corner down and in: the corner of the
                        // frame it used to cover has to become empty.
                        pm3.tracks[tr3].clips[0].pin[0] = 0.35;
                        pm3.tracks[tr3].clips[0].pin[1] = 0.35;
                        render3(pm3, after3);
                        auto at = [](const std::vector<uint32_t>& b, int x, int y) {
                            return b[(size_t)y * 320 + x] & 0xffffff;
                        };
                        uint32_t cornerBefore = at(before3, 6, 6);
                        uint32_t cornerAfter = at(after3, 6, 6);
                        uint32_t midBefore = at(before3, 160, 90);
                        uint32_t midAfter = at(after3, 160, 90);
                        char pdet2[260];
                        snprintf(pdet2, sizeof pdet2, "corner %06x -> %06x, middle %06x -> %06x",
                                 cornerBefore, cornerAfter, midBefore, midAfter);
                        check(cornerBefore != 0 && cornerAfter == 0 && midBefore == midAfter,
                              "corner pin warps the picture in perspective", pdet2);

                        std::string err4;
                        goby::saveProject(pm3, "/tmp/goby-pin-test.goby", &err4);
                        goby::TimelineModel pback;
                        goby::loadProject("/tmp/goby-pin-test.goby", pback, &err4);
                        double backPin = pback.tracks.empty() || pback.tracks[0].clips.empty()
                                             ? -1.0
                                             : pback.tracks[0].clips[0].pin[0];
                        char pdet3[120];
                        snprintf(pdet3, sizeof pdet3, "pin saved %.2f, loaded %.2f", 0.35, backPin);
                        check(std::fabs(backPin - 0.35) < 0.001,
                              "the corner pin is saved with the clip and comes back", pdet3);

                        // And the tool drags a corner, inside undo.
                        t.selectFirstClipForTest();
                        t.pinDragForTest(0, 50, 40);
                        goby::Clip* ps = t.selectedClipForTest();
                        double pinAfter = ps ? ps->pin[0] : -1.0;
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        goby::Clip* ps2 = t.selectedClipForTest();
                        double pinUndo = ps2 ? ps2->pin[0] : -1.0;
                        char pdet4[140];
                        snprintf(pdet4, sizeof pdet4, "drag gave %.2f, undo %.2f", pinAfter, pinUndo);
                        check(pinAfter > 0.02 && std::fabs(pinUndo) < 1e-6,
                              "the corner handle follows the mouse and undoes", pdet4);
                    }"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
open(p, 'w').write(s)
print('pin tests ok')
