h='src/ui/App.h'
s=open(h).read()
a="    double lightXForTest() const { return model_.lights.empty() ? -1.0 : model_.lights[0].x; }\n"
assert s.count(a)==1
s=s.replace(a, a+"""    // The light's own slider rows, driven the way the slider drives them.
    void setLightSliderForTest(int which, double v) {
        int id = which == 0 ? (int)NumParam::LightIntensity
                            : (which == 1 ? (int)NumParam::LightRadius
                                          : (int)NumParam::LightSoftness);
        setParam(id, v);
        dirty_ = true;
    }
    double lightSliderForTest(int which) const {
        int id = which == 0 ? (int)NumParam::LightIntensity
                            : (which == 1 ? (int)NumParam::LightRadius
                                          : (int)NumParam::LightSoftness);
        double v = 0, lo = 0, hi = 0, st = 0;
        getParam(id, &v, &lo, &hi, &st);
        return v;
    }
    unsigned int lightColourForTest() const {
        return model_.lights.empty() ? 0u : model_.lights[0].color;
    }
    bool lightOnForTest() const { return !model_.lights.empty() && model_.lights[0].enabled; }
""",1)
open(h,'w').write(s)
print('h ok')

p='src/main.cpp'
s=open(p).read()
anchor='''                            check(hasKey && !animShortPath,
                                  "an animated clip paints its inspector rows with every frame",
                                  andet);
'''
assert s.count(anchor)==1
add = anchor + '''
                        // The light's settings rows: they exist on screen, they
                        // drive the light, and reset puts it back.
                        {
                            t.setPreviewFullForTest(false);
                            t.setPreviewZoomForTest(1.0);
                            t.setProjectSizeForTest(1920, 1080);
                            t.setLightLookForTest(0.75, 0.5, 0, 0xffffe8c0u);
                            t.setLightForTest(true, 0.5, 0.5, 0.5);
                            std::string texts = t.drawnTextsForTest(1280, 800);
                            bool section = texts.find("\u0625\u0636\u0627\u0621\u0629 \u0627\u0644\u0643\u0627\u0646\u0641\u0633") != std::string::npos;
                            bool intensityRow = texts.find("\u0627\u0644\u0634\u062f\u0651\u0629") != std::string::npos;
                            bool radiusRow = texts.find("\u0627\u0644\u0627\u0646\u062a\u0634\u0627\u0631") != std::string::npos;
                            bool softRow = texts.find("\u0646\u0639\u0648\u0645\u0629 \u0627\u0644\u062d\u0648\u0627\u0641") != std::string::npos;
                            t.drawnTextsForTest(1280, 800);
                            int before3 = t.frameLuminanceForTest();
                            t.setLightSliderForTest(0, 1.8);
                            t.drawnTextsForTest(1280, 800);
                            int after3 = t.frameLuminanceForTest();
                            double readBack = t.lightSliderForTest(0);
                            char lpdet[240];
                            snprintf(lpdet, sizeof lpdet,
                                     "section %d rows %d/%d/%d, luminance %d -> %d, slider %.2f",
                                     (int)section, (int)intensityRow, (int)radiusRow,
                                     (int)softRow, before3, after3, readBack);
                            check(section && intensityRow && radiusRow && softRow &&
                                      after3 > before3 && std::fabs(readBack - 1.8) < 0.01,
                                  "the light's settings rows are on screen and drive the light",
                                  lpdet);
                            t.runActionForTest(goby::ActLightToggle);
                            bool offNow = !t.lightOnForTest();
                            t.runActionForTest(goby::ActLightToggle);
                            bool onAgain = t.lightOnForTest();
                            t.runActionForTest(goby::ActLightColourFirst + 2);
                            unsigned int col = t.lightColourForTest();
                            t.runActionForTest(goby::ActLightReset);
                            double resetI = t.lightSliderForTest(0);
                            unsigned int resetCol = t.lightColourForTest();
                            char lcdet[240];
                            snprintf(lcdet, sizeof lcdet,
                                     "off %d on %d, colour %08x, reset i %.2f colour %08x",
                                     (int)offNow, (int)onAgain, col, resetI, resetCol);
                            check(offNow && onAgain && (col & 0xffffffu) == 0xff9955u &&
                                      std::fabs(resetI - 1.0) < 0.01 &&
                                      (resetCol & 0xffffffu) == 0xffe8c0u,
                                  "the light switches, takes a colour and resets", lcdet);
                            std::string why2;
                            int faults2 = t.layoutViolationsForTest(1024, 700, &why2);
                            char lfdet[200];
                            snprintf(lfdet, sizeof lfdet, "%d faults%s%s", faults2,
                                     why2.empty() ? "" : " - ", why2.c_str());
                            check(faults2 == 0,
                                  "the light section keeps every text inside its panel", lfdet);
                        }
'''
s=s.replace(anchor,add,1)
open(p,'w').write(s)
print('test ok')
