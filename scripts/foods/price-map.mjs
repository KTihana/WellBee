// price-foods.json id -> exact USDA description (en), an Open Food Facts product id ("off-<barcode>"), or null
// (no honest match: supplements, skincare, and foods without a suitable entry). Notes on the loosest matches:
//  - herbal teas: USDA only has "tea, herb, brewed" (chamomile / other than chamomile): the brewed drink, per 100 g of drink.
//  - coffee_ground: the drink ("coffee, brewed"), not the dry grounds. still_water: USDA "Water, bottled, generic".
//  - soy_yogurt: USDA "Tofu yogurt" (soy-based yogurt alternative). nut_mix: unsalted dry-roasted mixed nuts with peanuts.
//  - kefir / skyr: Croatian Open Food Facts products (Vindija kefir, z bregov skyr natur), vegetarian, plain.
//  - UNMAPPED on purpose: quark (only flavoured OFF items), spelt_bread, muesli_nosugar (no sugar-free entry), couscous
//    (wholemeal; USDA/OFF couscous is refined or unspecified), vegetable_stock (broths are filtered out), nutritional_yeast,
//    sparkling_water, matcha, soy_chunks, frozen_mixed_berries.

// Verified by hand against the USDA names; the build fails if a name here is not found.
export const PRICE_MAP = {
  banana: 'Bananas, raw', apple: 'Apples, fuji, with skin, raw', orange: 'Oranges, raw, all commercial varieties', mandarin: 'Tangerines, (mandarin oranges), raw',
  lemon: 'Lemons, raw, without peel', kiwi: 'Kiwifruit, green, raw', pear: 'Pears, raw', grapes: 'Grapes, red or green (European type, such as Thompson seedless), raw',
  blueberries_fresh: 'Blueberries, raw', strawberries_fresh: 'Strawberries, raw', avocado: 'Avocados, raw, all commercial varieties', tomato: 'Tomatoes, red, ripe, raw, year round average',
  cucumber: 'Cucumber, with peel, raw', bell_pepper: 'Peppers, sweet, red, raw', carrot: 'Carrots, raw', broccoli: 'Broccoli, raw', cauliflower: 'Cauliflower, raw',
  white_cabbage: 'Cabbage, raw', red_cabbage: 'Cabbage, red, raw', kale: 'Kale, raw', spinach_fresh: 'Spinach, raw', arugula: 'Arugula, raw', lettuce: 'Lettuce, iceberg, raw',
  onion: 'Onions, raw', garlic: 'Garlic, raw', ginger_root: 'Ginger root, raw', potato: 'Potatoes, white, flesh and skin, raw', sweet_potato: 'Sweet potato, raw, unprepared',
  zucchini: 'Squash, summer, zucchini, includes skin, raw', eggplant: 'Eggplant, raw', mushrooms: 'Mushrooms, white, raw', beetroot: 'Beets, raw', celery_root: 'Celeriac, raw',
  leek: 'Leeks, (bulb and lower leaf-portion), raw', brussels_sprouts: 'Brussels sprouts, raw', parsley_fresh: 'Parsley, fresh', dates: 'Dates, medjool', raisins: 'Raisins, dark, seedless',
  prunes: 'Plums, dried (prunes), uncooked', dried_apricots: 'Apricots, dried, sulfured, uncooked', dried_figs: 'Figs, dried, uncooked',
  frozen_mixed_berries: null, frozen_blueberries: 'Blueberries, frozen, unsweetened', frozen_strawberries: 'Strawberries, frozen, unsweetened', frozen_raspberries: 'Raspberries, frozen, red, unsweetened',
  frozen_spinach: 'Spinach, frozen, chopped or leaf, unprepared', frozen_broccoli: 'Broccoli, frozen, chopped, unprepared', frozen_peas: 'Peas, green, frozen, unprepared',
  frozen_veg_mix: 'Vegetables, mixed, frozen, unprepared', frozen_edamame: 'Edamame, frozen, unprepared', frozen_cauliflower: 'Cauliflower, frozen, unprepared',
  lentils_red: 'Lentils, pink or red, raw', lentils_green: 'Lentils, raw', chickpeas_dry: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, raw', chickpeas_canned: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids',
  white_beans_dry: 'Beans, white, mature seeds, raw', white_beans_canned: 'Beans, white, mature seeds, canned', kidney_beans_canned: 'Beans, kidney, red, mature seeds, canned, drained solids',
  black_beans: 'Beans, black, mature seeds, canned, low sodium', dry_peas: 'Peas, green, split, mature seeds, raw', green_peas_canned: 'Peas, green, canned, no salt added, drained solids',
  tofu_natural: 'Tofu, raw, firm, prepared with calcium sulfate', tempeh: 'Tempeh', hummus: 'Hummus, commercial', soy_chunks: null,
  oats_rolled: 'Cereals, oats, regular and quick, not fortified, dry', buckwheat: 'Buckwheat groats, roasted, dry', barley: 'Barley, pearled, raw', brown_rice: 'Rice, brown, long-grain, raw',
  quinoa: 'Quinoa, uncooked', millet: 'Millet, raw', bulgur: 'Bulgur, dry', wholewheat_pasta: 'Pasta, whole-wheat, dry', wholegrain_bread: 'Bread, whole-wheat, commercially prepared',
  rye_bread: 'Bread, rye', spelt_bread: null, wholewheat_flour: 'Wheat flour, whole-grain', spelt_flour: 'Spelt, uncooked', oat_bran: 'Oat bran, raw', muesli_nosugar: null,
  popcorn_kernels: 'Snacks, popcorn, air-popped', rice_cakes_whole: 'Snacks, rice cakes, brown rice, plain, unsalted', couscous: null,
  walnuts: 'Nuts, walnuts, english', almonds: 'Nuts, almonds', hazelnuts: 'Nuts, hazelnuts or filberts', cashews: 'Nuts, cashew nuts, raw', pistachios: 'Nuts, pistachio nuts, raw', brazil_nuts: 'Nuts, brazilnuts, dried, unblanched',
  peanuts: 'Peanuts, all types, raw', peanut_butter: 'Peanut butter, smooth style, without salt', nut_mix: 'Nuts, mixed nuts, dry roasted, with peanuts, without salt added', pumpkin_seeds: 'Seeds, pumpkin and squash seed kernels, dried',
  sunflower_seeds: 'Seeds, sunflower seed kernels, dried', flaxseed_whole: 'Seeds, flaxseed', flaxseed_ground: 'Seeds, flaxseed', chia: 'Seeds, chia seeds, dried', sesame: 'Seeds, sesame seeds, whole, dried',
  hemp_seeds: 'Seeds, hemp seed, hulled', tahini: 'Seeds, sesame butter, tahini, from raw and stone ground kernels', almond_butter: 'Nuts, almond butter, plain, without salt added',
  greek_yogurt: 'Yogurt, Greek, plain, nonfat', plain_yogurt: 'Yogurt, plain, whole milk', kefir_plain: 'off-3850108030488', skyr: 'off-3850108031454', cottage_cheese: 'Cheese, cottage, lowfat, 2% milkfat', quark: null,
  feta: 'Cheese, feta', mozzarella: 'Cheese, mozzarella, whole milk', hard_cheese: 'Cheese, gouda', parmesan: 'Cheese, parmesan, hard', cream_cheese: 'Cheese, cream', ricotta: 'Cheese, ricotta, whole milk',
  milk_2_8: 'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D', butter: 'Butter, without salt', sour_cream: 'Cream, sour, cultured',
  eggs_10: 'Egg, whole, raw, fresh', eggs_freerange: 'Egg, whole, raw, fresh', eggs_organic: 'Egg, whole, raw, fresh',
  soy_milk_fortified: 'Soy milk, unsweetened, plain, shelf stable', oat_milk: 'Oat milk, unsweetened, plain, refrigerated', almond_milk: 'Almond milk, unsweetened, plain, refrigerated', rice_milk: 'Beverages, rice milk, unsweetened',
  turmeric: 'Spices, turmeric, ground', black_pepper: 'Spices, pepper, black', cinnamon: 'Spices, cinnamon, ground', cumin: 'Spices, cumin seed', paprika_ground: 'Spices, paprika', oregano: 'Spices, oregano, dried',
  ginger_ground: 'Spices, ginger, ground', garlic_powder: 'Spices, garlic powder', chili_flakes: 'Spices, pepper, red or cayenne', basil_dried: 'Spices, basil, dried', curry_powder: 'Spices, curry powder',
  salt_iodised: 'Salt, table', nutritional_yeast: null, green_tea_bags: 'Beverages, tea, green, brewed, regular', matcha: null, herbal_tea_chamomile: 'Beverages, tea, herb, brewed, chamomile', herbal_tea_mint: 'Beverages, tea, herb, other than chamomile, brewed', ginger_tea: 'Beverages, tea, herb, other than chamomile, brewed', rooibos: 'Beverages, tea, herb, other than chamomile, brewed',
  still_water: 'Water, bottled, generic', sparkling_water: null, coffee_ground: 'Beverages, coffee, brewed, prepared with tap water', dark_choc_85: 'Chocolate, dark, 70-85% cacao solids',
  olive_oil_ev: 'Oil, olive, salad or cooking', rapeseed_oil: 'Oil, canola', flaxseed_oil: 'Oil, flaxseed, cold pressed', canned_tomatoes: 'Tomatoes, red, ripe, canned, packed in tomato juice',
  passata: 'Tomato products, canned, puree, without salt added', tomato_paste: 'Tomato, paste, canned, without salt added', apple_cider_vinegar: 'Vinegar, cider', soy_sauce: 'Soy sauce made from soy and wheat (shoyu)',
  miso: 'Miso', nori: 'Seaweed, laver, raw', sauerkraut: 'Sauerkraut, canned, solids and liquids', olives: 'Olives, ripe, canned (small-extra large)', capers: 'Capers, canned',
  honey: 'Honey', tomato_sauce_veg: 'Sauce, pasta, spaghetti/marinara, ready-to-serve', vegetable_stock: null, chard: 'Chard, swiss, raw', soy_yogurt: 'Tofu yogurt',
};
