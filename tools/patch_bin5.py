p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---------- clicks on a bin row ------------------------------------------
old = '''            // A click on a motion-path point starts dragging it.'''
new = '''            // The media bin owns clicks on its rows: select, drag out, or the
            // right button for the row's own menu.
            if (activeTab_ == 0 && ev.x < L.leftW && ev.y < L.timelineTop) {
                for (int i = (int)binRows_.size() - 1; i >= 0; --i) {
                    const BinRow& r = binRows_[i];
                    if (ev.x < r.x || ev.x >= r.x + r.w || ev.y < r.y || ev.y >= r.y + r.h)
                        continue;
                    mediaSel_ = r.index;
                    if (ev.button == 3) {
                        binMenuRow_ = r.index;
                        binMenuX_ = ev.x;
                        binMenuY_ = ev.y;
                        dirty_ = true;
                        break;
                    }
                    double now2 = clockNow();
                    bool dbl = lastBinRow_ == r.index && lastBinClickAt_ >= 0.0 &&
                               now2 - lastBinClickAt_ < 0.4;
                    lastBinRow_ = r.index;
                    lastBinClickAt_ = now2;
                    if (dbl) {
                        // A double-click puts it on the timeline at the playhead.
                        runAction(ActBinInsertHere);
                    } else {
                        drag_ = Drag::MediaItem;
                        dragMedia_ = r.index;
                        dragLayerX_ = ev.x;
                        dragLayerY_ = ev.y;
                    }
                    dirty_ = true;
                    break;
                }
                if (drag_ == Drag::MediaItem || binMenuRow_ >= 0) break;
            }

            // A click on a motion-path point starts dragging it.'''
assert old in s
s = s.replace(old, new, 1)

# right-click must reach that code at all
s = s.replace('''        case InputEvent::MouseDown: {
            if (ev.button != 1) break;''', '''        case InputEvent::MouseDown: {
            if (ev.button != 1 && ev.button != 3) break;''', 1)

# ---------- dropping a bin item on a track --------------------------------
old = '''        case InputEvent::MouseUp:
            envDrag_ = EnvDrag::None;'''
new = '''        case InputEvent::MouseUp:
            if (drag_ == Drag::MediaItem) {
                // Dropped on a lane: a clip at that time on that track. Dropped
                // anywhere else, the drag simply ends.
                if (ev.y >= L.timelineTop + L.rulerH && ev.x >= L.laneX &&
                    dragMedia_ >= 0 && dragMedia_ < (int)mediaBin_.size()) {
                    int track = trackAtY(ev.y, L);
                    if (track >= 0 && track < (int)model_.tracks.size()) {
                        const MediaItem m = mediaBin_[dragMedia_];
                        pushUndo();
                        int idx = insertMedia(m.path, m.kind, track, timeAtX(ev.x));
                        exportOk_ = idx >= 0;
                        exportStatus_ = idx >= 0 ? ("تم إضافة " + m.name) : "فشل الإضافة";
                    }
                }
                drag_ = Drag::None;
                dragMedia_ = -1;
                dirty_ = true;
                break;
            }
            envDrag_ = EnvDrag::None;'''
assert old in s
s = s.replace(old, new, 1)

# ---------- files dropped from the desktop --------------------------------
s = s.replace('''void App::applyDemoMenus() {''', '''void App::dropPaths(const std::vector<std::string>& paths, int x, int y) {
    if (paths.empty()) return;
    Layout L = layout();
    bool overTimeline = y >= L.timelineTop + L.rulerH && x >= L.laneX;
    bool overBin = x < L.leftW && y < L.timelineTop;
    if (!overTimeline) {
        // On the bin (or anywhere else): the files join the library only.
        for (const auto& path : paths) addToBin(path, kindForPath(path), 0.0);
        refreshMediaBin();
        if (overBin)
            exportStatus_ = "تم إضافة " + std::to_string(paths.size()) + " ملف للمكتبة";
        dirty_ = true;
        return;
    }
    // On the timeline: each file becomes a clip where it was dropped, laid one
    // after another so two files never land on top of each other.
    int track = trackAtY(y, L);
    if (track < 0 || track >= (int)model_.tracks.size()) track = -1;
    double at = timeAtX(x);
    pushUndo();
    int placed = 0;
    for (const auto& path : paths) {
        int kind = kindForPath(path);
        if (kind == 3) {
            importPath(path);
            ++placed;
            continue;
        }
        int useTrack = track >= 0 ? track : trackForKind(kind);
        int idx = insertMedia(path, kind, useTrack, at);
        if (idx >= 0) {
            ++placed;
            const Clip& c = model_.tracks[useTrack].clips[idx];
            at = c.start + c.duration;
        }
    }
    exportOk_ = placed > 0;
    exportStatus_ = "تم إضافة " + std::to_string(placed) + " ملف من السحب";
    dirty_ = true;
}

void App::applyDemoMenus() {''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
