# PRD 정합성 검사(make-prd spec-common §8B 중 기계 검사 가능한 항목). 사용법: python3 scripts/check-prd.py .
import re, glob, os, sys
R = sys.argv[1]; P = os.path.join(R, "docs/prd")
files = sorted(glob.glob(P + "/*.md")) + sorted(glob.glob(P + "/screens/*.md"))
txt = {os.path.relpath(f, P): open(f).read() for f in files}
errs, warns = [], []
def fm(t):
    m = re.match(r"---\n(.*?)\n---", t, re.S); d = {}
    if m:
        for l in m.group(1).splitlines():
            if ":" in l: k, v = l.split(":", 1); d[k.strip()] = v.strip()
    return d
meta = {f: fm(t) for f, t in txt.items()}
ids = {}
for f, d in meta.items():
    for k in ("doc_id", "version", "status"):
        if k not in d: errs.append(f"[frontmatter] {f}: {k} 없음")
    if d.get("doc_id") in ids: errs.append(f"[doc_id 중복] {d['doc_id']}")
    ids[d.get("doc_id")] = f
for f, d in meta.items():
    for dep in re.findall(r"PRD-[^,\]\s]+", d.get("depends_on", "")):
        if dep not in ids: errs.append(f"[depends_on] {f}: {dep} 없는 문서")
# 9. 번호 연속, 색인 1:1
nums = sorted(int(os.path.basename(f)[:2]) for f in txt if "/" not in f)
if nums != list(range(1, len(nums) + 1)): errs.append(f"[번호 연속] {nums}")
idx = re.findall(r"^\| *([\w/가-힣_.-]+\.md) *\| *(PRD-[^ |]+) *\| *([\d.]+) *\|", txt["01_공통규약.md"], re.M)
ip = {p: (d, v) for p, d, v in idx}
for f in txt:
    if f not in ip: errs.append(f"[색인 누락] {f}")
    else:
        d, v = ip[f]
        if d != meta[f].get("doc_id"): errs.append(f"[색인 doc_id] {f}: 색인 {d} / 문서 {meta[f].get('doc_id')}")
        if v != meta[f].get("version"): warns.append(f"[색인 version] {f}: 색인 {v} / 문서 {meta[f].get('version')}")
for p in ip:
    if p not in txt: errs.append(f"[색인 유령] {p}")
alltxt = "\n".join(txt.values())
# ID 정의/참조
defs = {}
for f, t in txt.items():
    for m in re.finditer(r"^### (REQ-[A-Z]+-\d{3})", t, re.M): defs.setdefault(m.group(1), f)
    for m in re.finditer(r"^\| *((?:F|BR|OQ|FLOW|SCR|PP|H|RISK)-\d{2,3}|(?:CPY|ERR|EVT|EL)-[A-Z0-9]+-\d{3}|TC-[A-Z]+-\d{3}-\d{2}|EVT-[A-Z_]+) *\|", t, re.M): defs.setdefault(m.group(1), f)
    for m in re.finditer(r"^#+ *(FLOW-\d{3}|SCR-\d{3}|BR-\d{3}|OQ-\d{3})\b", t, re.M): defs.setdefault(m.group(1), f)
    # 범위외 표는 "| F-020 트리 테마 추가 |"처럼 이름을 같은 칸에 쓴다
    for m in re.finditer(r"^\| *(F-\d{3})\b", t, re.M): defs.setdefault(m.group(1), f)
for m in re.finditer(r"(?:^|\n)(?:doc_id: PRD-)(SCR-\d{3})", alltxt): defs.setdefault(m.group(1), "screens")
# AC 정의
acs = {}
for f, t in txt.items():
    cur = None
    for l in t.splitlines():
        m = re.match(r"### (REQ-[A-Z]+-\d{3})", l)
        if m: cur = m.group(1); continue
        if l.startswith("#") and not l.startswith("####"): cur = None
        m = re.match(r"- \*\*AC-(\d+)", l)
        if m and cur: acs[f"{cur}/AC-{m.group(1)}"] = f
pat = r"\b((?:REQ-[A-Z]+-\d{3})(?:/AC-\d+)?|(?:CPY|ERR)-[A-Z0-9]+-\d{3}|(?:BR|OQ|FLOW|SCR)-\d{3}|F-\d{3}|TC-[A-Z]+-\d{3}-\d{2})\b"
undef = {}
for f, t in txt.items():
    for m in re.finditer(pat, t):
        i = m.group(1)
        if "/AC-" in i: ok = i in acs
        else: ok = i in defs
        if not ok: undef.setdefault(i, set()).add(f)
for i, fs in sorted(undef.items()): errs.append(f"[정의 없는 참조] {i} ← {', '.join(sorted(fs))[:120]}")
# TC 표: AC 참조, 자동화
tcs = re.findall(r"^\| *(TC-[A-Z]+-\d{3}-\d{2}) *\| *([^|]+)\|.*\| *([^|]*)\|\s*$", alltxt, re.M)
tc_ac = {}
for tc, ac, auto in tcs:
    for a in re.findall(r"REQ-[A-Z]+-\d{3}/AC-\d+", ac): tc_ac.setdefault(a, []).append((tc, auto.strip()))
for a in acs:
    if a not in tc_ac: errs.append(f"[AC→TC 없음] {a}")
# F→REQ
fs = re.findall(r"^\| *(F-\d{3}) *\| *(P\d)", txt["02_제품개요.md"], re.M)
for F, pr in fs:
    linked = re.search(r"연결 기능:[^\n]*\b" + F + r"\b", alltxt) or re.search(r"^\| *" + F + r" *\|[^\n]*REQ-", txt["02_제품개요.md"], re.M)
    if not linked: errs.append(f"[F→REQ 없음] {F} {pr}")
# P0 자동화: P0 F에 연결된 REQ의 TC 중 자동화 N
p0 = {F for F, pr in fs if pr == "P0"}
for f, t in txt.items():
    for blk in re.split(r"(?=^### REQ-)", t, flags=re.M):
        m = re.match(r"### (REQ-[A-Z]+-\d{3})", blk)
        if not m: continue
        lf = set(re.findall(r"F-\d{3}", (re.search(r"연결 기능:[^\n]*", blk) or [""])[0] if re.search(r"연결 기능:", blk) else ""))
        if lf & p0:
            for a, lst in tc_ac.items():
                if a.startswith(m.group(1) + "/"):
                    for tc, auto in lst:
                        if not auto.startswith("Y"): warns.append(f"[P0 수동 TC] {tc} ({a}) 자동화={auto[:30]}")
# 10. flows 양방향
flowtxt = txt["05_유저플로우.md"]
for f, d in meta.items():
    if not f.startswith("screens/"): continue
    scr = d["doc_id"].replace("PRD-", "")
    for fl in re.findall(r"FLOW-\d{3}/S\w+", d.get("flows", "")):
        F, S = fl.split("/")
        sec = re.search(r"## " + F + r".*?(?=\n## |\Z)", flowtxt, re.S)
        if not sec or not re.search(r'\b' + S + r'\b[^"\n]*' + scr, sec.group(0)): errs.append(f"[flows] {f}: {fl}가 05에서 {scr}를 가리키지 않음")
for F in re.findall(r"^## (FLOW-\d{3})", flowtxt, re.M):
    sec = re.search(r"## " + F + r".*?(?=\n## |\Z)", flowtxt, re.S).group(0)
    for S, scr in re.findall(r'\["(S\w+) · (SCR-\d{3})', sec):
        sf = [f for f, d in meta.items() if d.get("doc_id") == "PRD-" + scr]
        if sf and f"{F}/{S}" not in meta[sf[0]].get("flows", ""): errs.append(f"[flows 역방향] {F}/{S} → {scr} 화면 문서 flows에 없음")
# 13. Mermaid
for f, t in txt.items():
    if t.count("```mermaid") and t.count("```") % 2: errs.append(f"[mermaid 펜스] {f}")
    for b in re.findall(r"```mermaid\n(.*?)```", t, re.S):
        if not re.match(r"\s*(flowchart|graph|stateDiagram-v2|sequenceDiagram|erDiagram)", b): errs.append(f"[mermaid 종류] {f}")
print(f"문서 {len(txt)}, REQ {sum(1 for k in defs if k.startswith('REQ'))}, AC {len(acs)}, TC {len(tcs)}")
print("오류", len(errs)); [print(" ", e) for e in errs]
print("경고", len(warns)); [print(" ", w) for w in warns]
