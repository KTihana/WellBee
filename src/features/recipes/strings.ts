import i18n from '../../i18n';

/** `rec` (Nutrition > Recipes) and `dnaflag` (quiet DNA food-rule line, also on Inventory) strings, EN/HR. */
const en = {
  rec: {
    seasonal: 'In season now', seasonalSource: 'Source',
    fy: { title: 'For you', why: 'Why?', gap: 'High in {{n}}: you have been low this week.', phase: 'Good in your {{phase}} phase: rich in {{n}}.', dna: 'Your DNA: {{line}}', dnaFull: '{{genes}}, {{evidence}} evidence.' },
    cook: 'Cook with what you have', cookNone: 'Nothing to cook from yet.', ready: 'You have it all', almost: 'Needs a little shopping', all: 'All recipes', new: 'New',
    fAll: 'All', fFav: 'Favourites', noFav: 'No favourites yet.', fWhole: 'Whole', fMine: 'Mine', wholeFull: 'Whole-food plant-based', filterLabel: 'Filter recipes', mine: 'Mine',
    g: { beans: 'Beans', berries: 'Berries', fruit: 'Other fruit', cruciferous: 'Cruciferous', greens: 'Greens', veg: 'Other veg', flax: 'Flaxseed', nuts: 'Nuts & seeds', herbs: 'Herbs & spices', grains: 'Whole grains' },
    editCopy: 'Edit a copy', findIt: 'Find', notFoundHead: 'Tap to find a match', fixing: 'Searching for {{name}}', skip: 'Skip', none: 'No recipes here yet.',
    min: '{{count}} min', perServing: '{{kcal}} kcal · {{protein}} g protein', perServingFull: 'Per serving: {{kcal}} kcal · {{protein}} g protein · {{carbs}} g carbs · {{fat}} g fat',
    soonUse: 'Uses {{names}}', missing: 'Missing {{names}}', addToList: 'Add to list', addMissing: 'Add {{count}} to list', allHome: 'Everything is at home',
    ingredients: 'Ingredients', steps: 'Steps', have: 'Have', need: 'Need', log: 'Log to Diary', logged: '{{name}} logged', portions: 'Portions', portionsLabel_one: '{{count}} portion', portionsLabel_few: '{{count}} portions', portionsLabel_other: '{{count}} portions',
    open: 'Open {{name}}', edit: 'Edit', remove: 'Remove', removed: '{{name}} removed', saved: '{{name}} saved', servings_one: '{{count}} serving', servings_other: '{{count}} servings',
    newTitle: 'New recipe', editTitle: 'Edit recipe', name: 'Name', servingsLabel: 'Servings', ingredientsLabel: 'Ingredients', addIng: 'Add an ingredient', search: 'Search foods', grams: 'Grams',
    removeIng: 'Remove {{name}}', paste: 'Paste a recipe', pastePh: 'Paste the recipe here', pasteGo: 'Fill it in', pasteNotFound: 'Could not find: {{names}}', stepsLabel: 'Steps', stepsPh: 'One step per line', save: 'Save', saveMore: 'Steps and paste', less: 'Less',
    noFood: 'No match.', incomplete: 'Some foods have no calorie data.',
  },
  dnaflag: {
    dairy: 'Contains dairy', oxalate: 'High in oxalate', fava: 'Contains fava beans', why: 'Why?',
    whyDairy: 'Your DNA suggests dairy may not agree with you (lactase gene, LCT). Lactose-free or fermented dairy, tofu and fortified plant milks work well instead.',
    whyOxalate: 'Your DNA suggests watching high-oxalate foods such as spinach and chard (CASR, CLDN14). Rocket and kale are good swaps, and drink a little more water.',
    whyFava: 'Your DNA suggests avoiding fava (broad) beans (G6PD).',
  },
};
const hr = {
  rec: {
    seasonal: 'Sada u sezoni', seasonalSource: 'Izvor',
    fy: { title: 'Za tebe', why: 'Zašto?', gap: 'Bogato: {{n}}. Ovaj si tjedan bila ispod cilja.', phase: 'Dobro u fazi "{{phase}}": bogato, {{n}}.', dna: 'Tvoja DNK: {{line}}', dnaFull: '{{genes}}, {{evidence}} dokazi.' },
    cook: 'Kuhaj s onim što imaš', cookNone: 'Još nema ničega za kuhati.', ready: 'Imaš sve', almost: 'Treba malo kupiti', all: 'Svi recepti', new: 'Novi',
    fAll: 'Sve', fFav: 'Favoriti', noFav: 'Još nema favorita.', fWhole: 'Cjelovita', fMine: 'Moji', wholeFull: 'Cjelovita biljna prehrana', filterLabel: 'Filtriraj recepte', mine: 'Moji',
    g: { beans: 'Grah i leća', berries: 'Bobice', fruit: 'Ostalo voće', cruciferous: 'Krstašice', greens: 'Zelenje', veg: 'Ostalo povrće', flax: 'Lan', nuts: 'Orašasti i sjemenke', herbs: 'Začini i bilje', grains: 'Cjelovite žitarice' },
    editCopy: 'Uredi kopiju', findIt: 'Traži', notFoundHead: 'Dodirni za pronalazak', fixing: 'Tražim: {{name}}', skip: 'Preskoči', none: 'Ovdje još nema recepata.',
    min: '{{count}} min', perServing: '{{kcal}} kcal · {{protein}} g proteina', perServingFull: 'Po porciji: {{kcal}} kcal · {{protein}} g proteina · {{carbs}} g ugljikohidrata · {{fat}} g masti',
    soonUse: 'Koristi {{names}}', missing: 'Nedostaje {{names}}', addToList: 'Na popis', addMissing: 'Na popis ({{count}})', allHome: 'Sve je kod kuće',
    ingredients: 'Sastojci', steps: 'Koraci', have: 'Imam', need: 'Treba', log: 'Zapiši u dnevnik', logged: '{{name}} zapisano', portions: 'Porcije', portionsLabel_one: '{{count}} porcija', portionsLabel_few: '{{count}} porcije', portionsLabel_other: '{{count}} porcija',
    open: 'Otvori {{name}}', edit: 'Uredi', remove: 'Ukloni', removed: '{{name}} uklonjeno', saved: '{{name}} spremljeno', servings_one: '{{count}} porcija', servings_few: '{{count}} porcije', servings_other: '{{count}} porcija',
    newTitle: 'Novi recept', editTitle: 'Uredi recept', name: 'Naziv', servingsLabel: 'Porcije', ingredientsLabel: 'Sastojci', addIng: 'Dodaj sastojak', search: 'Traži namirnice', grams: 'Grami',
    removeIng: 'Ukloni {{name}}', paste: 'Zalijepi recept', pastePh: 'Zalijepi recept ovdje', pasteGo: 'Popuni', pasteNotFound: 'Nije pronađeno: {{names}}', stepsLabel: 'Koraci', stepsPh: 'Jedan korak po retku', save: 'Spremi', saveMore: 'Koraci i lijepljenje', less: 'Manje',
    noFood: 'Nema rezultata.', incomplete: 'Za neke namirnice nema podataka o kalorijama.',
  },
  dnaflag: {
    dairy: 'Sadrži mliječne proizvode', oxalate: 'Puno oksalata', fava: 'Sadrži bob', why: 'Zašto?',
    whyDairy: 'Tvoja DNK sugerira da ti mliječni proizvodi možda ne prijaju (gen za laktazu, LCT). Umjesto njih dobro funkcioniraju bezlaktozni ili fermentirani proizvodi, tofu i obogaćena biljna mlijeka.',
    whyOxalate: 'Tvoja DNK sugerira oprez s namirnicama bogatima oksalatima poput špinata i blitve (CASR, CLDN14). Rikola i kelj su dobra zamjena, a pij malo više vode.',
    whyFava: 'Tvoja DNK sugerira izbjegavanje boba (G6PD).',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
