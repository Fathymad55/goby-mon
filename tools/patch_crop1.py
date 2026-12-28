p = '/workspace/goby-native/src/core/Model.h'
s = open(p).read()
old = """    double posX = 0.5, posY = 0.5;  // centre of the layer"""
new = """    // Crop, as fractions of the source taken off each side. A crop never
    // touches the file: it changes the window the compositor samples.
    double cropL = 0.0, cropR = 0.0, cropT = 0.0, cropB = 0.0;
    double posX = 0.5, posY = 0.5;  // centre of the layer"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('model ok')

p = '/workspace/goby-native/src/ui/Compositor.cpp'
s = open(p).read()
old2 = """    double sw = src->w, sh = src->h;
    double fit = std::min((double)w / sw, (double)h / sh);
    double drawW = sw * fit * scale, drawH = sh * fit * scale;"""
new2 = """    // The crop picks the window of the source that is sampled; everything
    // downstream (scale, rotation, grade) works on that window, so a cropped
    // clip is the same clip in the preview and in the export.
    const double cl = std::max(0.0, std::min(0.45, c.cropL));
    const double cr = std::max(0.0, std::min(0.45, c.cropR));
    const double ct = std::max(0.0, std::min(0.45, c.cropT));
    const double cb = std::max(0.0, std::min(0.45, c.cropB));
    const double swFull = src->w, shFull = src->h;
    const double sx0 = cl * swFull, sx1 = (1.0 - cr) * swFull;
    const double sy0 = ct * shFull, sy1 = (1.0 - cb) * shFull;
    double sw = std::max(1.0, sx1 - sx0), sh = std::max(1.0, sy1 - sy0);
    double fit = std::min((double)w / swFull, (double)h / shFull);
    double drawW = sw * fit * scale, drawH = sh * fit * scale;"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)
old3 = """            int sx = (int)(rx / drawW * sw);
            int sy = (int)(ry / drawH * sh);
            sx = std::min(src->w - 1, std::max(0, sx));
            sy = std::min(src->h - 1, std::max(0, sy));"""
new3 = """            int sx = (int)(sx0 + rx / drawW * sw);
            int sy = (int)(sy0 + ry / drawH * sh);
            sx = std::min(src->w - 1, std::max(0, sx));
            sy = std::min(src->h - 1, std::max(0, sy));"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)
open(p, 'w').write(s)
print('compositor ok')
