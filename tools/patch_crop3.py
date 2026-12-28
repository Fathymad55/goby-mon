import re, subprocess
p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()

# 1. take the crop fields back out of the positional clip line
bad = '''              << "\\t" << num(c.cropL) << "\\t" << num(c.cropR) << "\\t" << num(c.cropT)
              << "\\t" << num(c.cropB);
'''
assert s.count(bad) == 1
s = s.replace(bad, ';\n', 1)

# 2. find how mask lines address their clip, so crop can use the same scheme
i = s.find('f << "mask\\t"')
print(s[i-200:i+320])
