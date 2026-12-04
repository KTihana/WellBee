import { normName } from './knowledge.ts';
import type { Bilingual } from './types.ts';

/**
 * "Helper" ingredients: the formula's workhorses (solvent, preservative, thickener...). They are not health claims, only the usual cosmetic role of the
 * ingredient. The roles are NOT verified against EU CosIng (its open data could not be fetched), so the UI shows them without a source.
 * Actives with sourced studies live in data/products/ingredients.json and win over these.
 * Names are matched whole-word like the actives; a few families (PEG-xx, polyquaterniums, colours, plant oils) match by pattern.
 */
export type FnId = 'solvent' | 'humectant' | 'preservative' | 'emollient' | 'thickener' | 'emulsifier' | 'surfactant' | 'chelating' | 'ph' | 'antioxidant' | 'conditioning' | 'colorant' | 'absorbent' | 'film' | 'plant' | 'protectant';

export const FUNCTIONS: Record<FnId, { label: Bilingual; line: Bilingual }> = {
  solvent: { label: { en: 'Solvent', hr: 'Otapalo' }, line: { en: 'The liquid the other ingredients are dissolved in.', hr: 'Tekućina u kojoj su otopljeni ostali sastojci.' } },
  humectant: { label: { en: 'Humectant', hr: 'Humektant' }, line: { en: 'Draws water into the skin.', hr: 'Privlači vodu u kožu.' } },
  preservative: { label: { en: 'Preservative', hr: 'Konzervans' }, line: { en: 'Keeps the product free of germs.', hr: 'Čuva proizvod bez klica.' } },
  emollient: { label: { en: 'Emollient', hr: 'Emolijens' }, line: { en: 'Softens and smooths the skin.', hr: 'Omekšava i zaglađuje kožu.' } },
  thickener: { label: { en: 'Thickener', hr: 'Zgušnjivač' }, line: { en: 'Gives the product its texture.', hr: 'Daje proizvodu teksturu.' } },
  emulsifier: { label: { en: 'Emulsifier', hr: 'Emulgator' }, line: { en: 'Keeps oil and water mixed.', hr: 'Drži ulje i vodu pomiješanima.' } },
  surfactant: { label: { en: 'Cleansing agent', hr: 'Sredstvo za čišćenje' }, line: { en: 'Lifts away dirt and oil, and makes foam.', hr: 'Skida prljavštinu i ulje i stvara pjenu.' } },
  chelating: { label: { en: 'Stabiliser', hr: 'Stabilizator' }, line: { en: 'Binds metal traces so the formula stays stable.', hr: 'Veže tragove metala da formula ostane stabilna.' } },
  ph: { label: { en: 'pH adjuster', hr: 'Regulator pH' }, line: { en: 'Sets the acidity of the product.', hr: 'Namješta kiselost proizvoda.' } },
  antioxidant: { label: { en: 'Antioxidant', hr: 'Antioksidans' }, line: { en: 'Protects the formula from going off.', hr: 'Štiti formulu od kvarenja.' } },
  conditioning: { label: { en: 'Conditioning agent', hr: 'Sastojak za njegu' }, line: { en: 'Leaves skin or hair feeling softer.', hr: 'Ostavlja kožu ili kosu mekšom.' } },
  colorant: { label: { en: 'Colour', hr: 'Boja' }, line: { en: 'Gives the product its colour.', hr: 'Daje proizvodu boju.' } },
  absorbent: { label: { en: 'Absorbent', hr: 'Upijač' }, line: { en: 'Soaks up oil and moisture.', hr: 'Upija ulje i vlagu.' } },
  film: { label: { en: 'Film former', hr: 'Tvori film' }, line: { en: 'Leaves a thin film on skin or hair.', hr: 'Ostavlja tanki film na koži ili kosi.' } },
  plant: { label: { en: 'Plant ingredient', hr: 'Biljni sastojak' }, line: { en: 'A plant-derived ingredient.', hr: 'Sastojak biljnog podrijetla.' } },
  protectant: { label: { en: 'Skin protectant', hr: 'Zaštita kože' }, line: { en: 'Forms a layer on the skin that holds moisture in.', hr: 'Stvara sloj na koži koji zadržava vlagu.' } },
};

const list = (fn: FnId, names: string[]): [string, FnId][] => names.map((n) => [normName(n), fn]);
const EXACT = new Map<string, FnId>([
  ...list('solvent', ['aqua', 'water', 'eau', 'agua', 'água', 'butylene glycol', 'propylene glycol', 'propanediol', 'pentylene glycol', 'hexylene glycol', '1,2-hexanediol', 'dipropylene glycol', 'triethylene glycol', 'ethoxydiglycol', 'dimethyl isosorbide', 'isopropyl alcohol', 'alcohol', 'alcohol denat.', 'alcohol denat', 'methylpropanediol', 'diethylhexyl carbonate', 'hydroxyethylpiperazine ethane sulfonic acid']),
  ...list('humectant', ['glycerin', 'glicerina', 'glycerol', 'sorbitol', 'sodium pca', 'pca', 'trehalose', 'xylitol', 'anhydroxylitol', 'xylitylglucoside', 'glyceryl glucoside', 'mannitol', 'betaine', 'sucrose', 'fructose', 'glucose', 'maltose', 'mannose', 'rhamnose', 'hydrogenated starch hydrolysate', 'sodium lactate', 'saccharide isomerate', 'polyglycerin-3', 'hydroxyethyl urea', 'fructooligosaccharides', 'ectoin', 'sodium polyaspartate']),
  ...list('preservative', ['phenoxyethanol', 'chlorphenesin', 'sodium benzoate', 'benzoic acid', 'potassium sorbate', 'sorbic acid', 'dehydroacetic acid', 'benzyl alcohol', 'methylparaben', 'propylparaben', 'ethylparaben', 'butylparaben', 'methylisothiazolinone', 'methylchloroisothiazolinone', 'caprylyl glycol', 'ethylhexylglycerin', 'hydroxyacetophenone', 'p-anisic acid', 'sodium salicylate', 'chlorhexidine digluconate', 'hydroxymethoxyphenyl decanone', 'phenylpropanol']),
  ...list('emollient', ['caprylic/capric triglyceride', 'isopropyl myristate', 'isopropyl palmitate', 'dicaprylyl carbonate', 'dicaprylyl ether', 'c12-15 alkyl benzoate', 'octyldodecanol', 'isohexadecane', 'ethylhexyl palmitate', 'diisopropyl adipate', 'dibutyl adipate', 'cetyl esters', 'jojoba esters', 'hydrogenated polyisobutene', 'isodecyl neopentanoate', 'cetearyl isononanoate', 'cetearyl ethylhexanoate', 'myristyl myristate', 'pentaerythrityl tetraethylhexanoate', 'coco-caprylate/caprate', 'c15-19 alkane', 'c13-14 isoparaffin', 'ethylhexyl olivate', 'ethyl linoleate', 'triethyl citrate', 'glyceryl oleate', 'hydrogenated palm glycerides', 'hydrogenated coco-glycerides', 'cholesterol', 'squalane', 'dimethicone', 'cetyl alcohol', 'stearyl alcohol', 'cetearyl alcohol', 'behenyl alcohol', 'myristyl alcohol', 'c20-22 alcohols', 'stearic acid', 'palmitic acid', 'myristic acid', 'lauric acid', 'oleic acid', 'coconut acid', 'lecithin', 'hydrogenated lecithin', 'phospholipids', 'sphingolipids', 'glycolipids']),
  ...list('protectant', ['petrolatum', 'paraffinum liquidum', 'mineral oil', 'paraffin', 'microcrystalline wax', 'beeswax', 'cera alba']),
  ...list('thickener', ['xanthan gum', 'carbomer', 'sodium chloride', 'hydroxyethylcellulose', 'cellulose gum', 'gellan gum', 'sclerotium gum', 'acacia senegal gum', 'chondrus crispus', 'carrageenan', 'hydroxypropyl guar', 'sodium polyacrylate', 'polyacrylamide', 'trihydroxystearin', 'hydroxypropyl cyclodextrin', 'ammonium polyacryloyldimethyl taurate', 'ammonium polyacryldimethyltauramide', 'maltodextrin', 'magnesium sulfate', 'sodium sulfate', 'magnesium chloride', 'glycol distearate', 'peg-150 pentaerythrityl tetrastearate', 'peg-120 methyl glucose dioleate', 'biosaccharide gum-1', 'polyacrylate crosspolymer-6', 'acrylates copolymer', 'sodium acrylates copolymer', 'glyceryl acrylate/acrylic acid copolymer', 'hydroxyethyl acrylate/sodium acryloyldimethyl taurate copolymer', 'acrylates/c10-30 alkyl acrylate crosspolymer']),
  ...list('emulsifier', ['glyceryl stearate', 'glyceryl stearate se', 'potassium cetyl phosphate', 'sorbitan isostearate', 'sorbitan olivate', 'sorbitan tristearate', 'sucrose stearate', 'sucrose laurate', 'cetearyl olivate', 'cetearyl glucoside', 'c20-22 alkyl phosphate', 'sodium stearoyl glutamate', 'polyglyceryl-3 diisostearate', 'peg-30 dipolyhydroxystearate', 'peg-90 glyceryl isostearate', 'peg-20 methyl glucose sesquistearate', 'peg-55 propylene glycol oleate', 'peg-7 glyceryl cocoate', 'ppg-5-ceteth-20', 'poloxamer 184', 'poloxamer 338', 'hydrogenated castor oil']),
  ...list('surfactant', ['cocamidopropyl betaine', 'coco-betaine', 'cocamidopropyl hydroxysultaine', 'sodium lauroyl lactylate', 'sodium methyl cocoyl taurate', 'sodium lauroyl sarcosinate', 'sodium cocoyl isethionate', 'sodium isethionate', 'decyl glucoside', 'coco-glucoside', 'lauryl glucoside', 'disodium cocoamphodiacetate', 'sodium cocoamphoacetate', 'disodium cocoyl glutamate', 'sodium cocoyl glutamate', 'cocamide mea', 'cocamide mipa', 'sodium c14-16 olefin sulfonate', 'tea-dodecylbenzenesulfonate', 'sodium xylenesulfonate', 'tetrasodium glutamate diacetate', 'capryloyl glycine', 'sodium lauryl sulfate', 'sodium laureth sulfate', 'disodium laureth sulfosuccinate', 'trideceth-10', 'trideceth-6', 'trideceth-3', 'isoceteth-20', 'ceteareth-20', 'laureth-2', 'laureth-4', 'laureth-7', 'laureth-9', 'laureth-23', 'steareth-6', 'polysorbate 20', 'polysorbate 60', 'polysorbate 80']),
  ...list('chelating', ['disodium edta', 'tetrasodium edta', 'trisodium edta', 'edta', 'trisodium ethylenediamine disuccinate', 'sodium phytate', 'phytic acid', 'sodium gluconate', 'tetrasodium glutamate diacetate', 'gluconolactone', 'etidronic acid']),
  ...list('ph', ['sodium hydroxide', 'potassium hydroxide', 'triethanolamine', 'aminomethyl propanol', 'citric acid', 'sodium citrate', 'lactic acid', 'sodium lactate', 'tartaric acid', 'malic acid', 'acetic acid', 'fumaric acid', 'potassium phosphate', 'dipotassium phosphate', 'sodium phosphate', 'disodium phosphate', 'calcium gluconate', 'sodium acetate']),
  ...list('antioxidant', ['tocopherol', 'tocopheryl acetate', 'bht', 'propyl gallate', 'ascorbyl palmitate', 'pentaerythrityl tetra-di-t-butyl hydroxyhydrocinnamate', 'ergothioneine', 'epigallocatechin gallatyl glucoside', 'gallyl glucoside', 'dipotassium glycyrrhizate']),
  ...list('conditioning', ['behentrimonium methosulfate', 'behentrimonium chloride', 'cetrimonium chloride', 'cetrimonium bromide', 'myrtrimonium bromide', 'stearamidopropyl dimethylamine', 'guar hydroxypropyltrimonium chloride', 'hydroxypropyl guar hydroxypropyltrimonium chloride', 'allantoin', 'panthenyl ethyl ether', 'bisabolol', 'adenosine', 'cholecalciferol', 'arginine', 'lysine hcl', 'glycine', 'serine', 'histidine', 'alanine', 'proline', 'threonine', 'valine', 'isoleucine', 'leucine', 'phenylalanine', 'tyrosine', 'glutamic acid', 'aspartic acid', 'lysine', 'betaine', 'polysilicone-11', 'amodimethicone', 'dimethiconol']),
  ...list('absorbent', ['silica', 'kaolin', 'mica', 'talc', 'polymethylsilsesquioxane', 'nylon-12', 'boron nitride']),
  ...list('film', ['styrene/acrylates copolymer', 'acrylates/ammonium methacrylate copolymer', 'hydrolyzed wheat starch', 'polyquaternium-10', 'polyquaternium-6', 'polyquaternium-7', 'polyquaternium-37', 'polyquaternium-53', 'polyquaternium-67']),
  ...list('colorant', ['caramel', 'titanium dioxide']),
]);
// a handful appear in two lists above (betaine, gluconolactone...): the first listing is kept, which is the more common role

const RULES: [RegExp, FnId][] = [
  [/^ci \d{5}$/, 'colorant'],
  [/^(peg|ppg)[- ]\d+[a-z]?( |$)/, 'emulsifier'],
  [/^polyquaternium /, 'film'],
  [/(paraben|isothiazolinone)$/, 'preservative'],
  [/ (extract|leaf extract|root extract|fruit extract|flower extract|seed extract|water|leaf water|ferment extract)$/, 'plant'],
  [/ (seed oil|kernel oil|fruit oil|nut oil|butter|oil)$/, 'plant'],
  [/(glucoside)$/, 'surfactant'],
  [/(gum|cellulose|crosspolymer|copolymer)$/, 'thickener'],
  [/^(cetyl|stearyl|cetearyl|behenyl|myristyl|lauryl|oleyl) /, 'emollient'],
  [/ (benzoate|palmitate|myristate|stearate|adipate|carbonate|triglyceride|ester|esters)$/, 'emollient'],
  [/ (trimonium chloride|trimonium bromide|trimonium methosulfate)$/, 'conditioning'],
];

/** The usual cosmetic role of a helper ingredient, or null when we are not sure. Whole name, then the name without or inside brackets. */
export function helperFunction(name: string): FnId | null {
  const cands = new Set<string>([normName(name), normName(name.replace(/\([^)]*\)/g, ' '))]);
  for (const m of name.matchAll(/\(([^)]*)\)/g)) cands.add(normName(m[1]));
  for (const c of cands) if (c && EXACT.has(c)) return EXACT.get(c)!;
  for (const c of cands) for (const [re, fn] of RULES) if (c && re.test(c)) return fn;
  return null;
}
