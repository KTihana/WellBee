import i18n from '../../i18n';

/** Sleep page strings (EN + HR). The Today check-in strings stay in features/today/strings.ts. */
const en = {
  sleep: {
    caffeineHint: 'After your {{time}} caffeine cutoff, might affect tonight\'s sleep.',
    lastNight: 'Last night', thatNight: 'That night', hm: '{{h}} h {{m}} min', h: '{{h}} h', min: '{{m}} min', hShort: '{{h}} h {{m}}',
    nothing: 'Nothing logged for this night', howSlept: 'How did you sleep?',
    addTimes: 'Add bed and wake times', usually: 'You usually sleep {{bed}} to {{wake}}', times: '{{bed}} to {{wake}}', edit: 'Edit this night', quality: 'Sleep quality',
    wakeUps_one: '{{count}} wake-up', wakeUps_other: '{{count}} wake-ups', rested: 'Rested', notRested: 'Not rested',
    more: 'More', less: 'Less', allOptional: 'Everything here is optional.',
    editTitle: 'Your night', newTitle: 'Log a night', editNight: 'Edit night', save: 'Save', remove: 'Remove this night', saved: 'Night saved', removed: 'Night removed', updated: 'Night updated',
    bed: 'Bed', wake: 'Woke up', bedShort: 'Bed', wakeShort: 'Woke up', nightLast: 'Last night ({{from}} → {{to}})', nightOf: 'Night {{from}} → {{to}}', sameTime: 'Bed and wake are the same time', wakeUpsLabel: 'Woke up in the night', restedLabel: 'Do you feel rested?', yes: 'Yes', no: 'No', less1: 'Fewer', more1: 'More',
    disturbed: 'Anything disturb it?', lengthIs: 'About {{len}}',
    dist: { heat: 'Heat', noise: 'Noise', bathroom: 'Bathroom', flushes: 'Flushes', cramps: 'Cramps', screens: 'Screens', alcohol: 'Alcohol', other: 'Other' },
    nap: { add: 'Add nap', title: 'Add a nap', start: 'Started at', length: 'How long?', save: 'Save nap', saved: 'Nap saved', removed: 'Nap removed', list: 'Naps', len: '{{min}} min', separate: 'Naps are counted apart from your night.', total: 'Naps today: {{len}}', now: 'Now' },
    week: { title: 'Last 7 nights', goal: 'Goal {{len}}', goalLabel: 'Sleep goal', goalLess: 'Shorter goal', goalMore: 'Longer goal', average: 'average', big: '{{h}} h {{m}} m', logged: '{{n}} of 7 nights logged', under: '{{len}} under goal', over: '{{len}} over goal', bestShort: 'Best night: {{best}}, {{bh}} h. Shortest: {{short}}, {{sh}} h.', bar: '{{day}}: {{len}}, {{q}}', barQ: '{{day}}: {{q}}, no times', barNone: '{{day}}: not logged', noTimes: 'no times' },
    stats: {
      title: 'Rest and rhythm', debt: 'Sleep debt', regular: 'Regularity',
      debtNone: 'Caught up', debtValue: '{{len}}', debtSub: 'under your {{len}} goal, over {{n}} logged nights', debtNoData: 'Add times to a few nights to see this.',
      regVal: '{{within}} of {{n}} nights', regSub: 'within {{min}} min of your usual', regNoData: 'Add bed and wake times for 3 nights to see this.',
      why: 'Why?', hideWhy: 'Hide',
      debtWhy: 'Sleep debt is how far under your goal you slept over the last 7 nights, counting only nights with times. A longer night pays some of it back. Naps are not counted. It is a gentle guide, not a score.',
      regWhy: 'A steady bed and wake time helps sleep. House rule: within {{min}} min of your usual. This counts the nights that stayed inside it.',
      goalNote: 'Goal: {{len}}.',
    },
    win: {
      title: 'Recommended sleep window',
      weak: 'Weak evidence',
      caffeine: 'Last caffeine', lastMeal: 'Last meal', windDown: 'Wind down', lightsOut: 'Lights out', wake: 'Wake up', why: 'Why?', hBefore: '{{h}} h before bed',
      src: {
        usual: 'Your usual time: the middle of your last {{n}} logged nights.', profile: 'Your bed and wake times from your profile.',
        house: 'House rule: no caffeine within {{h}} h of bedtime (a WellBee choice).',
        windDown: 'WellBee default: {{min}} min before lights out.', lastMeal: 'WellBee default: {{h}} h before lights out.',
        dna: { caffeine: 'Your DNA suggests an earlier caffeine cutoff.', lastMeal: 'Your DNA suggests an earlier last meal.' },
        chronoLater: 'Your DNA hints at an evening type, so this is {{min}} min later.', chronoEarlier: 'Your DNA hints at a morning type, so this is {{min}} min earlier.', chronoFaded: 'Your own nights set this now.', cycle: 'Adjusted for your cycle phase.',
        lights: 'Your bedtime.', wake: 'Your wake time.',
      },
      hoursBefore: '{{h}} h before bed',
    },
    wd: {
      title: 'Evening wind-down', suggestion: 'Suggested', name: 'Wind-down', at: 'Around {{time}}, every day', steps: 'Steps', use: 'Add to calendar', on: 'On calendar', onAt: '{{time}}, every day', breathe: 'Breathe now',
      lights: 'Dim the lights and put screens away', skincare: 'Evening skincare', supplements: 'Evening supplements', breathing: 'Breathe slowly for 3 minutes',
    },
    dream: { title: 'Dream diary', last: 'Last night\'s dream', none: 'No dream noted for this night', add: 'Add dream', addTitle: 'Add a dream', lucid: 'Lucid', vividTag: 'Vivid', vivid: 'Vivid {{n}} of 5', removed: 'Dream removed', removeAria: 'Remove this dream' },
    dreamFields: { text: 'What did you dream?', ph: 'A few words are enough', lucid: 'Lucid dream', more: 'More', less: 'Less', vividness: 'How vivid was it?', save: 'Save dream', saved: 'Dream saved' },
    details: { save: 'Save details', saved: 'Sleep details saved' },
  },
};
const hr = {
  sleep: {
    caffeineHint: 'Nakon tvog kofeinskog roka u {{time}}, mogao bi utjecati na večerašnji san.',
    lastNight: 'Prošla noć', thatNight: 'Ta noć', hm: '{{h}} h {{m}} min', h: '{{h}} h', min: '{{m}} min', hShort: '{{h}} h {{m}}',
    nothing: 'Za ovu noć nema unosa', howSlept: 'Kako si spavala?',
    addTimes: 'Dodaj vrijeme odlaska u krevet i buđenja', usually: 'Obično spavaš od {{bed}} do {{wake}}', times: '{{bed}} do {{wake}}', edit: 'Uredi ovu noć', quality: 'Kvaliteta sna',
    wakeUps_one: '{{count}} buđenje', wakeUps_few: '{{count}} buđenja', wakeUps_other: '{{count}} buđenja', rested: 'Odmorna', notRested: 'Neodmorna',
    more: 'Više', less: 'Manje', allOptional: 'Sve je ovdje neobavezno.',
    editTitle: 'Tvoja noć', newTitle: 'Unesi noć', editNight: 'Uredi noć', save: 'Spremi', remove: 'Ukloni ovu noć', saved: 'Noć spremljena', removed: 'Noć uklonjena', updated: 'Noć promijenjena',
    bed: 'Odlazak u krevet', wake: 'Buđenje', bedShort: 'Krevet', wakeShort: 'Buđenje', nightLast: 'Prošla noć ({{from}} → {{to}})', nightOf: 'Noć {{from}} → {{to}}', sameTime: 'Odlazak u krevet i buđenje su u isto vrijeme', wakeUpsLabel: 'Buđenja tijekom noći', restedLabel: 'Osjećaš li se odmorno?', yes: 'Da', no: 'Ne', less1: 'Manje', more1: 'Više',
    disturbed: 'Je li nešto smetalo?', lengthIs: 'Oko {{len}}',
    dist: { heat: 'Vrućina', noise: 'Buka', bathroom: 'WC', flushes: 'Valovi vrućine', cramps: 'Grčevi', screens: 'Ekrani', alcohol: 'Alkohol', other: 'Drugo' },
    nap: { add: 'Dodaj drijemanje', title: 'Dodaj drijemanje', start: 'Počelo u', length: 'Koliko dugo?', save: 'Spremi drijemanje', saved: 'Drijemanje spremljeno', removed: 'Drijemanje uklonjeno', list: 'Drijemanja', len: '{{min}} min', separate: 'Drijemanja se broje odvojeno od noći.', total: 'Drijemanja danas: {{len}}', now: 'Sada' },
    week: { title: 'Zadnjih 7 noći', goal: 'Cilj {{len}}', goalLabel: 'Cilj spavanja', goalLess: 'Kraći cilj', goalMore: 'Duži cilj', average: 'prosjek', big: '{{h}} h {{m}} min', logged: '{{n}} od 7 noći uneseno', under: '{{len}} ispod cilja', over: '{{len}} iznad cilja', bestShort: 'Najbolja noć: {{best}}, {{bh}} h. Najkraća: {{short}}, {{sh}} h.', bar: '{{day}}: {{len}}, {{q}}', barQ: '{{day}}: {{q}}, bez vremena', barNone: '{{day}}: nema unosa', noTimes: 'bez vremena' },
    stats: {
      title: 'Odmor i ritam', debt: 'Manjak sna', regular: 'Redovitost',
      debtNone: 'Sve nadoknađeno', debtValue: '{{len}}', debtSub: 'manje od cilja od {{len}}, kroz {{n}} unesenih noći', debtNoData: 'Dodaj vremena na nekoliko noći da vidiš ovo.',
      regVal: '{{within}} od {{n}} noći', regSub: 'unutar {{min}} min od tvog uobičajenog', regNoData: 'Dodaj vremena za 3 noći da vidiš ovo.',
      why: 'Zašto?', hideWhy: 'Sakrij',
      debtWhy: 'Manjak sna je koliko si spavala manje od cilja u zadnjih 7 noći, računaju se samo noći s vremenima. Duža noć dio nadoknađuje. Drijemanja se ne računaju. To je blagi vodič, ne ocjena.',
      regWhy: 'Ujednačeno vrijeme odlaska u krevet i buđenja pomaže snu. Kućno pravilo: unutar {{min}} min od tvog uobičajenog. Ovdje se broje noći koje su ostale unutar toga.',
      goalNote: 'Cilj: {{len}}.',
    },
    win: {
      title: 'Preporučeni raspored spavanja',
      weak: 'Slab dokaz',
      caffeine: 'Zadnja kofeinska', lastMeal: 'Zadnji obrok', windDown: 'Smirivanje', lightsOut: 'Gašenje svjetla', wake: 'Buđenje', why: 'Zašto?', hBefore: '{{h}} h prije spavanja',
      src: {
        usual: 'Tvoje uobičajeno vrijeme: sredina zadnjih {{n}} unesenih noći.', profile: 'Tvoja vremena odlaska u krevet i buđenja iz profila.',
        house: 'Kućno pravilo: bez kofeina {{h}} h prije spavanja (WellBee izbor).',
        windDown: 'WellBee zadano: {{min}} min prije gašenja svjetla.', lastMeal: 'WellBee zadano: {{h}} h prije gašenja svjetla.',
        dna: { caffeine: 'Tvoja DNK sugerira raniji rok za kofein.', lastMeal: 'Tvoja DNK sugerira raniji zadnji obrok.' },
        chronoLater: 'Tvoja DNK upućuje na večernji tip, pa je ovo {{min}} min kasnije.', chronoEarlier: 'Tvoja DNK upućuje na jutarnji tip, pa je ovo {{min}} min ranije.', chronoFaded: 'Sada ovo određuju tvoje noći.', cycle: 'Prilagođeno fazi ciklusa.',
        lights: 'Tvoje vrijeme spavanja.', wake: 'Tvoje vrijeme buđenja.',
      },
      hoursBefore: '{{h}} h prije spavanja',
    },
    wd: {
      title: 'Večernje smirivanje', suggestion: 'Prijedlog', name: 'Smirivanje', at: 'Oko {{time}}, svaki dan', steps: 'Koraci', use: 'Dodaj u kalendar', on: 'U kalendaru', onAt: '{{time}}, svaki dan', breathe: 'Diši sada',
      lights: 'Priguši svjetla i odloži ekrane', skincare: 'Večernja njega kože', supplements: 'Večernji dodaci', breathing: 'Diši polako 3 minute',
    },
    dream: { title: 'Dnevnik snova', last: 'San prošle noći', none: 'Za ovu noć nema zabilježenog sna', add: 'Dodaj san', addTitle: 'Dodaj san', lucid: 'Lucidan', vividTag: 'Živ', vivid: 'Živost {{n}} od 5', removed: 'San uklonjen', removeAria: 'Ukloni ovaj san' },
    dreamFields: { text: 'Što si sanjala?', ph: 'Dovoljno je nekoliko riječi', lucid: 'Lucidan san', more: 'Više', less: 'Manje', vividness: 'Koliko je bio živ?', save: 'Spremi san', saved: 'San spremljen' },
    details: { save: 'Spremi detalje', saved: 'Detalji sna spremljeni' },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
