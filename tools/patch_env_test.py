p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
anchor = """                              "a dragged layer snaps to the canvas centre and the guide shows",
                              gdet);"""
add = anchor + """

                    // The three envelope lines, measured: volume, pan and speed
                    // each have to change the result, not just draw a line.
                    {
                        // --- 1. volume -------------------------------------------------
                        goby::Clip vc;
                        vc.duration = 4.0;
                        vc.volKeys.push_back({0.0, 0.10});
                        vc.volKeys.push_back({2.0, 1.00});
                        double volEarly = goby::volumeAt(vc, 0.05);
                        double volLate = goby::volumeAt(vc, 2.0);
                        std::vector<float> lo(48000 * 2, 0.5f), hi(48000 * 2, 0.5f);
                        goby::Clip vLo = vc, vHi = vc;
                        vLo.volKeys.clear();
                        vLo.volKeys.push_back({0.0, 0.10});
                        vHi.volKeys.clear();
                        vHi.volKeys.push_back({0.0, 1.00});
                        goby::processClipAudio(vLo, lo);
                        goby::processClipAudio(vHi, hi);
                        auto rmsOf = [](const std::vector<float>& b) {
                            double e = 0.0;
                            for (float v : b) e += (double)v * v;
                            return std::sqrt(e / (double)std::max<size_t>(1, b.size()));
                        };
                        double rmsLo = rmsOf(lo), rmsHi = rmsOf(hi);
                        char vdet[240];
                        snprintf(vdet, sizeof vdet, "volume %.2f -> %.2f, audio RMS %.3f -> %.3f",
                                 volEarly, volLate, rmsLo, rmsHi);
                        check(volEarly < 0.2 && volLate > 0.9 && rmsHi > rmsLo * 5.0,
                              "the volume line really changes the sound", vdet);

                        // --- 2. pan ----------------------------------------------------
                        goby::Clip pc3;
                        pc3.duration = 4.0;
                        pc3.panKeys.push_back({0.0, -1.0});
                        pc3.panKeys.push_back({2.0, 1.0});
                        double panEarly = goby::panAt(pc3, 0.05);
                        double panLate = goby::panAt(pc3, 2.0);
                        std::vector<float> lft(48000 * 2, 0.5f), rgt(48000 * 2, 0.5f);
                        goby::Clip pL = pc3, pR = pc3;
                        pL.panKeys.clear();
                        pL.panKeys.push_back({0.0, -1.0});
                        pR.panKeys.clear();
                        pR.panKeys.push_back({0.0, 1.0});
                        goby::processClipAudio(pL, lft);
                        goby::processClipAudio(pR, rgt);
                        auto side = [](const std::vector<float>& b, int ch) {
                            double e = 0.0;
                            for (size_t i = (size_t)ch; i < b.size(); i += 2) e += std::fabs((double)b[i]);
                            return e;
                        };
                        double lL = side(lft, 0), lR = side(lft, 1);
                        double rL = side(rgt, 0), rR = side(rgt, 1);
                        char pandet3[240];
                        snprintf(pandet3, sizeof pandet3,
                                 "pan %.2f -> %.2f, left %.0f/%.0f, right %.0f/%.0f", panEarly,
                                 panLate, lL, lR, rL, rR);
                        check(panEarly < -0.9 && panLate > 0.9 && lL > lR * 5.0 && rR > rL * 5.0,
                              "the pan line really moves the sound across", pandet3);

                        // --- 3. speed --------------------------------------------------
                        goby::Clip sc3;
                        sc3.duration = 4.0;
                        sc3.speed = 1.0;
                        double offConstant = goby::clipSourceOffset(sc3, 2.0);
                        sc3.speedKeys.push_back({0.0, 0.5});
                        sc3.speedKeys.push_back({2.0, 2.0});
                        double offEarly = goby::clipSourceOffset(sc3, 0.5);
                        double offLate = goby::clipSourceOffset(sc3, 2.0);
                        char sdet2[220];
                        snprintf(sdet2, sizeof sdet2,
                                 "constant 2.0s -> %.2fs, curve 0.5s -> %.2fs, 2.0s -> %.2fs",
                                 offConstant, offEarly, offLate);
                        check(std::fabs(offConstant - 2.0) < 0.01 && offEarly < offLate * 0.6,
                              "the speed line really changes where the picture comes from", sdet2);

                        // --- 4. undo and redo on a keyframe -----------------------------
                        t.selectFirstClipForTest();
                        goby::Clip* kc = t.selectedClipForTest();
                        size_t keysBefore = kc ? kc->volKeys.size() : 0;
                        t.pushUndoForTest();
                        if (kc) {
                            kc->volKeys.push_back({0.5, 0.25});
                            kc->panKeys.push_back({0.5, -0.5});
                            kc->speedKeys.push_back({0.5, 1.5});
                        }
                        t.selectFirstClipForTest();
                        size_t keysAfter = t.selectedClipForTest() ? t.selectedClipForTest()->volKeys.size() : 0;
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        size_t keysUndo = t.selectedClipForTest() ? t.selectedClipForTest()->volKeys.size() : 0;
                        t.redoForTest();
                        t.selectFirstClipForTest();
                        size_t keysRedo = t.selectedClipForTest() ? t.selectedClipForTest()->volKeys.size() : 0;
                        char kdet[200];
                        snprintf(kdet, sizeof kdet, "keys %zu -> %zu, undo %zu, redo %zu", keysBefore,
                                 keysAfter, keysUndo, keysRedo);
                        check(keysAfter == keysBefore + 1 && keysUndo == keysBefore &&
                                  keysRedo == keysBefore + 1,
                              "a keyframe on any of the three lines undoes and redoes", kdet);
                    }"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
open(p, 'w').write(s)
print('envelope tests ok')
