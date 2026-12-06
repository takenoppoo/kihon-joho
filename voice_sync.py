# 音声の「そろえる」ツール。前の audio フォルダ（古い音声）を入れたまま実行します。
#  ・消した問題の音声を削除
#  ・内容が変わった問題の音声を削除して作り直し
#  ・まだ音声がない問題を新しく生成（VOICEVOXを起動しておく）
# 使い方:  python voice_sync.py          （まず結果を見せて、確認してから実行）
#          python voice_sync.py --check  （何も消さず、結果だけ見る）
#          python voice_sync.py --yes    （確認なしで実行）
#          python voice_sync.py --all    （技術系の分野も生成する）
#          python voice_sync.py --regen-unknown  （記録のない音声も作り直す）
#          python voice_sync.py --force  （今ある音声をすべて、今の文章から作り直す）
import json, re, io, wave, shutil, subprocess, urllib.request, urllib.parse, os, sys, glob, hashlib, threading
from concurrent.futures import ThreadPoolExecutor
os.chdir(os.path.dirname(os.path.abspath(__file__)))
A = sys.argv
CHECK = "--check" in A; YES = "--yes" in A; ALL = "--all" in A; UNK = "--regen-unknown" in A; FORCE = "--force" in A
HOST = "http://127.0.0.1:50021"; SPEAKER = 3; MARK = "アイウエ"
JOBS = 8; SYN = 8
for a in A:
    if a.startswith("--jobs="): JOBS = int(a.split("=")[1])
    if a.startswith("--syn="): SYN = int(a.split("=")[1])
ONLY = {"pm", "sm", "audit", "sstr", "splan", "mgmt", "tech", "biz", "corp", "law"}

VOLS = []
for fn in sorted(glob.glob("data_vol*.js")):
    s = open(fn, encoding="utf-8").read()
    VOLS.append(json.loads(s[s.index(".push(") + 6 : s.rindex(");")]))

def base_of(vol, q):
    return ("ex%d" % q["ex"]) if vol == 1 else ("v%02d_ex%d" % (vol, q["ex"]))
def extra(q, clean):
    r = []
    if q.get("steptext"): r.append(q["steptext"])
    if q.get("calc"):
        for st in q["calc"]: r.append("\n".join([st["t"]] + st["l"]))
    if q.get("fin"): r.append(q["fin"] if (not clean or q.get("fixed")) else re.sub("よって、答えは「[アイウエ]」の", "正解は、", q["fin"]))
    return r
def texts(vol, q):
    n = q["ex"]
    full = "\n".join(["例題%d" % n, q["q"]] + ["%s、%s" % (MARK[i], "図" if t0.startswith("img:") else t0) for i, t0 in enumerate(q["choices"])] + ["答えは、%sです。" % MARK[q["ans"]], q["story"], q["meaning"]] + extra(q, False))
    mt = re.sub(r"よって、答えは「[アイウエ]」の「([\s\S]*)」です。", r"正解は、「\1」です。", q["meaning"])
    exp = "\n".join([q["story"], mt] + extra(q, True))
    return full, exp
def h(t): return hashlib.sha1(t.encode("utf-8")).hexdigest()[:12]

cur = {}      # base -> (hash, full, exp, wanted)
for v in VOLS:
    wanted_vol = ALL or v.get("field") in ONLY or v["vol"] >= 2501
    for q in sorted({q["ex"]: q for q in v["qs"]}.values(), key=lambda q: q["ex"]):
        f, e = texts(v["vol"], q)
        cur[base_of(v["vol"], q)] = (h(f + "\n@@\n" + e), f, e, wanted_vol)

os.makedirs("audio", exist_ok=True)
state = {}
for p in ("audio/voice_state.json", "voice_state_baseline.json"):
    if os.path.exists(p):
        state = json.load(open(p, encoding="utf-8")); break
files = {}
for fn in os.listdir("audio"):
    b, e = os.path.splitext(fn)
    if e in (".mp3", ".wav"):
        files.setdefault(re.sub(r"_exp$", "", b), []).append(fn)

obsolete = sorted(b for b in files if b not in cur)
changed = sorted(b for b in files if b in cur and b in state and state[b] != cur[b][0])
unknown = sorted(b for b in files if b in cur and b not in state)
redo = set(changed) | (set(unknown) if UNK else set()) | ({b for b in files if b in cur and cur[b][3]} if FORCE else set())
missing = sorted(b for b, c in cur.items() if c[3] and (b not in files or b in redo or any(not any(x.startswith(b + s + ".") for x in files[b]) for s in ("", "_exp"))))
print("現在の問題:", len(cur), "／音声のある問題:", len(files))
print("  消した問題の音声（削除）      :", len(obsolete))
print("  内容が変わった問題（作り直し）:", len(changed), ("＋記録なし %d" % len(unknown) if UNK else ""))
print("  音声がない問題（新しく生成）  :", len(missing) - len(redo & set(missing)) if False else len(missing))
if obsolete: print("   削除例:", ", ".join(obsolete[:8]), "…" if len(obsolete) > 8 else "")
if CHECK: sys.exit(0)
if not (obsolete or missing):
    print("やることはありません。"); sys.exit(0)
if not YES:
    if input("この内容で実行しますか？ (y/N) ").strip().lower() != "y": sys.exit(0)

def rm(b):
    n = 0
    for fn in files.get(b, []):
        for s in ("", "_exp"):
            pass
    for fn in list(os.listdir("audio")):
        bb, e = os.path.splitext(fn)
        if e in (".mp3", ".wav") and re.sub(r"_exp$", "", bb) == b:
            os.remove("audio/" + fn); n += 1
    return n
nd = sum(rm(b) for b in obsolete) + sum(rm(b) for b in redo)
print("音声ファイルを", nd, "個削除しました")

if missing:
    try:
        urllib.request.urlopen(HOST + "/version", timeout=5).read()
    except Exception as e:
        print("VOICEVOXにつながりません。起動してからもう一度実行してください（削除は済んでいます）。"); print(e); sys.exit(1)
    ffmpeg = shutil.which("ffmpeg")
    sem = threading.Semaphore(SYN)
    def post(path, data=None, ctype=None):
        req = urllib.request.Request(HOST + path, data=data, method="POST")
        if ctype: req.add_header("Content-Type", ctype)
        return urllib.request.urlopen(req).read()
    def synth(sentence):
        with sem:
            for t in range(3):
                try:
                    qq = post("/audio_query?" + urllib.parse.urlencode({"text": sentence, "speaker": SPEAKER}))
                    return post("/synthesis?speaker=%d" % SPEAKER, qq, "application/json")
                except Exception:
                    if t == 2: raise
    pool = ThreadPoolExecutor(max_workers=SYN)
    def speak(text):
        lines = [l.strip() for l in text.split("\n") if l.strip()]
        out = io.BytesIO(); w = None
        for data in pool.map(synth, lines):
            wav = wave.open(io.BytesIO(data))
            if w is None:
                w = wave.open(out, "wb"); w.setparams(wav.getparams())
            w.writeframes(wav.readframes(wav.getnframes())); w.writeframes(b"\x00\x00" * int(wav.getframerate() * 0.35))
        w.close(); return out.getvalue()
    def save(name, text):
        for ext in (".mp3", ".wav"):
            if os.path.exists("audio/" + name + ext): return
        wav = speak(text)
        if ffmpeg:
            p = subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", "-", "-b:a", "64k", "-f", "mp3", "-"], input=wav, capture_output=True, check=True)
            open("audio/" + name + ".mp3", "wb").write(p.stdout)
        else:
            open("audio/" + name + ".wav", "wb").write(wav)
    def work(b):
        try:
            c = cur[b]; save(b, c[1]); save(b + "_exp", c[2]); print("done", b, flush=True); return b
        except Exception as e:
            print("失敗", b, e, flush=True); return None
    with ThreadPoolExecutor(max_workers=JOBS) as ex:
        list(ex.map(work, missing))

# 目録と記録を作り直す
m = {}
for fn in sorted(os.listdir("audio")):
    b, e = os.path.splitext(fn)
    if e in (".mp3", ".wav") and (b not in m or e == ".mp3"): m[b] = fn
json.dump(m, open("audio/manifest.json", "w"), ensure_ascii=False)
open("audio/manifest.js", "w", encoding="utf-8").write("window.AUDIO_MANIFEST=" + json.dumps(m, ensure_ascii=False) + ";")
have = {re.sub(r"_exp$", "", b) for b in m}
# 今回作った音声だけ「今の文章」の記録にする。前からある音声は前の記録のまま残す（古い音声を「最新」と偽らない）
made = set(missing)
newstate = {}
for b in have:
    if b not in cur: continue
    if b in made: newstate[b] = cur[b][0]
    elif b in state: newstate[b] = state[b]
json.dump(newstate, open("audio/voice_state.json", "w", encoding="utf-8"))
print("完了。音声のある問題:", len(have), "／目録:", len(m), "ファイル")
