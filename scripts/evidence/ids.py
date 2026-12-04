import json,sys,urllib.request
ids=sys.argv[1]
s=json.load(urllib.request.urlopen("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id="+ids))
for i in s['result']['uids']:
    d=s['result'][i];doi=[a['value'] for a in d.get('articleids',[]) if a['idtype']=='doi']
    print(i,d['pubdate'][:4],d['source'],'|',d['authors'][0]['name'],'|',d['title'][:100],'|',doi[0] if doi else '')
