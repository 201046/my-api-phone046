#!/usr/bin/env python3
"""打包：把 index.html 里的 46 个 css 合成 all.css，把 95 个 js 合成 bundle.json。
改了任何 css / js 之后，部署前都要重新运行一次：python3 tools/build.py
（Cloudflare Pages 可以把它填进「构建命令」，就不用手动跑了）"""
import re, json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
h = open('index.html', encoding='utf8').read()
files = re.findall(r"'([^']+\.js)'", re.search(r"files=\[(.*?)\],jobs", h, re.S).group(1))
css = [x.strip() for x in open('tools/css-order.txt', encoding='utf8') if x.strip()]   # css 的先后顺序（和以前 index.html 里一致；新增 css 就加到这个文件末尾）
out = []
for c in css:
    out.append('/* ==== %s ==== */\n%s\n' % (c, open(c, encoding='utf8').read()))
open('all.css', 'w', encoding='utf8').write(''.join(out))
bundle = {f: open(f, encoding='utf8').read() for f in files}
bundle['__v'] = re.search(r"var B='([^']+)'", h).group(1)   # 版本戳：页面只认和自己 B 相同的 bundle，旧包会被自动忽略
open('bundle.json', 'w', encoding='utf8').write(json.dumps(bundle, ensure_ascii=False, separators=(',', ':')))
print('css', len(css), '个 -> all.css；js', len(files), '个 -> bundle.json')
