// Vegetarian filter, category, Daily Dozen, plant species, absorption hints. Rule-based, conservative: unknown -> null.

export const MEAT_RE = new RegExp(
  '\\b(' + [
    'beef', 'veal', 'pork', 'bacon', 'ham', 'chicken', 'turkey', 'duck', 'goose', 'lamb', 'mutton', 'goat', 'game', 'venison', 'bison', 'buffalo',
    'rabbit', 'frankfurter', 'hot dogs?', 'sausages?', 'salami', 'bologna', 'pepperoni', 'liver', 'tongue', 'tripe', 'gizzards?', 'broth', 'bouillon',
    'consomme', 'lard', 'tallow', 'suet', 'gelatin', 'gelatine', 'jell-?o', 'fish', 'salmon', 'tuna', 'cod', 'haddock', 'pollock', 'tilapia', 'trout',
    'catfish', 'herring', 'sardines?', 'anchov(y|ies)', 'mackerel', 'bass', 'perch', 'halibut', 'flounder', 'sole', 'swordfish', 'shark', 'eel',
    'carp', 'shrimps?', 'crabs?', 'lobster', 'crayfish', 'clams?', 'oysters?', 'mussels?', 'scallops?', 'squid', 'octopus', 'caviar', 'roe',
    'seal', 'whale', 'squirrel', 'moose', 'elk', 'caribou', 'opossum', 'raccoon', 'beaver', 'ostrich', 'emu', 'pheasant', 'quail', 'pigeon',
    'squab', 'turtle', 'frog', 'snail', 'bone', 'marrow', 'animal', 'chitterlings', 'pate', 'spam', 'steak', 'ribs?', 'jerky', 'meat(s|balls?|loaf)?',
    'shellfish', 'mollusks?', 'crustaceans?', 'abalone', 'cuttlefish', 'pike', 'smelt', 'pastrami', 'brisket', 'corned', 'scrapple', 'headcheese',
    'bratwurst', 'knockwurst', 'chorizo', 'kielbasa', 'mortadella', 'prosciutto', 'capicola', 'cutlet', 'drippings', 'giblets?', 'oxtail', 'cracklings?',
    'pollock', 'whitefish', 'pompano', 'mahi', 'turbot', 'sturgeon', 'tilefish', 'wahoo', 'rockfish', 'sablefish', 'snapper', 'grouper', 'cusk', 'burbot', 'bluefish',
    'butterfish', 'dolphinfish', 'croaker', 'hake', 'orange roughy', 'lingcod', 'ling', 'weakfish', 'surimi', 'fish\\w*', 'cracklin\\w*', 'rennet', 'carmine', 'cochineal',
  ].join('|') + ')\\b', 'i');
// Extra USDA-only exclusions: mixed dishes whose meat content is not visible in the name.
export const USDA_DISH_RE = /\b(tamales?|gyro|pot pie|lasagna|pizza|burritos?|tacos?|nachos|enchiladas?|chili con carne|stew|spaghetti with|macaroni and cheese dinner|hamburger|cheeseburger|sandwich|submarine|hash)\b/i;

const CAT_MAP = {
  'Vegetables and Vegetable Products': 'vegetable', 'Fruits and Fruit Juices': 'fruit', 'Legumes and Legume Products': 'legume',
  'Nut and Seed Products': 'nuts_seeds', 'Cereal Grains and Pasta': 'grain', 'Breakfast Cereals': 'cereal', 'Baked Products': 'baked',
  'Dairy and Egg Products': 'dairy', 'Fats and Oils': 'fat_oil', 'Sweets': 'sweets', 'Snacks': 'snacks', 'Beverages': 'beverage',
  'Spices and Herbs': 'spice', 'Soups, Sauces, and Gravies': 'sauce_soup', 'Meals, Entrees, and Side Dishes': 'meal',
};
export const DROP_USDA_CATS = new Set([
  'Sausages and Luncheon Meats', 'Poultry Products', 'Pork Products', 'Beef Products', 'Lamb, Veal, and Game Products', 'Finfish and Shellfish Products',
  'Baby Foods', 'Fast Foods', 'Restaurant Foods', 'American Indian/Alaska Native Foods',
]);

// Curated vegetarian USDA SR Legacy comfort foods inside Restaurant Foods / Fast Foods / mixed-dish categories.
export const VEG_COMFORT_FDC_IDS = new Map([
  [169015, 'dairy'],      // Restaurant, family style, fried mozzarella sticks
  [169836, 'vegetable'],  // Restaurant, family style, french fries
  [170698, 'vegetable'],  // Fast foods, potato, french fried in vegetable oil
  [167605, 'vegetable'],  // Potatoes, hash brown, refrigerated, prepared, pan-fried in canola oil
  [170036, 'vegetable'],  // Potatoes, hash brown, home-prepared
  [170044, 'vegetable'],  // Potatoes, hash brown, frozen, plain, prepared, pan fried in canola oil
  [173273, 'vegetable'],  // Fast foods, potatoes, hash browns, round pieces or patty
  [169026, 'vegetable'],  // Restaurant, family style, coleslaw
  [169027, 'vegetable'],  // Restaurant, family style, onion rings
  [170697, 'vegetable'],  // Fast foods, onion rings, breaded and fried
  [169035, 'meal'],       // Restaurant, Mexican, cheese quesadilla
  [170291, 'snacks'],     // Fast foods, nachos, with cheese
  [170317, 'meal'],       // Pizza, cheese topping, regular crust, frozen, cooked
  [170373, 'meal'],       // Pizza, cheese topping, thin crust, frozen, cooked
  [170714, 'meal'],       // Pizza, cheese topping, rising crust, frozen, cooked
  [172035, 'baked'],      // Fast foods, french toast sticks
  [172038, 'meal'],       // Fast foods, burrito, with beans
  [172039, 'meal'],       // Fast foods, burrito, with beans and cheese
  [173336, 'meal'],       // Burrito, bean and cheese, frozen
  [172106, 'meal'],       // Lasagna, Vegetable, frozen, baked
  [173333, 'meal'],       // Lasagna, cheese, frozen, prepared
  [172226, 'sweets'],     // Ice cream sandwich
  [172800, 'baked'],      // Taco shells, baked
  [172880, 'sauce_soup'], // Sauce, pizza, canned, ready-to-serve
  [173272, 'egg'],        // Fast foods, egg, scrambled
]);
export function usdaCategory(cat, name) {
  let c = CAT_MAP[cat] ?? 'other';
  if (c === 'dairy' && /^egg\b|\begg\b/i.test(name)) c = 'egg';
  if (c === 'dairy' && /^(milk|soy milk|almond milk)/i.test(name)) c = 'dairy';
  return c;
}

const has = (n, re) => re.test(n);
const DAIRY_EGG_RE = /\b(milk|cheese|yogurt|yoghurt|egg|eggs|butter|cream|whey|casein|ghee|kefir|honey|custard|ice cream|buttermilk|lactose|dulce|mayonnaise)\b/i;

export function veganFlag(en, cat) {
  if (cat === 'dairy' || cat === 'egg') return false;
  if (DAIRY_EGG_RE.test(en)) {
    // "Soymilk"/"almond milk"/"coconut milk"/"peanut butter"/"cocoa butter"/"butter bean" are plant foods
    if (/\b(soy ?milk|soy|almond|coconut|oat|rice|hemp|cashew|peanut|nut|seed|cocoa|shea|apple|sunflower|butter beans?|butterbur|butternut|buttercup|cream of (tartar|wheat|rice)|eggplant)\b/i.test(en)) return null;
    return false;
  }
  if (['vegetable', 'fruit', 'legume', 'nuts_seeds', 'grain', 'fat_oil', 'spice'].includes(cat)) return /\b(butter|lard)\b/i.test(en) && cat === 'fat_oil' ? null : true;
  return null; // baked/sweets/sauces etc.: composition unknown without an ingredient list
}

const BERRY = /\b(blueberr|strawberr|raspberr|blackberr|cranberr|currants?|gooseberr|elderberr|mulberr|boysenberr|loganberr|lingonberr|goji|acai|huckleberr)/i;
const CRUCIFER = /\b(broccoli|cauliflower|brussels|cabbage|bok choy|pak-choi|radish|kohlrabi|turnip|rutabaga|watercress|horseradish|savoy|chinese cabbage|napa)/i;
const GREENS = /\b(spinach|lettuce|chard|kale|collards?|arugula|rocket|mustard greens|beet greens|dandelion|endive|escarole|chicory|romaine|cress|turnip greens|amaranth leaves|taro leaves|sorrel|radicchio|fiddlehead|mesclun)/i;
const WHOLE_GRAIN = /\b(oats?|oatmeal|brown rice|wild rice|quinoa|barley|bulgur|buckwheat|millet|rye|amaranth|teff|sorghum|spelt|kamut|farro|triticale|whole[- ]?(wheat|grain)|wheat germ|bran)\b/i;
export function dailyDozen(en, cat) {
  if (cat === 'legume') return /\b(peanut butter|peanuts?)\b/i.test(en) && !/\b(peanuts?)\b.*\b(raw|dry)/i.test(en) ? 'nuts' : 'beans';
  if (/\b(flax|linseed)/i.test(en)) return 'flax';
  if (cat === 'nuts_seeds') return 'nuts';
  if (cat === 'fruit') return BERRY.test(en) ? 'berries' : (/juice|nectar|drink|sauce/i.test(en) ? null : 'fruits');
  if (cat === 'vegetable') {
    if (GREENS.test(en)) return 'greens';
    if (CRUCIFER.test(en)) return 'cruciferous';
    if (/\b(juice|pickles?|relish|catsup|ketchup|chips|fries|french fried|hash brown|battered|breaded|tempura|rings)\b/i.test(en)) return null;
    return 'vegetables';
  }
  if (cat === 'spice') return /turmeric/i.test(en) ? 'turmeric' : 'herbs_spices';
  if (cat === 'grain' || cat === 'cereal') return WHOLE_GRAIN.test(en) && !/\b(refined|enriched|white|instant)\b/i.test(en) ? 'grains' : null;
  if (cat === 'baked') return /\bwhole[- ]?(wheat|grain)|\brye\b|oat bran/i.test(en) ? 'grains' : null;
  if (cat === 'beverage') return /^(tea|beverages, tea|coffee|water)\b|\btea, (brewed|green|herb)|beverages, (tea|water|coffee)/i.test(en) && !/sweetened|instant.*sugar|lemon|ice/i.test(en) ? 'beverages' : null;
  return null;
}

// Plant species key (for 30 plants/week). Only for unprocessed or single-plant foods (fruit, veg, legume, nuts/seeds, grain, spice categories).
const SPECIES = [
  'apple', 'apricot', 'avocado', 'banana', 'blackberry', 'blueberry', 'cherry', 'cranberry', 'currant', 'date', 'fig', 'grape', 'grapefruit', 'guava', 'kiwi',
  'lemon', 'lime', 'lychee', 'mango', 'melon', 'cantaloupe', 'watermelon', 'honeydew', 'nectarine', 'orange', 'papaya', 'passion fruit', 'peach', 'pear', 'persimmon', 'pineapple', 'plum', 'pomegranate',
  'prune', 'raisin', 'raspberry', 'strawberry', 'tangerine', 'mandarin', 'quince', 'rhubarb', 'coconut', 'olive', 'gooseberry', 'elderberry', 'mulberry',
  'artichoke', 'arugula', 'asparagus', 'beet', 'bok choy', 'broccoli', 'brussels sprouts', 'cabbage', 'carrot', 'cauliflower', 'celery', 'celeriac', 'chard', 'chicory', 'collard',
  'corn', 'cucumber', 'eggplant', 'endive', 'fennel', 'garlic', 'ginger', 'kale', 'kohlrabi', 'leek', 'lettuce', 'mushroom', 'mustard greens', 'okra', 'onion', 'parsnip', 'pepper',
  'potato', 'pumpkin', 'radish', 'rutabaga', 'scallion', 'shallot', 'spinach', 'squash', 'sweet potato', 'tomato', 'turnip', 'watercress', 'zucchini', 'seaweed', 'nori', 'yam', 'cassava', 'taro', 'jicama', 'bamboo shoots', 'beet greens', 'dandelion', 'radicchio', 'sprouts',
  'adzuki', 'black bean', 'black-eyed', 'chickpea', 'cowpea', 'edamame', 'fava', 'broad bean', 'kidney bean', 'lentil', 'lima bean', 'mung', 'navy bean', 'pea', 'peanut', 'pinto', 'soybean', 'white bean', 'great northern', 'snap bean', 'green bean', 'tofu', 'tempeh', 'lupin',
  'almond', 'brazil nut', 'cashew', 'chestnut', 'chia', 'flax', 'hazelnut', 'hemp', 'macadamia', 'pecan', 'pine nut', 'pistachio', 'poppy', 'pumpkin seed', 'sesame', 'sunflower', 'walnut', 'tahini',
  'amaranth', 'barley', 'buckwheat', 'bulgur', 'millet', 'oat', 'quinoa', 'rice', 'rye', 'sorghum', 'spelt', 'teff', 'wheat', 'triticale', 'wild rice',
  'basil', 'bay leaf', 'black pepper', 'cardamom', 'chili', 'cilantro', 'cinnamon', 'cloves', 'coriander', 'cumin', 'curry', 'dill', 'mint', 'nutmeg', 'oregano', 'paprika', 'parsley', 'rosemary', 'sage', 'tarragon', 'thyme', 'turmeric', 'vanilla', 'saffron', 'marjoram', 'mustard seed', 'fenugreek', 'cocoa', 'coffee', 'tea',
];
const SYN = { 'beet': 'beetroot', 'pepper': 'bell pepper', 'corn': 'sweetcorn', 'cantaloupe': 'melon', 'honeydew': 'melon', 'watermelon': 'watermelon', 'tangerine': 'mandarin',
  'prune': 'plum', 'raisin': 'grape', 'nori': 'seaweed', 'tahini': 'sesame', 'tofu': 'soybean', 'tempeh': 'soybean', 'edamame': 'soybean', 'pumpkin seed': 'pumpkin', 'scallion': 'onion', 'shallot': 'onion',
  'green bean': 'snap bean', 'collard': 'collards', 'chili': 'chili pepper', 'cilantro': 'coriander', 'sprouts': 'sprouts', 'wild rice': 'wild rice', 'sweet potato': 'sweet potato', 'brussels sprouts': 'brussels sprouts' };
const SPECIES_RES = SPECIES.map((s) => [s, new RegExp('\\b' + s.replace(/ /g, '[ -]') + 's?\\b', 'i')]).sort((a, b) => b[0].length - a[0].length);
const SPECIES_CATS = new Set(['fruit', 'vegetable', 'legume', 'nuts_seeds', 'grain', 'spice']);
export function plantSpecies(en, cat) {
  if (!SPECIES_CATS.has(cat)) return null;
  // Primary term = text before the first comma (USDA puts the food first); skip mixed products
  const head = en.split(',')[0];
  if (/\b(mix|mixed|blend|and|with|in)\b/i.test(head) && !/\bblack-eyed|\bpeas and carrots/i.test(head)) return null;
  for (const [s, re] of SPECIES_RES) {
    if (re.test(head)) {
      if (s === 'pea' && /pea ?nut|peanut/i.test(head)) continue;
      if (s === 'pepper' && /black pepper|peppermint/i.test(head)) continue;
      if (s === 'oat' && /\boats\b|\boat\b|oatmeal/i.test(head) === false) continue;
      return (SYN[s] ?? s).replace(/ /g, '-');
    }
  }
  return null;
}

export function absorbTags(en, cat, n) {
  const t = [];
  if (n.fe != null && n.fe > 0) t.push('nonheme-iron'); // all included foods are vegetarian: no heme iron
  if (n.vitC != null && n.vitC >= 20) t.push('vitc-enhancer');
  if (['legume', 'grain', 'cereal', 'nuts_seeds'].includes(cat) || /\b(bran|soy|tofu|tempeh|cocoa|chocolate|seeds?)\b/i.test(en)) {
    if (!/\b(sprouted|canned|fermented|miso|tempeh)\b/i.test(en)) t.push('phytate');
  }
  if (/\b(tea|coffee|cocoa|chocolate|matcha)\b/i.test(en) || (cat === 'beverage' && n.caffeine > 0)) t.push('polyphenol-inhibitor');
  if (/\b(spinach|chard|rhubarb|beet greens|amaranth|sorrel|almonds?|cocoa)\b/i.test(en)) t.push('oxalate');
  if ((cat === 'dairy' || cat === 'egg') && /\b(milk|cheese|yogurt|egg)\b/i.test(en)) t.push('inhibits-iron-zinc');
  if (cat === 'dairy' && n.ca != null && n.ca >= 100) t.push('calcium-rich');
  return t;
}

export function householdUnit(name) {
  const s = String(name || '').toLowerCase();
  if (/^cup/.test(s) || /\bcup\b/.test(s)) return 'cup';
  if (/tablespoon|tbsp/.test(s)) return 'tbsp';
  if (/teaspoon|tsp/.test(s)) return 'tsp';
  if (/slice/.test(s)) return 'slice';
  if (/piece|each|medium|large|small|whole|fruit|unit|item|egg|bar|biscuit|cookie|cracker|stalk|spear|clove|leaf|fillet|link|patty/.test(s)) return 'piece';
  if (/serving|packet|can|bottle|container|pouch|portion/.test(s)) return 'serving';
  if (/\boz\b|fl oz|ounce/.test(s)) return 'oz';
  return 'other';
}

export function offCategory(tags = []) {
  const t = tags.join(' ');
  const test = (re) => re.test(t);
  if (test(/en:(plant-based-milks|plant-based-beverages|soy-milks|almond-milks|oat-milks)/)) return 'beverage';
  if (test(/en:(plant-based-milks|milks|dairies|yogurts|cheeses|fermented-milk|cream|butters|desserts-lactés|dairy)/)) return 'dairy';
  if (test(/en:(eggs)/)) return 'egg';
  if (test(/en:(legumes|pulses)/)) return 'legume';
  if (test(/en:(nuts|seeds|nut-butters|peanut)/)) return 'nuts_seeds';
  if (test(/en:(breakfast-cereals|cereals-and-their-products|cereals-and-potatoes|mueslis|granola)/)) return /en:(breakfast-cereals|mueslis)/.test(t) ? 'cereal' : 'grain';
  if (test(/en:(breads|biscuits|cakes|pastries|baked)/)) return 'baked';
  if (test(/en:(fruits|fruits-based-foods|dried-fruits|fruit-juices|compotes)/)) return /juices/.test(t) ? 'beverage' : 'fruit';
  if (test(/en:(vegetables|vegetables-based-foods|plant-based-foods)/) && !test(/en:(sauces|snacks)/)) return 'vegetable';
  if (test(/en:(beverages|waters|teas|coffees|sodas|drinks)/)) return 'beverage';
  if (test(/en:(chocolates|candies|confectioneries|sweet|sugars|spreads|jams|honeys|desserts)/)) return 'sweets';
  if (test(/en:(snacks|chips|crisps|crackers)/)) return 'snacks';
  if (test(/en:(sauces|condiments|soups|spices|herbs|vinegars)/)) return /en:(spices|herbs)/.test(t) ? 'spice' : 'sauce_soup';
  if (test(/en:(oils|fats)/)) return 'fat_oil';
  if (test(/en:(meals|pizzas|sandwiches|salads|pasta)/)) return 'meal';
  return 'other';
}
