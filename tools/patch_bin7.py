p = 'src/ui/App.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    void applyDemoMenus();''', '''    void applyDemoMenus();
    // The import and bin stage: a real bin, a drag onto the timeline, a drop
    // from the desktop and the row menu.
    void applyDemoBin();''', 1)
s = s.replace('''    bool menusDemo_ = false;''', '''    bool menusDemo_ = false;
    bool binDemo_ = false;''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''void App::scriptTick(double now) {''', '''void App::applyDemoBin() {
    applyDemoM6();
    binDemo_ = true;
    activeTab_ = 0;   // the media bin
    seek(2.0);
    // Two more files in the library, brought in the same way a desktop drop
    // does, so the video shows the real path and not a staged list.
    std::vector<std::string> extra = {mediaA_, mediaB_};
    dropPaths(extra, 120, 200);
    refreshMediaBin();
}

void App::scriptTick(double now) {''', 1)

s = s.replace('''    if (menusDemo_) {''', '''    if (binDemo_) {
        // The bin, used the way a person uses it: drag a file out onto a track,
        // double-click another, drop two from the desktop, then the row menu.
        if (step == scriptStep_) return;
        scriptStep_ = step;
        Layout L = layout();
        auto click = [this](int x, int y, int button, bool down) {
            InputEvent e;
            e.type = down ? InputEvent::MouseDown : InputEvent::MouseUp;
            e.x = x;
            e.y = y;
            e.button = button;
            handleEvent(e);
        };
        auto move = [this](int x, int y) {
            InputEvent e;
            e.type = InputEvent::MouseMove;
            e.x = x;
            e.y = y;
            handleEvent(e);
        };
        switch (step) {
            case 1:
                if (!binRows_.empty()) {
                    const BinRow& r = binRows_.front();
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                }
                break;
            case 2:
                // Drag it out and drop it on the second video track.
                move(L.laneX + 260, L.timelineTop + L.rulerH + trackH_ + trackH_ / 2);
                break;
            case 3:
                click(L.laneX + 260, L.timelineTop + L.rulerH + trackH_ + trackH_ / 2, 1, false);
                break;
            case 4:
                // Double-click the next row: it lands at the playhead.
                if (binRows_.size() > 1) {
                    const BinRow& r = binRows_[1];
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, false);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, false);
                }
                break;
            case 5: {
                // Two files dropped straight onto the timeline.
                std::vector<std::string> files = {mediaA_, mediaB_};
                dropPaths(files, L.laneX + 620, L.timelineTop + L.rulerH + trackH_ / 2);
                break;
            }
            case 6:
                if (!binRows_.empty()) {
                    const BinRow& r = binRows_.back();
                    click(r.x + r.w / 2, r.y + r.h / 2, 3, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 3, false);
                }
                break;
            case 7:
                if (!binRows_.empty()) {
                    const BinRow& r = binRows_.front();
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, false);
                }
                break;
            default: break;
        }
        dirty_ = true;
        return;
    }
    if (menusDemo_) {''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/main.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''        else if (a == "--demo-menus") demoMenus = true;''', '''        else if (a == "--demo-menus") demoMenus = true;
        else if (a == "--demo-bin") demoBin = true;''', 1)
s = s.replace('''    bool demoMenus = false;''', '''    bool demoMenus = false;
    bool demoBin = false;''', 1)
s = s.replace('''    if (demoMenus) app.applyDemoMenus();''', '''    if (demoMenus) app.applyDemoMenus();
    if (demoBin) app.applyDemoBin();''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
