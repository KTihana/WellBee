# Loads per-chain CSVs (newest archive containing the chain) into sqlite, one row per chain+product
# with the median shelf price / unit price across that chain's stores.
import csv, sqlite3, statistics, sys, os, collections
base = os.path.dirname(os.path.abspath(__file__))
SRC = {  # chain -> (dir, data date)
 **{c:(f"{base}/d/{c}", "2026-11-08") for c in ["konzum","lidl","spar","plodine","tommy","studenac","eurospin"]},
 **{c:(f"{base}/d5/{c}", "2026-11-05") for c in ["dm","kaufland"]},
}
db = sqlite3.connect(f"{base}/prices.sqlite"); db.execute("drop table if exists p")
db.execute("create table p(chain,date,pid,barcode,name,brand,category,unit,qty,price real,uprice real,nstores int)")
def f(x):
    try: return float(x.replace(",","."))
    except: return None
for chain,(d,date) in SRC.items():
    prods={r["product_id"]:r for r in csv.DictReader(open(f"{d}/products.csv",encoding="utf-8"))}
    pr=collections.defaultdict(lambda:([],[]))
    for r in csv.DictReader(open(f"{d}/prices.csv",encoding="utf-8")):
        if r.get("available")=="0": continue
        p=f(r["price"]); u=f(r["unit_price"] or "")
        if p and p>0:
            pr[r["product_id"]][0].append(p)
            if u: pr[r["product_id"]][1].append(u)
    rows=[]
    for pid,(ps,us) in pr.items():
        r=prods.get(pid)
        if not r: continue
        rows.append((chain,date,pid,r["barcode"],r["name"],r["brand"],r["category"],r["unit"],r["quantity"],statistics.median(ps),statistics.median(us) if us else None,len(ps)))
    db.executemany("insert into p values(?,?,?,?,?,?,?,?,?,?,?,?)",rows); print(chain,len(rows))
db.commit()
