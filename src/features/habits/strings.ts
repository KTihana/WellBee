import i18n from '../../i18n';

/** Habits and context (Today card, sheet, Review patterns). */
const en = {
  habits: {
    title: 'Anything else today?', switch: 'Habits',
    kind: { cannabis: 'Cannabis', alcohol: 'Alcohol', caffeine: 'Coffee', painkiller: 'Painkiller', screens: 'Late screens', tag: 'Tag' },
    sub: {
      cannabis: { smoke: 'Smoke', vape: 'Vape', edible: 'Edible' },
      caffeine: { coffee: 'Coffee', tea: 'Tea', energy: 'Energy drink' },
      painkiller: { ibuprofen: 'Ibuprofen', paracetamol: 'Paracetamol', antihistamine: 'Antihistamine', other: 'Other' },
      tag: { travel: 'Travel', sick: 'Sick', party: 'Party', exam: 'Exam', nightShift: 'Night shift', other: 'Other' },
    },
    amount: { little: 'A little', usual: 'Usual', lot: 'A lot' },
    how: 'How', howMuch: 'How much', drinks: 'Drinks', dose: 'Dose', dosePh: 'For example, 400 mg', time: 'Time', what: 'What', day: 'Day', tags: 'Today was',
    entries: 'Today', another: 'Add another', save: 'Save', earlier: 'Earlier', none: 'Nothing earlier.',
    logged: '{{name}} logged', saved: 'Saved', removed: '{{name}} removed', remove: 'Remove', drinksN_one: '{{count}} drink', drinksN_other: '{{count}} drinks',
    preg: { alcohol: 'NHS: if you are pregnant or trying, it is recommended not to drink alcohol.', cannabis: 'NHS: cannabis in pregnancy could seriously affect the baby. Your midwife or GP can help, with no judgement.', source: 'NHS source' },
  },
  patterns: {
    title: 'Gentle patterns', note: 'Counts from your own days. It points the way and proves nothing.',
    when: { cannabis: 'After cannabis', alcohol: 'After alcohol', caffeineLate: 'After late caffeine', screens: 'After late screens', cold: 'After a cold shower', meditation: 'After meditating' },
    sleep: '{{when}} you slept {{a}} on average ({{na}} nights), compared with {{b}} ({{nb}} nights).',
    dreams: '{{when}} you remembered dreams {{ha}} of {{na}} times, compared with {{hb}} of {{nb}}.',
    lowMood: '{{when}} your mood was low or rough {{ha}} of {{na}} days, compared with {{hb}} of {{nb}}.',
    stressed: '{{when}} you felt very stressed {{ha}} of {{na}} days, compared with {{hb}} of {{nb}}.',
    pulse: '{{when}} your pulse averaged {{a}} bpm ({{na}} days), compared with {{b}} bpm ({{nb}} days).',
    symptoms: '{{when}} you logged {{a}} cycle symptoms a day on average ({{na}} days), compared with {{b}} ({{nb}} days).',
  },
};
const hr = {
  habits: {
    title: 'Još nešto danas?', switch: 'Navike',
    kind: { cannabis: 'Kanabis', alcohol: 'Alkohol', caffeine: 'Kava', painkiller: 'Lijek za bol', screens: 'Kasni ekrani', tag: 'Oznaka' },
    sub: {
      cannabis: { smoke: 'Pušenje', vape: 'Vape', edible: 'Jestivo' },
      caffeine: { coffee: 'Kava', tea: 'Čaj', energy: 'Energetsko piće' },
      painkiller: { ibuprofen: 'Ibuprofen', paracetamol: 'Paracetamol', antihistamine: 'Antihistaminik', other: 'Drugo' },
      tag: { travel: 'Putovanje', sick: 'Bolesna', party: 'Zabava', exam: 'Ispit', nightShift: 'Noćna smjena', other: 'Drugo' },
    },
    amount: { little: 'Malo', usual: 'Uobičajeno', lot: 'Puno' },
    how: 'Kako', howMuch: 'Koliko', drinks: 'Pića', dose: 'Doza', dosePh: 'Na primjer, 400 mg', time: 'Vrijeme', what: 'Što', day: 'Dan', tags: 'Danas je bilo',
    entries: 'Danas', another: 'Dodaj još jedno', save: 'Spremi', earlier: 'Ranije', none: 'Nema ranijih.',
    logged: '{{name}} zabilježeno', saved: 'Spremljeno', removed: '{{name}} uklonjeno', remove: 'Ukloni', drinksN_one: '{{count}} piće', drinksN_few: '{{count}} pića', drinksN_other: '{{count}} pića',
    preg: { alcohol: 'NHS: ako si trudna ili pokušavaš zatrudnjeti, preporučuje se ne piti alkohol.', cannabis: 'NHS: kanabis u trudnoći mogao bi ozbiljno utjecati na bebu. Primalja ili liječnik mogu pomoći, bez osuđivanja.', source: 'NHS izvor' },
  },
  patterns: {
    title: 'Blagi obrasci', note: 'Brojevi iz tvojih dana. Samo upućuje i ništa ne dokazuje.',
    when: { cannabis: 'Nakon kanabisa', alcohol: 'Nakon alkohola', caffeineLate: 'Nakon kasnog kofeina', screens: 'Nakon kasnih ekrana', cold: 'Nakon hladnog tuša', meditation: 'Nakon meditacije' },
    sleep: '{{when}} spavala si prosječno {{a}} ({{na}} noći), a inače {{b}} ({{nb}} noći).',
    dreams: '{{when}} zapamtila si snove {{ha}} od {{na}} puta, a inače {{hb}} od {{nb}}.',
    lowMood: '{{when}} raspoloženje ti je bilo slabo ili teško {{ha}} od {{na}} dana, a inače {{hb}} od {{nb}}.',
    stressed: '{{when}} bila si jako pod stresom {{ha}} od {{na}} dana, a inače {{hb}} od {{nb}}.',
    pulse: '{{when}} puls ti je bio prosječno {{a}} otk./min ({{na}} dana), a inače {{b}} otk./min ({{nb}} dana).',
    symptoms: '{{when}} bilježila si prosječno {{a}} simptoma ciklusa dnevno ({{na}} dana), a inače {{b}} ({{nb}} dana).',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
