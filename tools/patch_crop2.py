import re
p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()

# --- save: append the four crop numbers to the clip line ---------------------
m = re.search(r'(f << "clip\\t".*?;)\n', s, re.S)
print('clip write found:', bool(m))
old_tail = None
# find the clip write statement end (it is one long chained expression)
idx = s.find('f << "clip\\t"')
end = s.find(';\n', idx)
line = s[idx:end]
newline = line + '\n              << "\\t" << num(c.cropL) << "\\t" << num(c.cropR) << "\\t" << num(c.cropT)\n              << "\\t" << num(c.cropB)'
s = s[:idx] + newline + s[end:]

# --- load: read them back when present --------------------------------------
old = """            if (parts.size() >= 77) {
                c.pan = atof(parts[73].c_str());"""
new = """            if (parts.size() >= 81) {
                c.cropL = atof(parts[77].c_str());
                c.cropR = atof(parts[78].c_str());
                c.cropT = atof(parts[79].c_str());
                c.cropB = atof(parts[80].c_str());
            }
            if (parts.size() >= 77) {
                c.pan = atof(parts[73].c_str());"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('project ok')
