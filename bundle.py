# data_vol*.js をまとめて、少ないファイルにする（GitHub Pages のアクセス制限を避けるため）
# 問題を直したあとは、このファイルを実行してからアップロードしてください:  python bundle.py
import glob, os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)))
fs = sorted(glob.glob("data_vol*.js"), key=lambda f: int(re.search(r"(\d+)", f).group(1)))
N = 4
per = -(-len(fs) // N)
for old in glob.glob("data_bundle_*.js"): os.remove(old)
names = []
for i in range(N):
    part = fs[i * per:(i + 1) * per]
    if not part: break
    n = "data_bundle_%d.js" % (i + 1)
    open(n, "w", encoding="utf-8").write("\n".join(open(f, encoding="utf-8").read().rstrip() for f in part) + "\n")
    names.append(n)
idx = open("index.html", encoding="utf-8").read()
tags = "".join('<script src="%s"></script>\n' % n for n in names)
idx = re.sub(r'(?:<script[^>]*src="(?:data_vol\d+|data_bundle_\d+)\.js"[^>]*></script>\s*)+', tags, idx, count=1)
idx = re.sub(r'<script[^>]*src="data_vol\d+\.js"[^>]*></script>\s*', "", idx)
open("index.html", "w", encoding="utf-8").write(idx)
sw = open("sw.js", encoding="utf-8").read()
sw = re.sub(r"'data_(?:vol\d+|bundle_\d+)\.js',?\s*", "", sw)
sw = sw.replace("'sync_config.js',", "'sync_config.js'," + ",".join("'%s'" % n for n in names) + ",", 1)
open("sw.js", "w", encoding="utf-8").write(sw)
print("まとめました:", names, "（元", len(fs), "ファイル）")
