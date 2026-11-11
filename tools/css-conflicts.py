#!/usr/bin/env python3
"""css-conflicts.py —— 找出「同一个选择器、同一个属性在多个 css 文件里都写了」的地方。
这类重复就是以后样式互相打架（比如这次的文字错位）的根源。
用法：在 my-api-phone 目录里运行  python3 tools/css-conflicts.py [最少重复文件数，默认2]
文件顺序按 index.html 里 <link> 的先后（后面的会盖掉前面的）。"""
import re, sys, collections
html = open('index.html', encoding='utf-8').read()
files = re.findall(r'<link[^>]+href="([^"?]+\.css)', html)
minf = int(sys.argv[1]) if len(sys.argv) > 1 else 2
seen = collections.defaultdict(lambda: collections.defaultdict(list))  # (sel,prop)->file->[value]
def parse(css, fname, ctx=''):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    i = 0
    while i < len(css):
        j = css.find('{', i)
        if j < 0: break
        head = css[i:j].strip()
        d, k = 1, j + 1
        while k < len(css) and d:
            d += (css[k] == '{') - (css[k] == '}'); k += 1
        body = css[j + 1:k - 1]
        if head.startswith('@media') or head.startswith('@supports'):
            parse(body, fname, ctx + head + ' ')
        elif not head.startswith('@'):
            for sel in [x.strip() for x in head.split(',') if x.strip()]:
                for m in re.finditer(r'([\w-]+)\s*:\s*([^;]+)', body):
                    seen[(ctx + sel, m.group(1).lower())][fname].append(m.group(2).strip())
        i = k
for f in files:
    try: parse(open(f, encoding='utf-8').read(), f)
    except FileNotFoundError: pass
rows = [(k, v) for k, v in seen.items() if len(v) >= minf]
rows.sort(key=lambda r: (-len(r[1]), r[0]))
print('共 %d 处「同选择器 + 同属性」在 %d 个以上文件里重复\n' % (len(rows), minf))
for (sel, prop), v in rows[:200]:
    print('%s { %s }' % (sel[:70], prop))
    for f in files:
        if f in v: print('    %-18s %s' % (f, ' → '.join(v[f])[:80]))
