p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()

start = s.find("    void pinDragForTest(int corner, int dx, int dy) {")
assert start > 0
# find the matching closing brace of the function
depth = 0
i = s.find('{', start)
j = i
while True:
    if s[j] == '{':
        depth += 1
    elif s[j] == '}':
        depth -= 1
        if depth == 0:
            break
    j += 1
body = s[start:j + 1]
s = s[:start] + s[j + 1:]

anchor = "    void cropDragForTest(int dx) {"
assert s.count(anchor) == 1
s = s.replace(anchor, body + "\n\n" + anchor, 1)
open(p, 'w').write(s)
print('moved hook')
