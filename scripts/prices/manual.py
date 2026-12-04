# Manual fallback estimates (low, median, high, reason, source) for items with no/too thin price-list data.
# These are rough, rounded values from general knowledge of Croatian retail/drugstore prices -- NOT measured.
KN = "Manual estimate, Nov 2026 (developer's general knowledge of Croatian supermarket/drugstore prices; price lists had no or too few matches)"
KS = "Manual estimate, Nov 2026 (typical dm / Muller / pharmacy range for the product class; not verified against a price list)"
def m(lo, med, hi, why, src=KN): return (lo, med, hi, why, src)
MANUAL = {
 "red_cabbage": m(1.2, 1.7, 2.5, "Seasonal; price per kg."),
 "arugula": m(1.0, 1.4, 2.0, "Only 1 chain with a few matches (about EUR 1.3 per 100 g)."),
 "eggplant": m(2.5, 3.8, 5.0, "Seasonal; price per kg."),
 "leek": m(1.2, 1.7, 2.4, "Per 500 g; seasonal."),
 "dried_apricots": m(2.5, 3.6, 4.5, "Only 1 chain with few matches."),
 "frozen_edamame": m(1.8, 2.3, 3.2, "Only 1 chain with few matches."),
 "chickpeas_canned": m(0.9, 1.2, 1.7, "Only 1 chain with few matches."),
 "black_beans": m(1.0, 1.5, 2.2, "Few matches, mixed pack sizes (can vs. pouch)."),
 "dry_peas": m(1.0, 1.5, 2.0, "Few matches."),
 "tempeh": m(3.3, 3.8, 4.5, "Sold in only 3 chains (Konzum, Lidl, Spar) in the price lists; about EUR 3.3-3.8 per 200 g there."),
 "soy_chunks": m(2.0, 3.0, 3.8, "Few matches."),
 "oat_bran": m(1.2, 1.8, 2.5, "Few matches."),
 "popcorn_kernels": m(1.5, 2.1, 3.0, "Few matches."),
 "pumpkin_seeds": m(2.5, 3.5, 5.0, "Few matches; sold per 250 g."),
 "hemp_seeds": m(4.0, 5.5, 8.0, "Few matches."),
 "almond_butter": m(3.5, 4.5, 6.0, "Few matches."),
 "eggs_organic": m(3.8, 4.5, 5.5, "Organic eggs are often sold in packs of 6; price scaled to 10."),
 "ginger_ground": m(1.8, 2.6, 3.5, "Few matches."),
 "nutritional_yeast": m(3.5, 4.5, 6.5, "Mostly sold in dm and health-food shops; not found in the price lists."),
 "rapeseed_oil": m(2.0, 3.0, 4.5, "Few matches; cold-pressed oils cost more."),
 "miso": m(4.0, 5.5, 7.5, "Few matches."),
 "soy_yogurt": m(1.8, 2.5, 3.2, "No matches under the names searched."),
 "b12": m(5.0, 8.0, 13.0, "Per 60 tablets/capsules; strengths differ.", KS),
 "vit_d3_k2": m(7.5, 11.0, 15.0, "Per 30 capsules; strengths differ.", KS),
 "algae_omega3": m(18.0, 28.0, 40.0, "Per 60 softgels; algae oil is pricier than fish oil.", KS),
 "iron": m(6.0, 8.5, 12.0, "Per 30 capsules/tablets; strengths differ.", KS),
 "magnesium_effervescent": m(2.2, 4.8, 8.0, "Per 20 effervescent tablets.", KS),
 "folic_acid": m(4.0, 7.0, 12.0, "Per 100 tablets (400 mcg).", KS),
 "probiotic": m(8.0, 12.0, 20.0, "Per 30 capsules.", KS),
 "iodine": m(3.0, 5.5, 9.0, "Per 60 tablets (typically pharmacy/dm).", KS),
 "retinol_cream": m(5.0, 8.0, 15.0, "Few matches (3 products); retinol creams vary widely.", KS),
 "aha_bha_exfoliant": m(4.0, 7.0, 15.0, "Few matches.", KS),
}
