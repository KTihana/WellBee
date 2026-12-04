# Price sources for the Inventory tab (estimates)

Every price in `docs/inventory/price-estimates.json` is an **estimate**, dated, rounded to EUR 0.05, and meant to be corrected by the user. The app never calls any source below; the file ships bundled and is refreshed by the developer.

## Data date
- Price lists of 2026-11-08 (Konzum, Lidl, Spar, Plodine, Tommy, Studenac, Eurospin) and 2026-11-05 (dm, Kaufland; absent from the 8 Nov archive).
- 203 items: 171 computed from price lists (`price_list_median`), 32 manual estimates (`manual_estimate`, confidence "low", labelled in each item's `source`/`note`).

## Sources
1. **Retailer price lists (cjenici)**. Legal basis: *Odluka o objavi cjenika i isticanju dodatne cijene...* NN 75/2025 (in force 15 May 2025), based on the Zakon o iznimnim mjerama kontrole cijena (NN 40/25). Supermarkets, hypermarkets, discounters and cash&carry must publish a per-store price list daily as machine-readable files. Example, Konzum (https://www.konzum.hr/cjenici): one CSV per store (`/cjenici/download?title=...CSV`), published by 08:00, kept 30 days; Lidl, Spar, Plodine, Tommy, Kaufland, Studenac, Eurospin, dm and others have their own pages (formats differ: CSV, some XML/ZIP, column names and decimal separators vary). Licence: public legal-obligation data; no explicit open licence, treat as "public, use at own risk". Caveat: search results indicate NN 101/2026 (11 Sep 2026) replaces the publication part of NN 75/2025, with application moved to 17 Nov 2026 by NN 110/2026. Not verified in detail; check before relying on the per-chain pages after that date.
2. **cijene.dev (Cijene API, DobarKod)** - the aggregator actually used. Public daily ZIP archives of normalised CSVs for ~29 chains, no login: list at `https://api.cijene.dev/v0/list`, files `https://api.cijene.dev/v0/archive/YYYY-MM-DD.zip` (about 130 MB each, history from 2025-05-15). Per chain: `stores.csv`, `products.csv`, `prices.csv` (price, unit_price, best_price_30, anchor_price, special_price). Terms (https://cijene.dev/uvjeti-koristenja, 1 May 2025): data from public sources, free to use in own applications without accuracy guarantee, no attribution required, no redistribution clause; the REST API is free up to 1,000 requests/day (commercial plan on request). The crawler source (github.com/senko/cijene-api) is AGPL-3.0; its enriched `enrichment/products.csv` is CC BY-NC-SA. We use only the raw daily archives, not the enriched file. Other open crawler: github.com/IamMusavaRibica/cijene.org (AGPL). If WellBee is ever distributed commercially, re-read the terms or contact info@dobarkod.hr.
3. **Government price comparison**: not located/verified; nothing used.
4. **dm**: its price list is in the archive (used for supplements and skincare). **Mueller** and **pharmacies (ljekarne)**: no public price lists found, not in the data; any Mueller/pharmacy-class values are manual estimates only (pharmacies are typically pricier than dm, unverified).

## How to refresh (developer, on this Mac)
Scripts live in the session scratchpad `/private/tmp/claude-501/-Volumes-KINGSTON-Projects-Tihana-WellBee/5a95f8f0-5bd2-408a-8bd7-22b6c9b236df/scratchpad/prices/` (copy them somewhere permanent, e.g. `scripts/prices/`, before the scratchpad is cleaned):
1. Download the newest archive(s) from `api.cijene.dev/v0/list` and unzip each into its own empty directory (`d/` for the latest; `d5/` holds dm+kaufland from an older day when missing). Treat as untrusted data; run Python with `-I`.
2. `python3 -I build_db.py` - loads each chain's CSVs into `prices.sqlite` (one row per chain+product: median shelf price and unit price across stores; unavailable rows dropped).
3. `python3 -I make_estimates.py <out.json>` - reads `spec.txt` / `spec2.txt` (per item: regex include/exclude on the diacritic-stripped product name, package size, `near`/`wide` size matching) and `manual.py` (fallbacks), and writes the JSON.
Method per item: normalise each matching product's price to the item's package size (parsed from name/quantity), drop product outliers (outside 0.4x-2.5x pooled median), take each chain's median (needs >=2 products), drop chain outliers, then estimate = median of chain medians, low/high = cheapest/dearest chain (widened when only 1-2 chains matched), `per_store_eur` = chain medians. Items with too little data (<4 products; supplements <6 products and <2 chains) fall back to `manual.py`.

## Caveats
- Shelf prices include promotions; medians dampen but do not remove this. Prices vary by store/region.
- Name matching is regex-based and approximate (brands, organic lines, mixed pack sizes). Linear scaling to package size is crude for supplements and skincare (strength/size dependent), so those carry low/medium confidence and a note.
- Per-piece produce (lettuce, cucumber, avocado) uses typical piece prices. Cheese: some varieties use animal rennet; check labels for lacto-ovo vegetarian suitability (not assessed here).
- Manual estimates are rough, from general knowledge, not measured.
