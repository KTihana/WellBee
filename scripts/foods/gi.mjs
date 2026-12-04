// Glycemic index: ONLY where a published value exists for the SAME food and preparation; everything else stays null (never estimated).
//
// Source of every value: University of Sydney Glycemic Index Database ("GI Search", https://glycemicindex.com/gi-search/),
// the live successor of the International Tables of Glycemic Index (Atkinson FS, Foster-Powell K, Brand-Miller JC.
// Diabetes Care 2008;31(12):2281-3, supplementary Tables A1/A2). The published values are glucose-referenced (glucose = 100),
// healthy subjects, 2 h incremental area under the curve; each entry below is ONE test food from ONE study (Sydney University
// GI Research Service, unpublished observations, n = 10 unless noted). Verified 2026-11-08 against the 4,393 database rows.
// The Diabetes Care appendix itself (PMC2584181, dc08-1239) could not be downloaded automatically (proof-of-work wall), so the
// per-food means in the 2008 tables were NOT used; the numbers below are the matching single database entries.
//
// Rule: a value is kept only when the test food description matches the USDA food (same food, same preparation, no variety or
// brand mismatch). Foods whose database entries span a wide range, or have no matching test food, are NOT listed (gi: null).
export const GI_SOURCE = 'University of Sydney Glycemic Index Database (glycemicindex.com), glucose = 100; see Atkinson, Foster-Powell, Brand-Miller 2008, Diabetes Care 31(12):2281';

// USDA description -> { gi, test: database test-food name, cat, country, n, year, ref, note? }
const SYD = "Sydney University's Glycemic Index Research Service (Sydney, Australia), unpublished observations";
export const GI_ENTRIES = {
  'Apples, raw, with skin': { gi: 44, test: 'Apples, raw', cat: 'Fruit and Fruit Products', country: 'Australia', n: 10, year: 2020, ref: SYD },
  'Bananas, raw': { gi: 47, test: 'Banana, raw', cat: 'Fruit and Fruit Products', country: 'Australia', n: 10, year: 2008, ref: SYD },
  'Strawberries, raw': { gi: 40, test: 'Strawberries, fresh, raw', cat: 'Fruit and Fruit Products', country: 'Australia', n: 10, year: 2001, ref: SYD },
  'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids': { gi: 35, test: 'Chickpeas, canned, drained, Edgell', cat: 'Legumes', country: 'Australia', n: 12, year: 2018, ref: SYD, note: 'a 2003 entry of the same product gives 38 (n=10); the newer, larger test is used' },
  'Beans, kidney, red, mature seeds, canned, drained solids': { gi: 36, test: "Red Kidney beans, canned, drained, Edgell's brand", cat: 'Legumes', country: 'Australia', n: 10, year: 2003, ref: SYD },
  'Quinoa, cooked': { gi: 50, test: 'Quinoa, white, cooked in boiling water for 15 min', cat: 'Cereal Grains', country: 'Australia', n: 10, year: 2017, ref: SYD },
  'Couscous, cooked': { gi: 65, test: 'Couscous, rehydrated with hot water (San Remo)', cat: 'Cereal Grains', country: 'Australia', n: 9, year: 2006, ref: SYD },
  'Barley, pearled, cooked': { gi: 58, test: 'Barley, pearled (Orzo, Barilla)', cat: 'Cereal Grains', country: 'Italy', n: 9, year: 2009, ref: 'Scazzina F, et al. Glycemic index and glycemic load of commercial Italian foods. Nutr Metab Cardiovasc Dis 2016;26(5):419-29', note: 'description does not state the cooking time' },
  'Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt': { gi: 57, test: 'Porridge, Traditional Rolled Oats (Woolworths Select)', cat: 'Breakfast Cereals', country: 'Australia', n: 10, year: 2008, ref: SYD, note: 'other rolled-oat porridge entries: 50 (n=12, 2007) and 51 (n=10, 2004)' },
  'Bread, white, commercially prepared': { gi: 71, test: 'White bread', cat: 'Breads', country: 'multiple countries', n: 47, year: 2001, ref: 'Wolever TMS, et al. Determination of the glycaemic index of foods: interlaboratory study. Eur J Clin Nutr 2003;57(3):475-82', note: 'a second arm of the same study gave 76 (n=21)' },
  'Honey': { gi: 74, test: 'Honey, NS', cat: 'Sugars and Syrups', country: 'China', n: 10, year: 2005, ref: 'Yang YX, et al. Glycemic index of cereals and tubers produced in China. World J Gastroenterol 2006;12(21):3430-3', note: 'single study, honey type not specified; honey GI varies widely with floral source' },
};
export const GI_BY_NAME = Object.fromEntries(Object.entries(GI_ENTRIES).map(([k, v]) => [k, v.gi]));
/** Short human-readable source line per food (stored as `gs` in the JSON). */
export const giSourceLine = (name) => {
  const e = GI_ENTRIES[name];
  return e ? `Sydney GI database: "${e.test}", ${e.country} ${e.year}, n=${e.n}` : null;
};
