import re
# 1. The model owns the canvas background, so save/load carries it.
p = '/workspace/goby-native/src/core/Model.h'
s = open(p).read()
old = """    int projectWidth = 1920;
    int projectHeight = 1080;
"""
new = """    int projectWidth = 1920;
    int projectHeight = 1080;
    // The surface the frame sits on in the preview: 0 the theme's dark, 1 mid
    // grey, 2 light. It belongs to the project, so it is saved with it.
    int canvasBg = 0;
"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)

# 2. Saved and loaded with the project.
p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()
old = '    f << "size\\t" << model.projectWidth << "\\t" << model.projectHeight << "\\n";\n'
assert s.count(old) == 1
s = s.replace(old, old + '    f << "canvasbg\\t" << model.canvasBg << "\\n";\n', 1)
old2 = """        } else if (parts[0] == "master" && parts.size() >= 2) {"""
new2 = """        } else if (parts[0] == "canvasbg" && parts.size() >= 2) {
            loaded.canvasBg = std::max(0, std::min(2, atoi(parts[1].c_str())));
        } else if (parts[0] == "master" && parts.size() >= 2) {"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)
open(p, 'w').write(s)

# 3. One owner: the App reads the model, it does not keep a second copy.
p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()
s = s.replace("        case 23: canvasBg_ = (canvasBg_ + 1) % 3; return true;",
              "        case 23: model_.canvasBg = (model_.canvasBg + 1) % 3; return true;", 1)
s = s.replace("    if (canvasBg_ == 1) p.fillRect(vx, vy, vw, vh, rgb(0x4a, 0x4e, 0x54));\n"
              "    else if (canvasBg_ == 2) p.fillRect(vx, vy, vw, vh, rgb(0xe6, 0xe6, 0xe6));",
              "    if (model_.canvasBg == 1) p.fillRect(vx, vy, vw, vh, rgb(0x4a, 0x4e, 0x54));\n"
              "    else if (model_.canvasBg == 2) p.fillRect(vx, vy, vw, vh, rgb(0xe6, 0xe6, 0xe6));", 1)
s = s.replace('{"خلفية الكانفس", 23, canvasBg_ != 0},', '{"خلفية الكانفس", 23, model_.canvasBg != 0},', 1)
assert 'canvasBg_' not in s
open(p, 'w').write(s)

p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
s = s.replace("        else if (which == 2) canvasBg_ = (canvasBg_ + 1) % 3;",
              "        else if (which == 2) model_.canvasBg = (model_.canvasBg + 1) % 3;", 1)
s = s.replace("    int canvasBgForTest() const { return canvasBg_; }",
              "    int canvasBgForTest() const { return model_.canvasBg; }", 1)
s = s.replace("    int canvasBg_ = 0;     // 0 dark, 1 mid, 2 checker\n", "", 1)
assert 'canvasBg_' not in s
open(p, 'w').write(s)
print('ok')
