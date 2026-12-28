p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()
old = """            if (canvasTool_ == 0 && previewFrame_[2] > 0 && ev.y >= previewFrame_[1] &&
                ev.y < previewFrame_[1] + previewFrame_[3] && ev.x >= previewFrame_[0] &&
                ev.x < previewFrame_[0] + previewFrame_[2]) {"""
new = """            // The margin lets a handle that sits exactly on the frame's edge be
            // grabbed: a full-frame layer's corner handle is on the border.
            if (canvasTool_ == 0 && previewFrame_[2] > 0 &&
                ev.y >= previewFrame_[1] - 14 &&
                ev.y < previewFrame_[1] + previewFrame_[3] + 14 &&
                ev.x >= previewFrame_[0] - 14 &&
                ev.x < previewFrame_[0] + previewFrame_[2] + 14) {"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('ok')
