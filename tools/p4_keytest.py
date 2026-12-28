c='src/ui/App.cpp'
s=open(c).read()
old="""            if (dialogMode_ == DialogMode::None && !mediaSearchFocus_ && !pathFocused_ &&
                !dialogFocused_ && settingsFocus_ < 0 && !ev.ctrl &&
                (ev.ch == U'f' || ev.ch == U'F')) {"""
assert s.count(old)==1
s=s.replace(old, """            if (dialogMode_ == DialogMode::None && !mediaSearchFocus_ && !pathFocused_ &&
                !dialogFocused_ && settingsFocus_ < 0 && !ev.ctrl &&
                (ev.ch == U'p' || ev.ch == U'P')) {
                presetOpen_ = !presetOpen_;
                ensurePresets();
                dirty_ = true;
                break;
            }
            if (dialogMode_ == DialogMode::None && !mediaSearchFocus_ && !pathFocused_ &&
                !dialogFocused_ && settingsFocus_ < 0 && !ev.ctrl &&
                (ev.ch == U'f' || ev.ch == U'F')) {""",1)
open(c,'w').write(s)
print('key ok')

p='src/main.cpp'
s=open(p).read()
anchor='''                            check(faults2 == 0,
                                  "the light section keeps every text inside its panel", lfdet);
'''
assert s.count(anchor)==1
add = anchor + '''
                        // The preset panel: opens over the frame, shows the groups,
                        // searches as you type, and applies a preset on a click.
                        {
                            t.runActionForTest(goby::ActPresetsOpen);
                            std::string open1 = t.drawnTextsForTest(1280, 800);
                            bool title = open1.find("البريسيتات") != std::string::npos;
                            bool lightNames = open1.find("نهار") != std::string::npos &&
                                              open1.find("شمعة") != std::string::npos;
                            t.runActionForTest(goby::ActPresetTabFirst + 1);   // colour
                            std::string colours2 = t.drawnTextsForTest(1280, 800);
                            bool colourNames = colours2.find("سينمائى") != std::string::npos;
                            // Typing filters the list.
                            t.presetKeyForTest(U'ش');
                            t.presetKeyForTest(U'م');
                            std::string filtered = t.drawnTextsForTest(1280, 800);
                            bool onlyMatch = filtered.find("شمعة") != std::string::npos &&
                                             filtered.find("سينمائى") == std::string::npos;
                            char ppdet[240];
                            snprintf(ppdet, sizeof ppdet, "title %d, light names %d, colour %d, filter %d",
                                     (int)title, (int)lightNames, (int)colourNames, (int)onlyMatch);
                            check(title && lightNames && colourNames && onlyMatch,
                                  "the preset panel opens, switches groups and searches as you type",
                                  ppdet);
                            // A click on the first row applies it and closes the panel.
                            t.runActionForTest(goby::ActPresetTabFirst);   // light
                            t.presetClearForTest();
                            t.runActionForTest(goby::ActPresetApplyFirst);
                            bool closed = !t.presetOpenForTest();
                            bool lit2 = t.lightOnForTest();
                            char apdet2[200];
                            snprintf(apdet2, sizeof apdet2, "closed %d, light on %d, intensity %.2f",
                                     (int)closed, (int)lit2, t.lightSliderForTest(0));
                            check(closed && lit2,
                                  "clicking a preset applies it and closes the panel", apdet2);
                        }
'''
s=s.replace(anchor,add,1)
open(p,'w').write(s)
print('test ok')

h='src/ui/App.h'
s=open(h).read()
a="    bool lightOnForTest() const { return !model_.lights.empty() && model_.lights[0].enabled; }\n"
assert s.count(a)==1
s=s.replace(a, a+"""    bool presetOpenForTest() const { return presetOpen_; }
    // Typing into the preset panel's search box, the way the keyboard does it.
    void presetKeyForTest(char32_t ch) {
        InputEvent ev;
        ev.type = InputEvent::KeyDown;
        ev.ch = ch;
        handleEvent(ev);
        dirty_ = true;
    }
    void presetClearForTest() {
        presetQuery_.clear();
        dirty_ = true;
    }
""",1)
open(h,'w').write(s)
print('h ok')
