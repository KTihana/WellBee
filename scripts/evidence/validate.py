import json,re,glob,urllib.request,time,sys
D="/Volumes/KINGSTON/Projects/Tihana/WellBee/docs/"
b=json.load(open(D+"evidence/baseline.json")); r=json.load(open(D+"evidence/research.json"))
# unique ids
ids=[i["id"] for i in b["items"]+b["screening"]+r["items"]]; assert len(ids)==len(set(ids)),[x for x in ids if ids.count(x)>1]
# DNA vocabulary
dn=set()
for f in [D+"dna-markers.seed.json"]+glob.glob(D+"dna-markers/*.json"):
    for m in re.findall(r'"target": *"([^"]*)"',open(f).read()): dn.add(m)
mine=set()
for it in b["items"]+b["screening"]+b["pregnancyOverrides"]["overrides"]+r["items"]:
    for a in it.get("affects",[]): mine.add(a["target"])
new=sorted(mine-dn); print("targets shared with DNA vocab:",len(mine&dn),"| new:",len(new)); print(new)
# every target is in the merged registry (docs/evidence/targets.json, built by build_targets.py)
reg=set(json.load(open(D+"evidence/targets.json"))["targets"]); miss=sorted(mine-reg); assert not miss,("targets missing from docs/evidence/targets.json: run build_targets.py",miss)
# every item has source with url
for it in b["items"]+b["screening"]+r["items"]:
    assert it["sources"] and all(s.get("url") for s in it["sources"]),it["id"]
# pmid check
pm={}
for it in r["items"]+b["items"]+b["pregnancyOverrides"]["overrides"]:
    for s in it["sources"]:
        if s.get("pmid"): pm[s["pmid"]]=s
for s in b["sources"].values():
    if s.get("pmid"): pm[s["pmid"]]=s
ks=list(pm)
bad=0
for i in range(0,len(ks),50):
    ch=ks[i:i+50]
    j=json.load(urllib.request.urlopen("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id="+",".join(ch)))
    for k in ch:
        d=j["result"].get(k)
        if not d: print("MISSING",k); bad+=1; continue
        au=(d["authors"][0]["name"].split()[0] if d["authors"] else "").lower().replace("é","e")
        lab=pm[k]["label"].lower().replace("é","e").replace("ë","e").replace("ö","o")
        yr=d["pubdate"][:4]
        doi=[a["value"] for a in d.get("articleids",[]) if a["idtype"]=="doi"]
        ok=(au in lab or au.replace("-","") in lab.replace("-","") or not au) and abs(int(yr)-int(pm[k].get("year") or yr))<=1
        dok=(not pm[k].get("doi")) or (doi and doi[0].lower()==pm[k]["doi"].lower())
        if not ok or not dok: print("CHECK",k,d["authors"][0]["name"] if d["authors"] else "",yr,d["title"][:60],doi[:1],"| label:",pm[k]["label"][:60],pm[k].get("doi")); bad+=1
    time.sleep(0.4)
print("pmids",len(ks),"bad",bad)
