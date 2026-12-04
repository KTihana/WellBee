import json,sys,urllib.request,urllib.parse,time
def get(u):
    for i in range(3):
        try: return json.load(urllib.request.urlopen(u,timeout=30))
        except Exception as e: time.sleep(1.5)
    return None
qs=[l.strip() for l in open(sys.argv[1]) if l.strip()]
for q in qs:
    key,term=q.split('|',1)
    r=get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=3&term="+urllib.parse.quote(term))
    ids=r['esearchresult']['idlist'] if r else []
    print('##',key)
    if ids:
        s=get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id="+",".join(ids))
        for i in ids:
            d=s['result'][i]
            doi=[a['value'] for a in d.get('articleids',[]) if a['idtype']=='doi']
            print(' ',i,d['pubdate'][:4],d['source'],'|',d['authors'][0]['name'] if d['authors'] else '','|',d['title'][:110],'|',doi[0] if doi else '')
    time.sleep(0.4)
