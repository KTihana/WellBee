def split_top(s):
    segs=[];cur="";d=0
    for ch in s+"|":
        if ch=="(": d+=1
        if ch==")": d-=1
        if ch=="|" and d==0: segs.append(cur);cur=""
        else: cur+=ch
    return segs
def parse_line(ln):
    p=ln.rstrip("\n").split("|"); head=p[:7]; segs=split_top("|".join(p[7:]))
    inc=[segs[0]]; exc=[]
    for s in segs[1:]:
        if not s: continue
        if s.startswith("+"): inc.append(s[1:])
        elif ".*" in s and not s.startswith("-") or s.startswith("^") or "\\b" in s: inc.append(s)
        else: exc.append(s.lstrip("-"))
    return head, "|".join(f"(?:{x})" for x in inc), "|".join(exc)
