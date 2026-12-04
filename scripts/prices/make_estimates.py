# Builds docs/inventory/price-estimates.json from the price-list sqlite (build_db.py) + spec files + manual fallbacks.
import sys, os, json, statistics, collections, datetime
base = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, base)
from parse_spec import parse_line
import engine
from manual import MANUAL
OUT = sys.argv[1] if len(sys.argv) > 1 else f"{base}/price-estimates.json"
DRY = "--dry" in sys.argv
CHAIN_LABEL = {"konzum":"Konzum","lidl":"Lidl","spar":"Spar","plodine":"Plodine","tommy":"Tommy","studenac":"Studenac","eurospin":"Eurospin","dm":"dm","kaufland":"Kaufland"}
CHAIN_DATE = {"konzum":"2026-11-08","lidl":"2026-11-08","spar":"2026-11-08","plodine":"2026-11-08","tommy":"2026-11-08","studenac":"2026-11-08","eurospin":"2026-11-08","dm":"2026-11-05","kaufland":"2026-11-05"}
def r05(x): return round(round(x / 0.05) * 0.05, 2)
items, rejected = [], []
for fn in ("spec.txt", "spec2.txt"):
    for ln in open(f"{base}/{fn}", encoding="utf-8"):
        if not ln.strip() or ln.startswith("#"): continue
        h, inc, exc = parse_line(ln + "\n"); sp = h + [inc, exc, ""]
        iid, en, hr, cat, pack, unit, mode = h[:7]
        per = engine.run(sp); st = engine.summarize(per, 1 if mode.endswith("1") else 2)
        # chain-level outlier trimming
        if len(st) >= 4:
            g = statistics.median(v[0] for v in st.values())
            st = {c: v for c, v in st.items() if 0.45 * g <= v[0] <= 2.2 * g}
        nprod = sum(v[1] for v in st.values())
        ok = nprod >= 4 and len(st) >= 1 and not (len(st) == 1 and nprod < 4)
        if cat in ("supplements",) and not (nprod >= 6 and len(st) >= 2): ok = False
        pk = float(pack)
        pkg = {"size": pk if pk != int(pk) else int(pk), "unit": unit, "label": (f"{int(pk)} {unit}" if unit not in ("pcs",) else f"{int(pk)} pc" + ("s" if pk > 1 else ""))}
        if unit == "g" and pk >= 1000 and pk % 1000 == 0: pkg["label"] = f"{int(pk/1000)} kg"
        if unit == "ml" and pk >= 1000 and pk % 1000 == 0: pkg["label"] = f"{int(pk/1000)} L"
        if unit == "caps": pkg["label"] = f"{int(pk)} capsules/tablets"
        if unit == "tabs": pkg["label"] = f"{int(pk)} tablets"
        base_item = {"id": iid, "name_en": en, "name_hr": hr, "category": cat, "package": pkg}
        if ok:
            meds = [v[0] for v in st.values()]
            med = statistics.median(meds); lo, hi = min(meds), max(meds)
            nch = len(st)
            if nch == 1: lo, hi = med * 0.75, med * 1.35
            elif nch == 2: lo, hi = min(lo, med * 0.85), max(hi, med * 1.15)
            conf = "medium" if nch >= 4 and nprod >= 20 and cat not in ("supplements",) else ("medium" if nch >= 4 and cat != "supplements" else "low")
            if nch >= 6 and nprod >= 30 and cat not in ("supplements", "skincare"): conf = "high"
            if cat in ("supplements", "skincare") and nch >= 4: conf = "medium"
            dates = sorted({CHAIN_DATE[c] for c in st})
            ucat = {"g": 1000, "ml": 1000}.get(unit)
            it = dict(base_item)
            it.update({
                "price_eur": {"estimate": r05(med), "low": r05(lo), "high": r05(hi)},
                "per_store_eur": {CHAIN_LABEL[c]: r05(v[0]) for c, v in sorted(st.items())},
                "per_kg_or_l_eur": (r05(med / pk * ucat) if ucat else None),
                "data_date": max(dates), "method": "price_list_median",
                "source": "Croatian retailer price lists (cijenici) via cijene.dev daily archive; median of per-chain median shelf prices, scaled to package size",
                "confidence": conf, "sample": {"chains": nch, "products": nprod},
                "note": "Estimate only; actual price varies by store, brand and promotions." + (" Range widened because only one chain matched." if nch == 1 else "")})
            if cat == "supplements": it["note"] += " Capsule/tablet strengths differ between products; compare per-dose before relying on this."
            items.append(it)
        elif iid in MANUAL:
            lo, med, hi, why, src = MANUAL[iid]
            it = dict(base_item); it.update({
                "price_eur": {"estimate": r05(med), "low": r05(lo), "high": r05(hi)},
                "per_store_eur": {}, "per_kg_or_l_eur": None,
                "data_date": "2026-11", "method": "manual_estimate", "source": src,
                "confidence": "low", "sample": {"chains": len(st), "products": nprod},
                "note": "Rough manual estimate, not computed from price lists. " + why})
            items.append(it)
        else:
            rejected.append((iid, nprod, len(st)))
print("items", len(items), "rejected(no manual)", rejected)
print(collections.Counter(i["method"] for i in items), collections.Counter(i["category"] for i in items))
if not DRY:
    meta = {
      "title": "WellBee Inventory price estimates (EUR, Croatia)",
      "currency": "EUR", "country": "HR",
      "data_date": "2026-11-08",
      "generated": "2026-11-08",
      "chain_data_dates": CHAIN_DATE,
      "disclaimer": "ALL PRICES ARE ESTIMATES, not exact or current shelf prices. They are typical values on the data date, rounded to EUR 0.05. The user can correct them in the app.",
      "methods": {
        "price_list_median": "Computed from the mandatory daily Croatian retailer price lists: per chain, the median of matching products (normalised to the package size), then the median across chains; low/high are the cheapest/most expensive chain medians (widened when only 1-2 chains matched).",
        "manual_estimate": "No usable price-list data (or too thin/ambiguous); rough estimate from the developer's general knowledge of Croatian retail/drugstore prices. Low confidence, wide range."},
      "confidence_levels": {"high": ">=6 chains, >=30 matching products", "medium": ">=4 chains (or skincare/supplements with >=4 chains)", "low": "few chains/products or manual estimate"},
      "source_note": "See docs/price-sources.md. Raw data: cijene.dev archives of the retailer price lists published under NN 75/2025."}
    json.dump({"meta": meta, "items": items}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote", OUT)
