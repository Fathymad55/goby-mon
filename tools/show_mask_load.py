p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()

i = s.find('parts[0] == "mask"')
print(s[i:i+700])
