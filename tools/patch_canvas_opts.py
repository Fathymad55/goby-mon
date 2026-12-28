p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
s = s.replace("""    int canvasTool_ = 0;   // 0 select, 1 pan""",
"""    int canvasTool_ = 0;   // 0 select, 1 pan
    // Canvas view options, all off by default so the picture stays clean.
    bool thirds_ = false;
    bool grid_ = false;
    int canvasBg_ = 0;     // 0 dark, 1 mid, 2 checker
    int inspDropOld_ = -1;""", 1)
s = s.replace("""    int guideXForTest() const { return guideX_; }""",
"""    int guideXForTest() const { return guideX_; }
    bool thirdsForTest() const { return thirds_; }
    bool gridForTest() const { return grid_; }
    void setCanvasOptionForTest(int which) {
        if (which == 0) thirds_ = !thirds_;
        else if (which == 1) grid_ = !grid_;
        else if (which == 2) canvasBg_ = (canvasBg_ + 1) % 3;
    }""", 1)
open(p, 'w').write(s)
print('h ok')

p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

# the options button and its list live in the canvas toolbar
s = s.replace('''        chip(9, "منظور", canvasTool_ == 3, 58);''',
'''        chip(9, "منظور", canvasTool_ == 3, 58);
        chip(10, "إعدادات المعاينة ▾", canvasDrop_ == 0, 132);
        if (canvasDrop_ == 0) {
            struct Opt { const char* label; int id; bool on; };
            Opt opts[5] = {{"خطوط الأثلاث", 20, thirds_},
                           {"شبكة", 21, grid_},
                           {"مناطق الأمان", 22, safeAreas_},
                           {"خلفية الكانفس", 23, canvasBg_ != 0},
                           {"مقاس المشروع", 24, false}};
            int oy = ty2 + 24;
            int ow2 = 132;
            int ox2 = tx2 - ow2 - 6;
            p.fillRect(ox2, oy, ow2, 24 * 5 + 6, rgb(0x1e, 0x22, 0x27));
            for (const auto& o : opts) {
                p.fillRect(ox2 + 2, oy + 3, ow2 - 4, 20, o.on ? rgb(0x2c, 0x4a, 0x38) : rgb(0x26, 0x2b, 0x31));
                p.textRight(std::string(o.on ? "✓ " : "") + o.label, ox2 + ow2 - 8, oy + 6, 11,
                            o.on ? rgb(0xa8, 0xe6, 0xc2) : kText);
                canvasBtn_.push_back({o.id, ox2, oy, ow2, 22});
                oy += 24;
            }
        }''', 1)

# the menu state
s = s.replace("""    canvasBtn_.clear();""", """    canvasBtn_.clear();""", 1)

# clicks
s = s.replace('''                    case 9: canvasTool_ = 3; break;''',
'''                    case 9: canvasTool_ = 3; break;
                    case 10: canvasDrop_ = canvasDrop_ == 0 ? -1 : 0; break;
                    case 20: thirds_ = !thirds_; break;
                    case 21: grid_ = !grid_; break;
                    case 22: safeAreas_ = !safeAreas_; break;
                    case 23: canvasBg_ = (canvasBg_ + 1) % 3; break;
                    case 24: {
                        // Cycle the project size through the four presets.
                        static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
                        static int next = 0;
                        next = (next + 1) % 4;
                        model_.projectWidth = sizes[next][0];
                        model_.projectHeight = sizes[next][1];
                        break;
                    }''', 1)

# draw the guides over the picture
s = s.replace("""            if (canvasTool_ == 0 || canvasTool_ == 2 || canvasTool_ == 3)
                drawTransformOverlay(p);""",
"""            // Canvas guides: thirds, grid and the safe areas. They belong to the
            // view, so they never reach the export.
            if (thirds_) {
                for (int i = 1; i <= 2; ++i) {
                    int gx = ox + ow * i / 3, gy = oy + oh * i / 3;
                    p.vline(gx, oy, oy + oh, rgb(0x70, 0x78, 0x84));
                    p.hline(ox, ox + ow, gy, rgb(0x70, 0x78, 0x84));
                }
            }
            if (grid_) {
                for (int i = 1; i < 8; ++i) {
                    int gx = ox + ow * i / 8, gy = oy + oh * i / 8;
                    p.vline(gx, oy, oy + oh, rgb(0x3c, 0x42, 0x4a));
                    p.hline(ox, ox + ow, gy, rgb(0x3c, 0x42, 0x4a));
                }
            }
            if (canvasTool_ == 0 || canvasTool_ == 2 || canvasTool_ == 3)
                drawTransformOverlay(p);""", 1)

# wheel zoom around the cursor over the preview
s = s.replace("""            if (ev.x >= width_ - L.rightW) {""",
"""            if (ev.y < L.timelineTop && ev.x >= L.previewX &&
                ev.x < L.previewX + L.previewW) {
                // The wheel over the picture zooms the view around the pointer.
                zoomPreview(ev.wheel > 0 ? 1.15 : 1.0 / 1.15, ev.x, ev.y);
                break;
            }
            if (ev.x >= width_ - L.rightW) {""", 1)
open(p, 'w').write(s)
print('app ok')

p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
if 'int canvasDrop_' not in s:
    s = s.replace("    int canvasBg_ = 0;     // 0 dark, 1 mid, 2 checker",
                  "    int canvasBg_ = 0;     // 0 dark, 1 mid, 2 checker\n    int canvasDrop_ = -1;  // the canvas options list, -1 when closed", 1)
    open(p, 'w').write(s)
print('drop state ok')
