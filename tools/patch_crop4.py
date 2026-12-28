p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()

# --- write: a crop line right after the clip line, addressed the same way the
# mask line is (it belongs to the clip just written).
anchor = '''            if (c.mask.active() || !c.mask.keys.empty() || !c.mask.points.empty()) {'''
add = '''            if (c.cropL > 0.0001 || c.cropR > 0.0001 || c.cropT > 0.0001 || c.cropB > 0.0001)
                f << "crop\\t" << num(c.cropL) << "\\t" << num(c.cropR) << "\\t" << num(c.cropT)
                  << "\\t" << num(c.cropB) << "\\n";
''' + anchor
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)

# --- read: apply to the clip that was just read.
old = '''        } else if (parts[0] == "mask" && parts.size() >= 9 && !loaded.tracks.empty() &&'''
new = '''        } else if (parts[0] == "crop" && parts.size() >= 5 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            Clip& cc = loaded.tracks.back().clips.back();
            cc.cropL = atof(parts[1].c_str());
            cc.cropR = atof(parts[2].c_str());
            cc.cropT = atof(parts[3].c_str());
            cc.cropB = atof(parts[4].c_str());
        } else if (parts[0] == "mask" && parts.size() >= 9 && !loaded.tracks.empty() &&'''
assert s.count(old) == 1
s = s.replace(old, new, 1)

open(p, 'w').write(s)
print('crop project ok')
