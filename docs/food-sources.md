# Food database: sources, licences, pipeline

Bundled offline in `src/data/foods/` (about 300 kB gzip in total). Rebuild with `npm run foods:build` (downloads into the gitignored `.cache/foods/` if missing; `npm run foods:download` to refresh). Raw dumps are never committed.

## Sources and licences
| Source | What we use | Licence | Required notice |
|---|---|---|---|
| **USDA FoodData Central** Foundation Foods (2025-12-18) and SR Legacy (2018-04) | whole foods, nutrients per 100 g, household portions | **Public domain (CC0 1.0)** | Citation requested, not required: "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, fdc.nal.usda.gov." |
| **Open Food Facts** (products with `en:croatia` in `countries_tags`) | barcode, product name (incl. `product_name_hr` where present), nutrition per 100 g, serving size | **Open Database Licence (ODbL 1.0)** for the database; individual contents under the Database Contents Licence (DbCL); product images (not used) are CC BY-SA | Attribution: "Contains information from Open Food Facts (openfoodfacts.org), made available under the Open Database License." Derived databases we publish must stay ODbL: `src/data/foods/off.json` is an ODbL derivative, keep it separate from other data (that is why it is its own chunk). Show the attribution in Settings > About when the Nutrition tab ships. |
| `price-foods.json`, `docs/inventory/price-estimates.json` | price estimate ids mapped to foods | own data (see `docs/price-sources.md`) | none |
| Glycemic index (11 foods) | `gi`, `glPer100g` | University of Sydney GI database (glycemicindex.com); tables: Atkinson FS, Foster-Powell K, Brand-Miller JC. *International tables of glycemic index and glycemic load values: 2008.* Diabetes Care 31(12):2281-3 | cite in "Why?" |

Open Food Facts data is user-contributed: treat it as unverified (name typos, wrong units). The build drops implausible rows (macros over 100 g, sugars above carbs, kcal far from the macro estimate, no barcode or name).

## Pipeline (`scripts/foods/`)
- `download.mjs`: USDA zips (unzipped with fflate, flat `.json` only) and OFF via `search.openfoodfacts.org` (the classic `/api/v2/search` 503s under load) into `.cache/foods/{usda-foundation,usda-sr,off}/`. All downloads are untrusted data: only ever `JSON.parse`d.
- `build.mjs` (+ `usda.mjs`, `off.mjs`, `classify.mjs`, `hr.mjs`, `gi.mjs`, `price-map.mjs`, `nutrients.mjs`): filters, maps, flags, writes compact JSON (`n` = nutrient array in `NUTRIENT_KEYS` order).
- **Vegetarian filter (lacto-ovo):** USDA: drop categories meat/poultry/pork/beef/lamb-game/fish/sausages/baby foods/fast food/restaurant/Native-American foods, any name matching meat/fish/gelatin/broth/rennet/carmine words or mixed meat dishes, and uppercase US brand items. OFF: requires `en:vegetarian`/`en:vegan`/`en:maybe-vegetarian` in `ingredients_analysis_tags` (maybe = `vegetarian: null`), rejects `en:non-vegetarian`, meat/fish categories, gelatin/carmine/rennet/animal-fat ingredients. Natural cheeses are tagged `rennet-unknown` (USDA does not say).
- **Croatian names (100% coverage):** every food has `hr` plus `nameHrSource`: `curated` (hand-written, price-foods.json, one-to-one only), `machine` (machine translation: `scripts/foods/hr-names.json`, keyed by food id, reviewed by spot-check of 50 random items and fixes; plus 458 USDA names assembled by the reviewed glossary rules in `hr.mjs`) or `off` (Open Food Facts `product_name_hr`, kept when no reviewed correction exists). `hr-names.json` covers all USDA foods without a curated/glossary name and all OFF products (OFF `product_name_hr` is user-contributed and often not Croatian, so a reviewed name wins). The build fails if any food has no Croatian name, so after a source refresh add the new ids to `hr-names.json`. Search matches both languages, diacritics-insensitive.
- **Price map:** `price-map.mjs` maps price-foods ids to exact USDA descriptions or to an OFF id (`off-<barcode>`); the build fails if one disappears. Supplements, skincare and foods without an honest match map to `null`. Loose matches are documented in the file header (herbal teas = USDA "tea, herb, brewed"; ground coffee = brewed coffee; soy yogurt = USDA "Tofu yogurt"; kefir and skyr = Croatian OFF products). Unmapped food items: quark, spelt bread, muesli (no added sugar), wholemeal couscous, vegetable stock, nutritional yeast, sparkling water, matcha, soy chunks, frozen mixed berries.
- **GI:** `gi.mjs` lists only foods with a verified value for the same food and preparation, each with source entry, test food, country, year and n (`gs` in the JSON, `giSource` in `Food`). Source: University of Sydney GI database (glycemicindex.com/gi-search, the live version of Atkinson 2008 tables A1/A2), glucose = 100. Everything without a matching test food or with a wide spread across entries (lentils 10-42, potatoes 38-82, white rice 45-116, ...) is `gi: null`. GL per 100 g = GI x (carbs - fibre) / 100. The Diabetes Care appendix download itself was blocked (proof-of-work wall), so the 2008 per-food means were not used.
- Plant species, Daily Dozen and absorption tags are rule-based (`classify.mjs`) and conservative: unclear stays `null`.

## GI verification (2026-11-08)
The 31 values first entered from memory were checked against the University of Sydney GI database (4,393 rows downloaded from glycemicindex.com/gi-search, glucose-referenced). Result: 11 foods now carry a verified entry (2 unchanged: strawberries, couscous; 9 corrected to the published value, 2 of them for the canned form instead of the boiled one), all other original foods are dropped (`gi: null`).

| Food (USDA) | Memory | Now | Database test food and reason |
|---|---|---|---|
| Apples (generic raw, with skin) | 36 (fuji) | 44 | "Apples, raw", Sydney 2020 n=10. The fuji-specific food was dropped, the generic apple matches. |
| Bananas, raw | 51 | 47 | "Banana, raw", Sydney 2008 n=10 |
| Strawberries, raw | 40 | 40 | "Strawberries, fresh, raw", Sydney 2001 n=10 (unchanged) |
| Chickpeas, canned, drained | 28 (boiled) | 35 | "Chickpeas, canned, drained, Edgell", Sydney 2018 n=12 (a 2003 entry of the same product says 38). The boiled-from-dry food has no matching entry. |
| Kidney beans, canned, drained | 24 (boiled) | 36 | "Red Kidney beans, canned, drained, Edgell's", Sydney 2003 n=10 |
| Quinoa, cooked | 53 | 50 | "Quinoa, white, cooked in boiling water for 15 min", Sydney 2017 n=10 |
| Couscous, cooked | 65 | 65 | "Couscous, rehydrated with hot water", Sydney 2006 n=9 (unchanged) |
| Barley, pearled, cooked | 28 | 58 | "Barley, pearled", Scazzina 2016, Italy, n=9 (28 would be pot barley, 25 in the database) |
| Oats, rolled, cooked with water | 55 | 57 | "Porridge, Traditional Rolled Oats", Sydney 2008 n=10 (other entries 50, 51) |
| White bread | 75 | 71 | "White bread", Wolever 2003 interlaboratory study, n=47 |
| Honey | 61 | 74 | "Honey, NS", Yang 2006, China, n=10; single study, honey type unspecified |
| Oranges, pears, grapes, watermelon, pineapple | 43, 38, 59, 76, 59 | null | only variety-specific entries (navel, Williams, table grape cultivars) or a wide spread (watermelon 47-80, pineapple 39-82) |
| Carrots, cooked | 39 | null | only "unpeeled, boiled" (32) |
| Lentils, black beans, peas | 32, 30, 48 | null | lentils 10-42 depending on cultivar; no black bean entry; peas only frozen/microwaved |
| Chickpeas / kidney beans (boiled from dry) | 28, 24 | null | only canned entries exist (see above) |
| White rice, brown rice | 73, 68 | null | entries span 45-116 (white) and 48-87 (brown) by variety and cooking |
| Potato (boiled), sweet potato | 78, 63 | null | potato 38-82, sweet potato 41-94 by cultivar and method |
| Whole milk | 39 | null | only reduced-fat (26) and semi-skimmed (34) entries |
| Bulgur, popcorn (air-popped), sweet corn | 48, 65, 52 | null | no bulgur entry; popcorn only microwave butter flavour; corn only microwaved |
| Whole-wheat pasta, whole-wheat bread | 48, 74 | null | entries span 35-73 and 38-85 by product |

## Eating-out estimate (Nutrition > Add food > Ate out)
Source for lunch and dinner: **Urban LE, Weber JL, Heyman MB, et al. "Energy contents of frequently ordered restaurant meals and comparison with human energy requirements and US Department of Agriculture database information: a multisite randomized study." J Acad Nutr Diet 2016;116(4)** (PubMed 26803805; online 20 Jan 2016). 364 non-chain restaurant meals from 123 restaurants in three US cities, energy by bomb calorimetry; mean 1,205 kcal per meal, SD 465 (verified from the abstract on Europe PMC, PMID 26803805, DOI 10.1016/j.jand.2015.11.009). The meal and restaurant counts (364 meals, 123 restaurants) come from the EurekAlert press release.
Derived sizes (kcal, rounded to 25): Small = mean-1SD to mean-0.5SD = 750-975; Medium = mean +- 0.5SD = 975-1450; Large = mean+0.5SD to mean+1SD = 1450-1675. Caveat shown in the "Why?": US restaurants, Croatian plates are often lighter, so she can pick a smaller size.
**Not source-backed (WellBee rules of thumb, stated as such in the "Why?"):** breakfast and snack ranges (250-850 and 100-550 kcal), and the macro split of every estimate (protein 12-20 %, carbs 40-55 %, fat 25-40 % of energy, Atwater 4/4/9). No study found for restaurant breakfasts or snacks. Estimates only fill energy and macros; micronutrients stay unknown.

## Piece weights (log by pieces, 2026-11-09)
Entries are always stored in grams; "pieces" is only an input and display mode (`src/features/nutrition/pieces.ts`). A food gets a g | pieces toggle only when a real piece weight exists; otherwise grams only. Weights are never invented. Order of sources:
1. **USDA FoodData Central household portions** already in the food DB (`foodPortions`: unit piece or slice, label without "serving/NLEA/package/oz/loaf/crust"; "medium" or "regular" preferred, else the first single item; per-piece grams = grams / qty; ignored above 250 g). Examples: Egg, whole, raw, fresh "1 large" 50 g; Bread, whole-wheat "1 slice" 32.1 g; Bananas "1 Banana Peeled" 115 g.
2. **Open Food Facts serving size** of branded items when the label names pieces ("5 pieces (33 g)" = 6.6 g, "1 cookie (10 g)", "12.2 g (1 biscuit)"): 11 products today.
3. **Curated list** (`CURATED_PIECES`), only where the DB lacks or garbles the weight:
   - Ferrero Rocher (`off-8000500032237`): 12.5 g per piece. Ferrero label "Typical values per piece (12.5 g)" on the 16-piece / 200 g box (ferrerofoodservice.com Ferrero Rocher 16 pack; Open Food Facts product 8000500003787 "Ferrero Rocher T16 200 g"). The Open Food Facts record of the product in the DB (8000500032237) only has a bogus serving "1 pieces (100 g)", which is ignored.
   - Bananas, raw (`u-173944`): 118 g for 1 medium (7" to 7-7/8" long), USDA SR Legacy 173944. The DB build keeps only the first 4 portions and dropped it.
"Counted" foods open in pieces mode with 1 piece: curated entries, eggs, fruit, bread/cake slices, small sweets/snacks/baked items (at most 100 g per piece) and branded items with a label piece weight. Her last choice per food (from her recent entries) overrides this. Today: 603 of 4,661 foods have a piece weight (435 counted).

### Piece weights added 2026-11-12 (voice logging: "two eggs", "an apple")
Foods the USDA Foundation Foods import left without household portions got the weight USDA publishes for the same food in SR Legacy (the sibling record's "1 medium" / "1 fruit" portion, which is in this DB). Source for all: USDA FoodData Central, SR Legacy foodPortions (fdc.nal.usda.gov). In `CURATED_PIECES` (`src/features/nutrition/pieces.ts`), one comment per group names the sibling id: apples with skin (medium 182 g; gala 172, fuji 192), tomato red ripe 123 g, kiwifruit 69 g, carrot 72 g, onions 143/150/197 g, sweet peppers 164 g, strawberries 12 g, sweet cherries 8 g, zucchini 196 g, garlic clove 3 g, white mushroom 18 g, pear 178 g, plum 66 g, apricot 35 g, avocado 136 g, dates 24 g / 7 g, olives 3 g, brown-rice cakes 9 g, wheat bagel 98 g, French roll 38 g, egg dinner roll 35 g. Eggs already had it (whole raw large 50 g, scrambled 61 g, fried 46 g, hard-boiled 50 g; the voice search now prefers the egg record that has a piece weight).
