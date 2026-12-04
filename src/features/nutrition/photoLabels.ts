/**
 * Food-101 label -> our food database, for a vegetarian (dairy and eggs allowed; vegan, lacto and ovo drop dishes that need them). The on-device photo model (docs/photo-food.md) knows 101 dishes.
 * - `veg: false`: meat, fish and seafood dishes. They are never suggested (photoSuggest drops them from the ranking).
 * - `veg: true`: `parts` is what gets logged, as one meal: [food database id, grams]. Grams may be left out for a single ready-made food
 *   (its usual portion or one piece is used). Dishes that are often made with meat show their vegetarian version (pizza margherita,
 *   veggie burger, bean tacos); composed dishes are 2-4 ingredients with typical grams for one serving.
 * - `q`: search words for "None of these". Keys are the model's exact labels (a test checks all 101 and every id).
 */
export interface DishLabel { en: string; hr: string; veg: boolean; parts: [string, number?][]; q: string }

const TOMATO = 'u-170457';
const SAUCE = 'u-169074';
const OIL = 'u-171413';
const MOZ = 'u-170845';
const PARM = 'u-170848';
const CHEDDAR = 'u-328637';
const FETA = 'u-173420';
const RICOTTA = 'u-746766';
const CREAMCH = 'u-2346385';
const BRIE = 'u-172177';
const BUTTER = 'u-173410';
const CREAM = 'u-170859';
const MILK = 'u-746782';
const FLOUR = 'u-789890';
const BREAD = 'u-325871';
const ROLL = 'u-172795';
const CROUTON = 'u-172751';
const SPONGE = 'u-172706';
const EGG = 'u-171287';
const EGG_FRIED = 'u-173423';
const EGG_BOILED = 'u-173424';
const EGG_POACHED = 'u-172186';
const EGG_SCRAMBLED = 'u-172187';
const POTATO = 'u-170026';
const ROMAINE = 'u-746769';
const CUCUMBER = 'u-2346406';
const OLIVES = 'u-169094';
const ONION = 'u-170000';
const ONION_COOKED = 'u-170100';
const MUSHROOM = 'u-169251';
const BASIL = 'u-172232';
const TOFU = 'u-172475';
const CHICKPEAS = 'u-173800';
const BLACKBEANS = 'u-175238';
const REFRIED = 'u-174296';
const PEPPER = 'u-170108';
const AVOCADO = 'u-171706';
const TORTILLA = 'u-167535';
const RICE = 'u-168878';
const SPINACH = 'u-168462';
const CARROT = 'u-170393';
const SUGAR = 'u-746784';
const COCOA = 'u-169593';
const STRAWBERRY = 'u-2346409';
const HONEY = 'u-169640';
const NORI = 'u-168458';
const KELP = 'u-168457';
const SOY = 'u-174277';
const BEET = 'u-169146';
const PASTA = 'u-169737';
const RICE_NOODLES = 'u-168914';
const EGG_NOODLES = 'u-169732';
const WALNUT = 'u-170187';
const ALMOND = 'u-170567';
const PEANUT = 'u-2515376';
const MISO = 'u-172442';
const LENTILS = 'u-172421';
const VEGBURGER = 'off-4056489716723';

export const DISH_LABELS: Record<string, DishLabel> = {
  apple_pie: { en: 'Apple pie', hr: 'Pita od jabuka', veg: true, parts: [['u-175012']], q: 'pie' },
  baby_back_ribs: { en: 'Ribs', hr: 'Rebarca', veg: false, parts: [], q: 'ribs' },
  baklava: { en: 'Baklava', hr: 'Baklava', veg: true, parts: [[FLOUR, 40], [BUTTER, 20], [WALNUT, 30], [HONEY, 25]], q: 'baklava' },
  beef_carpaccio: { en: 'Carpaccio', hr: 'Carpaccio', veg: false, parts: [], q: 'carpaccio' },
  beef_tartare: { en: 'Tartare', hr: 'Tartar', veg: false, parts: [], q: 'tartare' },
  beet_salad: { en: 'Beet salad', hr: 'Salata od cikle', veg: true, parts: [[BEET, 120], [FETA, 30], [WALNUT, 15], [OIL, 8]], q: 'beet' },
  beignets: { en: 'Beignets', hr: 'Krafne', veg: true, parts: [['u-172758']], q: 'doughnut' },
  bibimbap: { en: 'Bibimbap', hr: 'Bibimbap', veg: true, parts: [[RICE, 200], [SPINACH, 60], [CARROT, 50], [EGG_FRIED, 50]], q: 'rice' },
  bread_pudding: { en: 'Bread pudding', hr: 'Pudding od kruha', veg: true, parts: [[BREAD, 80], [MILK, 120], [EGG, 50], [SUGAR, 20]], q: 'pudding' },
  breakfast_burrito: { en: 'Breakfast burrito', hr: 'Burrito za doručak', veg: true, parts: [[TORTILLA, 60], [EGG_SCRAMBLED, 100], [CHEDDAR, 30], [PEPPER, 40]], q: 'tortilla' },
  bruschetta: { en: 'Bruschetta', hr: 'Brusketa', veg: true, parts: [[BREAD, 60], [TOMATO, 80], [OIL, 6], [BASIL, 5]], q: 'bread' },
  caesar_salad: { en: 'Caesar salad', hr: 'Cezar salata', veg: true, parts: [[ROMAINE, 120], [PARM, 15], [CROUTON, 20], [OIL, 10]], q: 'salad' },
  cannoli: { en: 'Cannoli', hr: 'Cannoli', veg: true, parts: [[FLOUR, 40], [RICOTTA, 60], [SUGAR, 15], ['u-167977', 10]], q: 'cannoli' },
  caprese_salad: { en: 'Caprese salad', hr: 'Caprese salata', veg: true, parts: [[TOMATO, 150], [MOZ, 80], [OIL, 10], [BASIL, 5]], q: 'mozzarella' },
  carrot_cake: { en: 'Carrot cake', hr: 'Kolač od mrkve', veg: true, parts: [[FLOUR, 50], [SUGAR, 40], [CARROT, 50], [OIL, 25]], q: 'cake' },
  ceviche: { en: 'Ceviche', hr: 'Ceviche', veg: false, parts: [], q: 'ceviche' },
  cheesecake: { en: 'Cheesecake', hr: 'Cheesecake', veg: true, parts: [['u-172711']], q: 'cheesecake' },
  cheese_plate: { en: 'Cheese plate', hr: 'Tanjur sireva', veg: true, parts: [[CHEDDAR, 30], [BRIE, 30], [PARM, 20], [WALNUT, 15]], q: 'cheese' },
  chicken_curry: { en: 'Vegetable curry', hr: 'Curry od povrća', veg: true, parts: [[RICE, 180], [CHICKPEAS, 80], [SAUCE, 80], [ONION_COOKED, 40]], q: 'curry' },
  chicken_quesadilla: { en: 'Cheese quesadilla', hr: 'Quesadilla sa sirom', veg: true, parts: [[TORTILLA, 60], [CHEDDAR, 40], [PEPPER, 40], [BLACKBEANS, 40]], q: 'tortilla' },
  chicken_wings: { en: 'Chicken wings', hr: 'Pileća krilca', veg: false, parts: [], q: 'wings' },
  chocolate_cake: { en: 'Chocolate cake', hr: 'Čokoladna torta', veg: true, parts: [['u-174934']], q: 'cake' },
  chocolate_mousse: { en: 'Chocolate mousse', hr: 'Čokoladni mousse', veg: true, parts: [['u-168777']], q: 'mousse' },
  churros: { en: 'Churros', hr: 'Churros', veg: true, parts: [[FLOUR, 50], [SUGAR, 15], [OIL, 20]], q: 'churros' },
  clam_chowder: { en: 'Clam chowder', hr: 'Juha od školjki', veg: false, parts: [], q: 'soup' },
  club_sandwich: { en: 'Veggie club sandwich', hr: 'Vege club sendvič', veg: true, parts: [[BREAD, 90], [CHEDDAR, 30], [TOMATO, 40], [ROMAINE, 20]], q: 'sandwich' },
  crab_cakes: { en: 'Crab cakes', hr: 'Okruglice od rakova', veg: false, parts: [], q: 'crab' },
  creme_brulee: { en: 'Creme brulee', hr: 'Creme brulee', veg: true, parts: [[CREAM, 120], [EGG, 30], [SUGAR, 20]], q: 'custard' },
  croque_madame: { en: 'Cheese toastie with egg', hr: 'Tost sa sirom i jajem', veg: true, parts: [[BREAD, 80], ['u-746767', 40], [EGG_FRIED, 50], [BUTTER, 10]], q: 'sandwich' },
  cup_cakes: { en: 'Cupcake', hr: 'Cupcake', veg: true, parts: [['u-174945']], q: 'cake' },
  deviled_eggs: { en: 'Deviled eggs', hr: 'Punjena jaja', veg: true, parts: [[EGG_BOILED]], q: 'egg' },
  donuts: { en: 'Doughnut', hr: 'Krafna', veg: true, parts: [['u-172758']], q: 'doughnut' },
  dumplings: { en: 'Dumplings', hr: 'Knedle', veg: true, parts: [['u-169779']], q: 'dumpling' },
  edamame: { en: 'Edamame', hr: 'Edamame', veg: true, parts: [['u-168411']], q: 'edamame' },
  eggs_benedict: { en: 'Poached eggs on toast', hr: 'Poširana jaja na tostu', veg: true, parts: [[BREAD, 60], [EGG_POACHED, 100], [BUTTER, 10]], q: 'egg' },
  escargots: { en: 'Snails', hr: 'Puževi', veg: false, parts: [], q: 'snail' },
  falafel: { en: 'Falafel', hr: 'Falafel', veg: true, parts: [['u-172455']], q: 'falafel' },
  filet_mignon: { en: 'Steak', hr: 'Odrezak', veg: false, parts: [], q: 'steak' },
  fish_and_chips: { en: 'Fish and chips', hr: 'Riba s pomfritom', veg: false, parts: [], q: 'fish' },
  foie_gras: { en: 'Foie gras', hr: 'Foie gras', veg: false, parts: [], q: 'pate' },
  french_fries: { en: 'French fries', hr: 'Pomfrit', veg: true, parts: [['u-169264']], q: 'fries' },
  french_onion_soup: { en: 'Onion soup', hr: 'Juha od luka', veg: true, parts: [[ONION_COOKED, 150], [BREAD, 30], ['u-746767', 30], [BUTTER, 10]], q: 'onion soup' },
  french_toast: { en: 'French toast', hr: 'Francuski tost', veg: true, parts: [['u-172763']], q: 'toast' },
  fried_calamari: { en: 'Fried calamari', hr: 'Pržene lignje', veg: false, parts: [], q: 'calamari' },
  fried_rice: { en: 'Fried rice', hr: 'Pržena riža', veg: true, parts: [[RICE, 200], [EGG_FRIED, 50], [CARROT, 40], [OIL, 8]], q: 'rice' },
  frozen_yogurt: { en: 'Frozen yogurt', hr: 'Smrznuti jogurt', veg: true, parts: [['u-168105']], q: 'frozen yogurt' },
  garlic_bread: { en: 'Garlic bread', hr: 'Kruh s češnjakom', veg: true, parts: [['u-167939']], q: 'garlic bread' },
  gnocchi: { en: 'Gnocchi', hr: 'Njoki', veg: true, parts: [['off-9100000700847']], q: 'gnocchi' },
  greek_salad: { en: 'Greek salad', hr: 'Grčka salata', veg: true, parts: [[TOMATO, 100], [CUCUMBER, 80], [FETA, 40], [OLIVES, 20]], q: 'feta' },
  grilled_cheese_sandwich: { en: 'Grilled cheese', hr: 'Tost sendvič sa sirom', veg: true, parts: [[BREAD, 80], [CHEDDAR, 50], [BUTTER, 10]], q: 'cheese' },
  grilled_salmon: { en: 'Grilled salmon', hr: 'Losos na žaru', veg: false, parts: [], q: 'salmon' },
  guacamole: { en: 'Guacamole', hr: 'Guacamole', veg: true, parts: [['off-20880514']], q: 'guacamole' },
  gyoza: { en: 'Gyoza', hr: 'Gyoza', veg: true, parts: [['off-4056489844129']], q: 'gyoza' },
  hamburger: { en: 'Veggie burger', hr: 'Vege burger', veg: true, parts: [[ROLL, 60], [VEGBURGER, 100], [TOMATO, 30], [ROMAINE, 15]], q: 'burger' },
  hot_and_sour_soup: { en: 'Tofu soup', hr: 'Juha s tofuom', veg: true, parts: [[TOFU, 80], [MUSHROOM, 40], [EGG, 25]], q: 'soup' },
  hot_dog: { en: 'Hot dog', hr: 'Hot dog', veg: false, parts: [], q: 'sausage' },
  huevos_rancheros: { en: 'Huevos rancheros', hr: 'Huevos rancheros', veg: true, parts: [[TORTILLA, 40], [EGG_FRIED, 100], [REFRIED, 80], [SAUCE, 40]], q: 'egg' },
  hummus: { en: 'Hummus', hr: 'Humus', veg: true, parts: [['u-321358']], q: 'hummus' },
  ice_cream: { en: 'Ice cream', hr: 'Sladoled', veg: true, parts: [['u-167575']], q: 'ice cream' },
  lasagna: { en: 'Vegetable lasagne', hr: 'Lazanje s povrćem', veg: true, parts: [[PASTA, 150], [SAUCE, 100], [RICOTTA, 60], [MOZ, 40]], q: 'lasagne' },
  lobster_bisque: { en: 'Lobster bisque', hr: 'Juha od jastoga', veg: false, parts: [], q: 'soup' },
  lobster_roll_sandwich: { en: 'Lobster roll', hr: 'Lobster roll', veg: false, parts: [], q: 'sandwich' },
  macaroni_and_cheese: { en: 'Macaroni and cheese', hr: 'Makaroni sa sirom', veg: true, parts: [['u-173342']], q: 'macaroni' },
  macarons: { en: 'Macarons', hr: 'Makaroni (kolačići)', veg: true, parts: [[ALMOND, 20], [SUGAR, 25], [BUTTER, 10]], q: 'macaron' },
  miso_soup: { en: 'Miso soup', hr: 'Miso juha', veg: true, parts: [[MISO, 15], [TOFU, 60], [NORI, 3]], q: 'miso' },
  mussels: { en: 'Mussels', hr: 'Dagnje', veg: false, parts: [], q: 'mussels' },
  nachos: { en: 'Nachos', hr: 'Nachos', veg: true, parts: [['u-167559']], q: 'nachos' },
  omelette: { en: 'Omelette', hr: 'Omlet', veg: true, parts: [['u-172185']], q: 'omelet' },
  onion_rings: { en: 'Onion rings', hr: 'Kolutići luka', veg: true, parts: [['u-324317']], q: 'onion rings' },
  oysters: { en: 'Oysters', hr: 'Kamenice', veg: false, parts: [], q: 'oysters' },
  pad_thai: { en: 'Tofu pad thai', hr: 'Pad thai s tofuom', veg: true, parts: [[RICE_NOODLES, 150], [EGG_FRIED, 50], [TOFU, 60], [PEANUT, 15]], q: 'noodles' },
  paella: { en: 'Vegetable paella', hr: 'Paella s povrćem', veg: true, parts: [[RICE, 200], [PEPPER, 50], [TOMATO, 50], [OIL, 8]], q: 'rice' },
  pancakes: { en: 'Pancakes', hr: 'Palačinke', veg: true, parts: [['u-175009']], q: 'pancakes' },
  panna_cotta: { en: 'Panna cotta', hr: 'Panna cotta', veg: true, parts: [[CREAM, 100], [MILK, 50], [SUGAR, 15]], q: 'pudding' },
  peking_duck: { en: 'Peking duck', hr: 'Pekinška patka', veg: false, parts: [], q: 'duck' },
  pho: { en: 'Veggie noodle soup', hr: 'Juha s rezancima i povrćem', veg: true, parts: [[RICE_NOODLES, 150], [ONION, 30], [SPINACH, 40], [TOFU, 50]], q: 'noodles' },
  pizza: { en: 'Margherita pizza', hr: 'Pizza margherita', veg: true, parts: [[FLOUR, 80], [SAUCE, 60], [MOZ, 70], [OIL, 5]], q: 'pizza' },
  pork_chop: { en: 'Pork chop', hr: 'Svinjski kotlet', veg: false, parts: [], q: 'pork' },
  poutine: { en: 'Fries with cheese', hr: 'Pomfrit sa sirom', veg: true, parts: [['u-169264', 150], [CHEDDAR, 40]], q: 'fries' },
  prime_rib: { en: 'Prime rib', hr: 'Rostbif', veg: false, parts: [], q: 'beef' },
  pulled_pork_sandwich: { en: 'Pulled pork sandwich', hr: 'Sendvič s pulled porkom', veg: false, parts: [], q: 'sandwich' },
  ramen: { en: 'Veggie ramen', hr: 'Ramen s povrćem', veg: true, parts: [[EGG_NOODLES, 150], [EGG_BOILED, 50], [SPINACH, 30], [MUSHROOM, 40]], q: 'noodles' },
  ravioli: { en: 'Ravioli', hr: 'Raviole', veg: true, parts: [['u-172113']], q: 'ravioli' },
  red_velvet_cake: { en: 'Red velvet cake', hr: 'Red velvet torta', veg: true, parts: [[FLOUR, 50], [SUGAR, 40], [BUTTER, 25], [CREAMCH, 20]], q: 'cake' },
  risotto: { en: 'Risotto', hr: 'Rižoto', veg: true, parts: [[RICE, 180], [PARM, 20], [BUTTER, 10], [ONION, 30]], q: 'rice' },
  samosa: { en: 'Samosa', hr: 'Samosa', veg: true, parts: [[FLOUR, 40], [POTATO, 80], [OIL, 15]], q: 'samosa' },
  sashimi: { en: 'Sashimi', hr: 'Sashimi', veg: false, parts: [], q: 'fish' },
  scallops: { en: 'Scallops', hr: 'Kapesante', veg: false, parts: [], q: 'scallops' },
  seaweed_salad: { en: 'Seaweed salad', hr: 'Salata od algi', veg: true, parts: [[KELP, 80], [OIL, 5], [SOY, 5]], q: 'seaweed' },
  shrimp_and_grits: { en: 'Shrimp and grits', hr: 'Škampi s kukuruznom kašom', veg: false, parts: [], q: 'shrimp' },
  spaghetti_bolognese: { en: 'Spaghetti with lentil sauce', hr: 'Špageti s umakom od leće', veg: true, parts: [[PASTA, 200], [SAUCE, 100], [LENTILS, 80], [PARM, 10]], q: 'pasta' },
  spaghetti_carbonara: { en: 'Spaghetti with egg and parmesan', hr: 'Špageti s jajem i parmezanom', veg: true, parts: [[PASTA, 200], [EGG, 50], [PARM, 25], [OIL, 5]], q: 'pasta' },
  spring_rolls: { en: 'Spring rolls', hr: 'Proljetne rolice', veg: true, parts: [['u-172105']], q: 'spring rolls' },
  steak: { en: 'Steak', hr: 'Odrezak', veg: false, parts: [], q: 'steak' },
  strawberry_shortcake: { en: 'Strawberry shortcake', hr: 'Kolač s jagodama', veg: true, parts: [[FLOUR, 40], [STRAWBERRY, 100], [CREAM, 40], [SUGAR, 15]], q: 'cake' },
  sushi: { en: 'Veggie sushi', hr: 'Vege sushi', veg: true, parts: [[RICE, 150], [NORI, 5], [CUCUMBER, 40], [AVOCADO, 40]], q: 'sushi' },
  tacos: { en: 'Bean tacos', hr: 'Tacosi s grahom', veg: true, parts: [[TORTILLA, 70], [BLACKBEANS, 80], [CHEDDAR, 25], [AVOCADO, 40]], q: 'tortilla' },
  takoyaki: { en: 'Takoyaki', hr: 'Takoyaki', veg: false, parts: [], q: 'takoyaki' },
  tiramisu: { en: 'Tiramisu', hr: 'Tiramisu', veg: true, parts: [[SPONGE, 40], [CREAMCH, 60], [SUGAR, 15], [COCOA, 3]], q: 'tiramisu' },
  tuna_tartare: { en: 'Tuna tartare', hr: 'Tartar od tune', veg: false, parts: [], q: 'tuna' },
  waffles: { en: 'Waffles', hr: 'Vafli', veg: true, parts: [['u-175039']], q: 'waffles' },
};
