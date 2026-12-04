import i18n from '../../i18n';

/** Macros (Daily calories > More > Macros) strings, EN + HR. */
const en = { macro: {
  row: 'Macros', title: 'Macros', back: 'Back',
  preset: { balanced: 'Balanced', higherProtein: 'Higher protein', lowerCarb: 'Lower carb', custom: 'Custom' },
  presetLabel: 'Macro preset',
  desc: {
    balanced: 'The usual healthy ranges. This is the default.',
    higherProtein: 'More protein, for building or keeping muscle.',
    lowerCarb: 'Fewer carbs, more fat.',
    custom: 'Your own protein, carbs and fat.',
  },
  unit: 'Show as', unitPct: '% of energy', unitG: 'grams',
  protein: 'Protein', carbs: 'Carbs', fat: 'Fat',
  forKcal: 'Targets for {{kcal}} kcal a day',
  sumPct: 'Adds up to {{sum}} %. It needs to be 100 %.', sumPctOk: 'Adds up to 100 %.',
  sumG: '{{kcal}} kcal from these, your goal is {{goal}} kcal',
  fatLow: 'Fat under 20 % of energy is lower than the usual healthy range. A dietitian can help if you want to stay there.',
  raised: 'Protein is kept at no less than 0.83 g per kg of your weight.',
  save: 'Save', backBalanced: 'Back to balanced', backDone: 'Back to balanced macros',
  why: 'Why?', source: 'Sources',
  whyText: {
    balanced: 'Balanced follows the EFSA reference intakes: carbohydrate 45 to 60 % and fat 20 to 35 % of energy, protein at least 0.83 g per kg of body weight.',
    higherProtein: 'Higher protein aims for 25 to 35 % of energy from protein, and at least 1.2 g per kg when your weight is known. Active people often do well with 1.4 to 2.0 g per kg (ISSN position stand). Carbs and fat share the rest, with fat staying in the EFSA range.',
    lowerCarb: 'Lower carb aims for 25 to 40 % of energy from carbohydrate, with fat making up more of the rest. Protein stays as in Balanced. The carb and fat shares are WellBee rules of thumb, not EFSA values.',
    custom: 'Custom uses your numbers as the middle of a band of 10 % either side. Protein is never set under the EFSA minimum of 0.83 g per kg. EFSA suggests fat is 20 to 35 % of energy.',
  },
  efsa: 'EFSA dietary reference values', issn: 'ISSN position stand on protein and exercise (2017)',
} };
const hr = { macro: {
  row: 'Makronutrijenti', title: 'Makronutrijenti', back: 'Natrag',
  preset: { balanced: 'Uravnoteženo', higherProtein: 'Više bjelančevina', lowerCarb: 'Manje ugljikohidrata', custom: 'Prilagođeno' },
  presetLabel: 'Postavka makronutrijenata',
  desc: {
    balanced: 'Uobičajeni zdravi rasponi. Ovo je zadano.',
    higherProtein: 'Više bjelančevina, za izgradnju ili očuvanje mišića.',
    lowerCarb: 'Manje ugljikohidrata, više masti.',
    custom: 'Tvoje vlastite bjelančevine, ugljikohidrati i masti.',
  },
  unit: 'Prikaži kao', unitPct: '% energije', unitG: 'grami',
  protein: 'Bjelančevine', carbs: 'Ugljikohidrati', fat: 'Masti',
  forKcal: 'Ciljevi za {{kcal}} kcal dnevno',
  sumPct: 'Zbroj je {{sum}} %. Treba biti 100 %.', sumPctOk: 'Zbroj je 100 %.',
  sumG: '{{kcal}} kcal iz ovoga, tvoj cilj je {{goal}} kcal',
  fatLow: 'Masti ispod 20 % energije su niže od uobičajenog zdravog raspona. Nutricionistica ti može pomoći ako želiš ostati tako.',
  raised: 'Bjelančevine ostaju na najmanje 0,83 g po kg tvoje težine.',
  save: 'Spremi', backBalanced: 'Vrati na uravnoteženo', backDone: 'Vraćeno na uravnotežene makronutrijente',
  why: 'Zašto?', source: 'Izvori',
  whyText: {
    balanced: 'Uravnoteženo prati EFSA referentne unose: ugljikohidrati 45 do 60 % i masti 20 do 35 % energije, bjelančevine najmanje 0,83 g po kg tjelesne težine.',
    higherProtein: 'Više bjelančevina cilja 25 do 35 % energije iz bjelančevina, a kad je poznata tvoja težina, najmanje 1,2 g po kg. Aktivnim osobama često odgovara 1,4 do 2,0 g po kg (ISSN stajalište). Ugljikohidrati i masti dijele ostatak, a masti ostaju unutar EFSA raspona.',
    lowerCarb: 'Manje ugljikohidrata cilja 25 do 40 % energije iz ugljikohidrata, a masti čine veći dio ostatka. Bjelančevine ostaju kao u uravnoteženoj postavci. Udjeli ugljikohidrata i masti su WellBeeova okvirna pravila, ne EFSA vrijednosti.',
    custom: 'Prilagođeno uzima tvoje brojeve kao sredinu raspona od 10 % na svaku stranu. Bjelančevine se nikad ne postavljaju ispod EFSA minimuma od 0,83 g po kg. EFSA preporučuje da masti čine 20 do 35 % energije.',
  },
  efsa: 'EFSA dijetetske referentne vrijednosti', issn: 'ISSN stajalište o bjelančevinama i vježbanju (2017.)',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
