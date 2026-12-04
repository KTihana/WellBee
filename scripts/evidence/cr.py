import json,sys,urllib.request
for d in sys.argv[1:]:
    try:
        j=json.load(urllib.request.urlopen("https://api.crossref.org/works/"+d,timeout=30))['message']
        print(d,'|',j['title'][0][:110])
    except Exception as e: print(d,'ERR',e)
