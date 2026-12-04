# Price-estimate engine: reads prices.sqlite (built by build_db.py) + spec.txt, writes estimates.json (debug output).
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import sqlite3, re, sys, unicodedata, statistics, json, os, collections
base = os.path.dirname(os.path.abspath(__file__))
def norm(s):
    s = s.replace("\u0111","d").replace("\u0110","D")
    return unicodedata.normalize("NFKD", s).encode("ascii","ignore").decode().lower()
db = sqlite3.connect(f"{base}/prices.sqlite")
ROWS = [(c,date,norm(n),cat and norm(cat) or "",u or "",q or "",p,up) for c,date,n,cat,u,q,p,up in
        db.execute("select chain,date,name,category,unit,qty,price,uprice from p")]
NUM = r"(\d+(?:[.,]\d+)?)"
UNITS = {"kg":("m",1000),"g":("m",1),"gr":("m",1),"dag":("m",10),"l":("m",1000),"lit":("m",1000),"dl":("m",100),"cl":("m",10),"ml":("m",1)}
def f(x): return float(x.replace(",", "."))
def parse_size(name, unit, qty):
    # multipack NxM unit
    m = re.search(NUM + r"\s*x\s*" + NUM + r"\s*(kg|gr|g|ml|cl|dl|l)\b", name)
    if m: k,mul = UNITS[m.group(3)]; return ("m", f(m.group(1))*f(m.group(2))*mul)
    m = re.search(NUM + r"\s*(kg|gr|g|ml|cl|dl|l)\b", name)
    if m: k,mul = UNITS[m.group(2)]; return ("m", f(m.group(1))*mul)
    m = re.search(r"(\d+)\s*(?:kom|kaps|tbl|tabl|caps|sach|vrec|\/1\b)", name)
    if m and re.search(r"kaps|tbl|tabl|caps|kom|/1", name): return ("c", float(m.group(1)))
    q = norm(qty); u = norm(unit)
    m = re.match(NUM + r"\s*(kg|g|l|ml)$", q)
    if m: k,mul = UNITS[m.group(2)]; return ("m", f(m.group(1))*mul)
    if re.fullmatch(NUM, q.strip() or "x"):
        if u in ("kg","l"): return ("m", f(q)*1000)
        if u in ("kom","ko"): return ("c", f(q))
    return None
def sizes(p):
    return parse_size(p[2], p[4], p[5])
FROZEN = re.compile(r"smrz|zamrz|frizo|hortex|frozen|iqf|deep|duboko")
def run(spec):
    (iid,en,hr,cat,pack,unit,mode,inc,exc,catf) = spec[:10]
    pack = float(pack); kind = "c" if unit in ("pcs","caps","tabs") else "m"
    inc = re.compile(inc); exc = re.compile(exc) if exc else None; catf = re.compile(catf) if catf else None
    lo,hi = (0.6,1.6) if mode.startswith("near") else (0.15,8)
    per = collections.defaultdict(list)
    for r in ROWS:
        c,date,name,cc,u,q,p,up = r
        text = name + " " + cc if cat == "frozen" else name
        if cat == "frozen" and not FROZEN.search(text): continue
        if not inc.search(text) or (exc and exc.search(text)) or (catf and not catf.search(cc)): continue
        if p is None or p < 0.1: continue
        if mode=="each":
            per[(c,date)].append(p); continue
        s = parse_size(name,u,q)
        if not s or s[0]!=kind or s[1] <= 0: continue
        ratio = s[1]/pack
        if not (lo <= ratio <= hi): continue
        per[(c,date)].append(p/ratio)
    # product-level outlier trimming: drop values outside 0.4x..2.5x of the pooled median
    allv = [v for l in per.values() for v in l]
    if len(allv) >= 5:
        g = statistics.median(allv)
        per = {k:[v for v in l if 0.4*g <= v <= 2.5*g] for k,l in per.items()}
    return per
def summarize(per, minp=2):
    stores = {}
    for (c,date),v in per.items():
        if len(v) >= minp: stores[c] = (statistics.median(v), len(v), date)
    return stores
if __name__ == "__main__":
    for ln in open(f"{base}/{sys.argv[1] if len(sys.argv)>1 else 'spec.txt'}", encoding="utf-8"):
        ln = ln.rstrip("\n")
        if not ln.strip() or ln.startswith("#"): continue
        from parse_spec import parse_line
        h,i,e = parse_line(ln+"\n"); sp = h+[i,e,""]
        per = run(sp); st = summarize(per, 1 if sp[6].endswith("1") else 2)
        meds = [v[0] for v in st.values()]
        print(f"{sp[0]:24s} n={sum(len(v) for v in per.values()):4d} ch={len(st)} ", (f"med={statistics.median(meds):.2f} lo={min(meds):.2f} hi={max(meds):.2f} "+" ".join(f"{c[:3]}{v[0]:.2f}({v[1]})" for c,v in st.items())) if meds else "NO DATA")
