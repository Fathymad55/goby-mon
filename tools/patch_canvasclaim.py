c = '/workspace/goby-native/src/ui/App.cpp'
s = open(c).read()

# 1. One owner for what each canvas option does.
anchor = "void App::handleEvent(const InputEvent& ev) {\n"
assert s.count(anchor) == 1
impl = '''// The canvas options list's own rows. One owner for what each option does, so
// the list's early claim on a click and the toolbar path can never disagree.
bool App::applyCanvasOption(int id) {
    switch (id) {
        case 20: thirds_ = !thirds_; return true;
        case 21: grid_ = !grid_; return true;
        case 22: safeAreas_ = !safeAreas_; return true;
        case 23: canvasBg_ = (canvasBg_ + 1) % 3; return true;
        case 24: {
            // Cycle the project size through the four presets. The current size
            // is the only state: no counter to drift.
            static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
            int at = 0;
            for (int i = 0; i < 4; ++i)
                if (sizes[i][0] == model_.projectWidth && sizes[i][1] == model_.projectHeight)
                    at = i;
            int next = (at + 1) % 4;
            pushUndo();
            model_.projectWidth = sizes[next][0];
            model_.projectHeight = sizes[next][1];
            return true;
        }
        default: return false;
    }
}

'''
s = s.replace(anchor, impl + anchor, 1)

# 2. An open list owns its clicks before any canvas tool sees them.
old_head = '''        case InputEvent::MouseDown: {
            if (ev.button != 1 && ev.button != 3) break;
            // The corner pin tool: each corner is its own handle.'''
new_head = '''        case InputEvent::MouseDown: {
            if (ev.button != 1 && ev.button != 3) break;
            // An open canvas options list owns its area: a row applies and the
            // list closes, and a click on the list's own padding is swallowed
            // instead of reaching the layer behind it.
            if (canvasDrop_ == 0) {
                for (const auto& cb : canvasBtn_) {
                    if (cb.id < 20 || cb.id > 24) continue;
                    if (ev.x < cb.x || ev.x >= cb.x + cb.w || ev.y < cb.y ||
                        ev.y >= cb.y + cb.h)
                        continue;
                    applyCanvasOption(cb.id);
                    canvasDrop_ = -1;
                    dirty_ = true;
                    return;
                }
                if (canvasDropRect_[0] > 0 && ev.x >= canvasDropRect_[0] &&
                    ev.x < canvasDropRect_[0] + canvasDropRect_[2] &&
                    ev.y >= canvasDropRect_[1] &&
                    ev.y < canvasDropRect_[1] + canvasDropRect_[3]) {
                    dirty_ = true;
                    return;
                }
            }
            // The corner pin tool: each corner is its own handle.'''
assert s.count(old_head) == 1
s = s.replace(old_head, new_head, 1)

# 3. The toolbar path calls the same owner.
old_cases = '''                    case 20: thirds_ = !thirds_; break;
                    case 21: grid_ = !grid_; break;
                    case 22: safeAreas_ = !safeAreas_; break;
                    case 23: canvasBg_ = (canvasBg_ + 1) % 3; break;
                    case 24: {
                        // Cycle the project size through the four presets. The
                        // current size is the only state: no counter to drift.
                        static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
                        int at = 0;
                        for (int i = 0; i < 4; ++i)
                            if (sizes[i][0] == model_.projectWidth &&
                                sizes[i][1] == model_.projectHeight) at = i;
                        int next = (at + 1) % 4;
                        pushUndo();
                        model_.projectWidth = sizes[next][0];
                        model_.projectHeight = sizes[next][1];
                        dirty_ = true;
                        break;
                    }'''
new_cases = '''                    case 20: case 21: case 22: case 23: case 24:
                        applyCanvasOption(cb.id);
                        break;'''
assert s.count(old_cases) == 1
s = s.replace(old_cases, new_cases, 1)
open(c, 'w').write(s)
print('cpp ok')

h = '/workspace/goby-native/src/ui/App.h'
s = open(h).read()
a = "    void handleEvent(const InputEvent& ev);\n"
assert s.count(a) == 1
s = s.replace(a, a + "    bool applyCanvasOption(int id);\n", 1)
open(h, 'w').write(s)
print('h ok')
