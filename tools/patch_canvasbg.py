c = '/workspace/goby-native/src/ui/App.cpp'
s = open(c).read()

# 1. The canvas background really paints the surface behind the frame.
old = """    p.fillRect(vx, vy, vw, vh, theme().previewBg);
    // Everything drawn inside the picture stays inside it, whatever the zoom."""
new = """    // The canvas background is the surface the frame sits on. It belongs to the
    // view, so it is never part of the export: three surfaces to judge an edge
    // against, the theme's own dark, a mid grey, and a light grey.
    if (canvasBg_ == 1) p.fillRect(vx, vy, vw, vh, rgb(0x4a, 0x4e, 0x54));
    else if (canvasBg_ == 2) p.fillRect(vx, vy, vw, vh, rgb(0xe6, 0xe6, 0xe6));
    else p.fillRect(vx, vy, vw, vh, theme().previewBg);
    // Everything drawn inside the picture stays inside it, whatever the zoom."""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# 2. The project size cycles from the size the project is actually on, not from
#    a counter held in a static (one owner per datum).
old2 = """                    case 24: {
                        // Cycle the project size through the four presets.
                        static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
                        static int next = 0;
                        next = (next + 1) % 4;
                        model_.projectWidth = sizes[next][0];
                        model_.projectHeight = sizes[next][1];
                        break;
                    }"""
new2 = """                    case 24: {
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
                    }"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)
open(c, 'w').write(s)
print('cpp ok')

h = '/workspace/goby-native/src/ui/App.h'
s = open(h).read()
a = "    void setCanvasGuideForTest(int which, bool on) {\n"
assert s.count(a) == 1
add = """    // A click on a canvas control, driven the way the mouse drives it: the
    // control's own rect from the last draw, then a press and a release.
    bool clickCanvasButtonForTest(int id) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        for (const auto& b : canvasBtn_) {
            if (b.id != id) continue;
            InputEvent down;
            down.type = InputEvent::MouseDown;
            down.button = 1;
            down.x = b.x + b.w / 2;
            down.y = b.y + b.h / 2;
            handleEvent(down);
            InputEvent up = down;
            up.type = InputEvent::MouseUp;
            handleEvent(up);
            draw();
            return true;
        }
        return false;
    }
    uint32_t pixelAtForTest(int x, int y) const {
        if (x < 0 || y < 0 || x >= width_ || y >= height_) return 0;
        return fb_[(size_t)y * (size_t)width_ + (size_t)x];
    }
"""
s = s.replace(a, add + a, 1)
open(h, 'w').write(s)
print('h ok')
