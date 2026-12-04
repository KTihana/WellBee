import i18n from '../../i18n';

/** Fat-loss rate line, vegetarian nutrient focus, own foods, partial data and recipes/shopping strings (EN + HR). */
const en = { rec: { showAll: 'Show all {{count}}', showFewer: 'Show fewer' }, food: {
  rate: {
    line: 'Weight trend: {{rate}} kg a week', steady: 'Weight trend: steady', fast: 'Coming down a little fast. A bit more food can help.', stalled: 'Steady for 3 weeks. A bit less food could help.',
    up: 'Goal +{{n}} kcal', down: 'Goal −{{n}} kcal', set: 'Daily goal is now {{kcal}} kcal',
  },
  whyProteinGoal: 'Protein: 1.2 to 1.6 g per kg of your latest weight, aiming for the middle. This is the range sports-nutrition research uses when you eat a little less or train for strength (ISSN position stand 2017; Helms et al. 2014, protein in a deficit). The EU minimum for most adults is 0.83 g per kg.',
  nutrientsNote: 'Totals use only what is known. \u2013 means no food had data, never zero.',
  partialNote: '+ partial data: some foods have no value for this, so the real amount is likely higher.', atLeast: 'at least {{n}}',
  veg: {
    title: 'For vegetarians',
    fe: 'Iron: {{amount}} mg, 1.8 times the usual 8-18 mg, because plant iron is absorbed less (NIH Office of Dietary Supplements). Pulses, tofu, oats, seeds and leafy greens with a vitamin C food. Tea and coffee at meals lower it.',
    b12: 'B12: dairy and eggs give some, but intake is often low. Fortified foods or a supplement are the reliable way (EFSA 4 µg; check with your doctor).',
    zn: 'Zinc: {{amount}} mg, about 50 % above the usual because phytates bind it (IOM 2001). Pulses, seeds, nuts, cheese and wholegrains; soaking and sprouting help.',
    ala: 'Omega-3 (ALA): about 1.1 g a day (NIH adequate intake for women). Flax, chia, hemp and walnuts. The body converts only a little to DHA, so ask about an algae supplement.',
    ca: 'Calcium: {{amount}} mg. Dairy, fortified plant drinks, tofu set with calcium, and sesame. Oxalate in spinach holds most of its calcium back.',
  },
  nutrient: { ala: 'Omega-3 (ALA)' },
  own: { basis: 'Amounts are', portion: 'Per portion', per100: 'Per 100 g', portionG: 'Portion size (g)', cta: 'Add "{{name}}" yourself', ctaNoName: 'Add it yourself' },
  ownTitle: 'Add your own food',
} };
const hr = { rec: { showAll: 'Prikaži sve ({{count}})', showFewer: 'Prikaži manje' }, food: {
  rate: {
    line: 'Trend težine: {{rate}} kg tjedno', steady: 'Trend težine: stabilan', fast: 'Težina pada malo brzo. Malo više hrane može pomoći.', stalled: 'Tri tjedna bez promjene. Malo manje hrane moglo bi pomoći.',
    up: 'Cilj +{{n}} kcal', down: 'Cilj −{{n}} kcal', set: 'Dnevni cilj je sada {{kcal}} kcal',
  },
  whyProteinGoal: 'Bjelančevine: 1,2 do 1,6 g po kg tvoje zadnje težine, ciljamo na sredinu. To je raspon koji sportska prehrambena istraživanja koriste kad jedeš malo manje ili treniraš snagu (ISSN, stav iz 2017.; Helms i sur. 2014., bjelančevine u deficitu). EU minimum za većinu odraslih je 0,83 g po kg.',
  nutrientsNote: 'Zbrojevi koriste samo poznate vrijednosti. \u2013 znači da nijedna namirnica nema podatak, nikad nula.',
  partialNote: '+ djelomični podaci: za neke namirnice nema vrijednosti, pa je stvarna količina vjerojatno veća.', atLeast: 'barem {{n}}',
  veg: {
    title: 'Za vegetarijanke',
    fe: 'Željezo: {{amount}} mg, 1,8 puta uobičajenih 8-18 mg jer se biljno željezo slabije upija (NIH). Mahunarke, tofu, zob, sjemenke i lisnato povrće uz hranu s vitaminom C. Čaj i kava uz obrok ga smanjuju.',
    b12: 'B12: mliječni proizvodi i jaja daju nešto, ali unos je često nizak. Obogaćena hrana ili dodatak su pouzdan način (EFSA 4 µg; provjeri s liječnikom).',
    zn: 'Cink: {{amount}} mg, oko 50 % više od uobičajenog jer ga fitati vežu (IOM 2001.). Mahunarke, sjemenke, orašasti plodovi, sir i cjelovite žitarice; močenje i klijanje pomažu.',
    ala: 'Omega-3 (ALA): oko 1,1 g na dan (NIH, dovoljan unos za žene). Lan, chia, konoplja i orasi. Tijelo ga samo malo pretvara u DHA pa pitaj za dodatak od algi.',
    ca: 'Kalcij: {{amount}} mg. Mliječni proizvodi, obogaćena biljna pića, tofu s kalcijem i sezam. Oksalat u špinatu zadržava većinu njegova kalcija.',
  },
  nutrient: { ala: 'Omega-3 (ALA)' },
  own: { basis: 'Količine su', portion: 'Po porciji', per100: 'Na 100 g', portionG: 'Veličina porcije (g)', cta: 'Dodaj "{{name}}" ručno', ctaNoName: 'Dodaj ručno' },
  ownTitle: 'Dodaj vlastitu namirnicu',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
