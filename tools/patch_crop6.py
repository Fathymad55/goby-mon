p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()

bad = '''              << "\\t" << num(c.motionBlur) << "\\t" << num(c.glow)
              << "\\t" << num(c.cropL) << "\\t" << num(c.cropR) << "\\t" << num(c.cropT)
              << "\\t" << num(c.cropB);'''
good = '''              << "\\t" << num(c.motionBlur) << "\\t" << num(c.glow);'''
assert s.count(bad) == 1
s = s.replace(bad, good, 1)

bad2 = '''            if (parts.size() >= 81) {
                c.cropL = atof(parts[77].c_str());
                c.cropR = atof(parts[78].c_str());
                c.cropT = atof(parts[79].c_str());
                c.cropB = atof(parts[80].c_str());
            }
'''
assert s.count(bad2) == 1
s = s.replace(bad2, '', 1)
open(p, 'w').write(s)
print('project fixed')

# --- compositor: a crop takes the edges off in place, it does not stretch -----
p = '/workspace/goby-native/src/ui/Compositor.cpp'
s = open(p).read()
old = '''    double sw = std::max(1.0, sx1 - sx0), sh = std::max(1.0, sy1 - sy0);
    double fit = std::min((double)w / swFull, (double)h / shFull);
    double drawW = sw * fit * scale, drawH = sh * fit * scale;'''
new = '''    double sw = std::max(1.0, sx1 - sx0), sh = std::max(1.0, sy1 - sy0);
    // The layer keeps the size the whole source would have had: a crop takes the
    // edges off in place instead of stretching what is left.
    double fit = std::min((double)w / swFull, (double)h / shFull);
    double drawW = swFull * fit * scale, drawH = shFull * fit * scale;'''
assert s.count(old) == 1
s = s.replace(old, new, 1)
old2 = '''            int sx = (int)(sx0 + rx / drawW * sw);
            int sy = (int)(sy0 + ry / drawH * sh);'''
new2 = '''            // rx, ry run over the whole source; anything outside the crop
            // window is simply not drawn.
            double fx2 = rx / drawW * swFull, fy2 = ry / drawH * shFull;
            if (fx2 < sx0 || fx2 >= sx1 || fy2 < sy0 || fy2 >= sy1) continue;
            int sx = (int)fx2;
            int sy = (int)fy2;'''
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)
open(p, 'w').write(s)
print('compositor fixed')
