p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()

block = '''            if (c.cropL > 0.0001 || c.cropR > 0.0001 || c.cropT > 0.0001 || c.cropB > 0.0001)
                f << "crop\\t" << num(c.cropL) << "\\t" << num(c.cropR) << "\\t" << num(c.cropT)
                  << "\\t" << num(c.cropB) << "\\n";
'''
assert s.count(block) == 1
s = s.replace(block, '', 1)

anchor = '''              << "\\t" << c.grade.keyMode << "\\n";'''
assert s.count(anchor) == 1
s = s.replace(anchor, anchor + '''
            // The crop is its own line, so it can never shift a column of the
            // clip line and break an older project.
''' + block.rstrip('\n'), 1)
open(p, 'w').write(s)
print('moved')
