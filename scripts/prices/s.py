import sqlite3,sys,re,unicodedata,statistics
db=sqlite3.connect("/private/tmp/claude-501/-Volumes-KINGSTON-Projects-Tihana-WellBee/5a95f8f0-5bd2-408a-8bd7-22b6c9b236df/scratchpad/prices/prices.sqlite")
def norm(s): return unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower()
rows=[(c,n,b,cat,u,q,p,up) for c,n,b,cat,u,q,p,up in db.execute("select chain,name,brand,category,unit,qty,price,uprice from p")]
rows=[(c,norm(n),n,b,cat,u,q,p,up) for c,n,b,cat,u,q,p,up in rows]
inc=re.compile(sys.argv[1]); exc=re.compile(sys.argv[2]) if len(sys.argv)>2 and sys.argv[2] else None
lim=int(sys.argv[3]) if len(sys.argv)>3 else 12
m=[r for r in rows if inc.search(r[1]) and not (exc and exc.search(r[1]))]
import collections
by=collections.defaultdict(list)
for r in m: by[r[0]].append(r)
print({c:len(v) for c,v in by.items()})
for r in sorted(m,key=lambda r:(r[7]))[::max(1,len(m)//lim)][:lim]: print(r[0],r[2],r[4],r[5],r[6],r[7],r[8])
