import i18n from '../../i18n';

/** Phase tips of the other tabs (cycle.tab.<tab>.<phase>.text|why), EN + HR (informal "ti"), and the Cycle patterns card (cycle.patterns). */
const en = {
  cycle: {
    tab: {
      nutrition: {
        menstrual: { text: 'Lentils, tofu, pumpkin seeds or spinach are good picks now. Add something with vitamin C, like peppers or citrus.', why: 'Bleeding loses some iron, and vitamin C helps your body absorb iron from plants. Tea and coffee with the meal can lower it. Studies of vegetarian diets show lower iron stores, and monthly losses are a big part of that.' },
        luteal: { text: 'Hungrier before your period? Regular meals with protein and fibre keep your energy steady.', why: 'Fibre helps steady energy and digestion, and EFSA suggests 25 g a day. The link to this phase specifically is weak, so treat it as a gentle idea.' },
      },
      fitness: {
        menstrual: { text: 'Train as you feel. Gentle movement is fine, and so is rest.', why: 'Studies find at most small, inconsistent differences in performance across the cycle, so there is no need for a fixed plan. Your own energy and sleep are a better guide.' },
        follicular: { text: 'Energy often feels good now, a nice window for a harder session if you feel up for it.', why: 'Research finds no reliable difference in strength or training gains between phases, and it is low quality. You can train hard in any phase when you feel good.' },
        ovulatory: { text: 'You may feel strong now. Warm up well, then go for it if you feel good.', why: 'Research finds no reliable difference in strength or training gains between phases, and it is low quality. You can train hard in any phase when you feel good.' },
        luteal: { text: 'If energy dips towards the end, shorter or easier sessions are fine. Strength work still pays off.', why: 'Studies find at most small, inconsistent differences in performance across the cycle. Adjust on days of low energy, pain or poor sleep.' },
      },
      sleep: {
        luteal: { text: 'Lighter sleep before your period is common. Keep your bedtime regular and your room cool.', why: 'A regular sleep schedule is linked to better sleep in general. Many women report lighter sleep in the days before a period, but the research on it is limited.' },
      },
      skincare: {
        luteal: { text: 'Sleep can be lighter before your period. A calm evening routine, skincare included, is a nice way to settle.', why: 'In a small study, poor sleep went with slower skin-barrier recovery. It is early evidence, so take it as an optional nudge.' },
      },
    },
    headsUp: {
      nowMany: '{{subject}} often show up around now in your cycle.', nowOne: '{{subject}} often shows up around now in your cycle.',
      soonMany: '{{subject}} often start in the next day or two.', soonOne: '{{subject}} often starts in the next day or two.', ok: 'Got it',
      subject: { cramps: 'Cramps', headache: 'Headaches', 'tender-breasts': 'Tender breasts', cravings: 'Cravings', 'mood-swings': 'Mood swings', breakouts: 'Breakouts', bloating: 'Bloating', 'low-energy': 'Low energy', 'poor-sleep': 'Poor sleep' },
      plural: ['cramps', 'headache', 'tender-breasts', 'cravings', 'mood-swings', 'breakouts'],
      touch: { cravings: 'A snack with protein and fibre close by can help.', headache: 'Water and regular meals through the day can help.', bloating: 'Regular meals and a short walk can help.', 'low-energy': 'An easy day and a steady bedtime can help.', 'poor-sleep': 'A steady bedtime and a cool room can help.', 'mood-swings': 'A little time for yourself can help.' },
    },
    patterns: {
      title: 'Patterns in your cycle', sub: 'What tends to come back, so far.',
      strength: { weak: 'Weak pattern', moderate: 'Moderate pattern', clear: 'Clear pattern' },
      around: '{{symptom}} often around {{days}}', range: 'days {{from}}\u2060–\u2060{{to}}', single: 'day {{n}}',
      counts: 'In {{hits}} of {{cycles}} cycles',
      sleepName: '{{phase}} phase', longer: 'sleep about {{len}} longer', shorter: 'sleep about {{len}} shorter', better: 'sleep rated {{pts}} higher', worse: 'sleep rated {{pts}} lower', sleepCounts: '{{nIn}} nights in this phase, {{nOut}} in the others',
      why: 'Why?', whyText: 'This looks at the days you logged, cycle by cycle. A pattern only shows up when it came back in at least two of at least three cycles you tracked, and a small difference in sleep stays hidden. It is a pattern in your own data, not proof of a cause.',
    },
  },
};
const hr = {
  cycle: {
    tab: {
      nutrition: {
        menstrual: { text: 'Leća, tofu, sjemenke bundeve ili špinat sada su dobar izbor. Dodaj nešto s vitaminom C, poput paprike ili citrusa.', why: 'Krvarenjem se gubi malo željeza, a vitamin C pomaže tijelu da apsorbira željezo iz biljaka. Čaj i kava uz obrok mogu to smanjiti. Istraživanja vegetarijanskih prehrana pokazuju niže zalihe željeza, a mjesečni gubitak je velik dio toga.' },
        luteal: { text: 'Gladnija si prije menstruacije? Redoviti obroci s bjelančevinama i vlaknima drže energiju ujednačenom.', why: 'Vlakna pomažu ujednačenoj energiji i probavi, a EFSA preporučuje 25 g dnevno. Veza s ovom fazom je slaba, pa to shvati kao blagu ideju.' },
      },
      fitness: {
        menstrual: { text: 'Treniraj prema osjećaju. Lagano kretanje je u redu, a i odmor.', why: 'Istraživanja nalaze najviše male i nedosljedne razlike u izvedbi kroz ciklus, pa fiksni plan nije potreban. Tvoja energija i san bolji su vodič.' },
        follicular: { text: 'Energija se često dobro osjeća, lijep trenutak za zahtjevniji trening ako si spremna.', why: 'Istraživanja ne nalaze pouzdanu razliku u snazi ni napretku treninga među fazama, a kvaliteta im je niska. Možeš trenirati zahtjevno u svakoj fazi kad se dobro osjećaš.' },
        ovulatory: { text: 'Možda se osjećaš snažno. Dobro se zagrij pa kreni ako se dobro osjećaš.', why: 'Istraživanja ne nalaze pouzdanu razliku u snazi ni napretku treninga među fazama, a kvaliteta im je niska. Možeš trenirati zahtjevno u svakoj fazi kad se dobro osjećaš.' },
        luteal: { text: 'Ako energija pada pred kraj, kraći ili lakši treninzi su u redu. Trening snage i dalje se isplati.', why: 'Istraživanja nalaze najviše male i nedosljedne razlike u izvedbi kroz ciklus. Prilagodi se na dane slabe energije, boli ili lošeg sna.' },
      },
      sleep: {
        luteal: { text: 'Lakši san prije menstruacije je čest. Drži redovito vrijeme odlaska u krevet i hladnu sobu.', why: 'Redoviti raspored spavanja povezan je s boljim snom općenito. Mnoge žene prijavljuju lakši san u danima prije menstruacije, ali istraživanja o tome su ograničena.' },
      },
      skincare: {
        luteal: { text: 'San može biti lakši prije menstruacije. Mirna večernja rutina, uključujući njegu kože, lijep je način da se smiriš.', why: 'U jednom malom istraživanju loš san išao je uz sporiji oporavak kožne barijere. To su rani dokazi, pa to shvati kao neobavezan poticaj.' },
      },
    },
    headsUp: {
      nowMany: '{{subject}} se često javljaju otprilike u ovom dijelu tvog ciklusa.', nowOne: '{{subject}} se često javlja otprilike u ovom dijelu tvog ciklusa.',
      soonMany: '{{subject}} se često javljaju u idućih dan-dva.', soonOne: '{{subject}} se često javlja u idućih dan-dva.', ok: 'U redu',
      subject: { cramps: 'Grčevi', 'tender-breasts': 'Osjetljive grudi', 'mood-swings': 'Promjene raspoloženja', breakouts: 'Prištići', bloating: 'Nadutost', headache: 'Glavobolja', cravings: 'Žudnja za hranom', 'low-energy': 'Malo energije', 'poor-sleep': 'Loš san' },
      plural: ['cramps', 'tender-breasts', 'mood-swings', 'breakouts'],
      touch: { cravings: 'Užina s bjelančevinama i vlaknima pri ruci može pomoći.', headache: 'Voda i redoviti obroci kroz dan mogu pomoći.', bloating: 'Redoviti obroci i kratka šetnja mogu pomoći.', 'low-energy': 'Lagan dan i redovito vrijeme spavanja mogu pomoći.', 'poor-sleep': 'Redovito vrijeme spavanja i hladna soba mogu pomoći.', 'mood-swings': 'Malo vremena za sebe može pomoći.' },
    },
    patterns: {
      title: 'Obrasci u tvom ciklusu', sub: 'Što se obično ponavlja, zasad.',
      strength: { weak: 'Slab obrazac', moderate: 'Umjeren obrazac', clear: 'Jasan obrazac' },
      around: '{{symptom}} često oko {{days}}', range: '{{from}}.\u2060–\u2060{{to}}. dana', single: '{{n}}. dana',
      counts: 'U {{hits}} od {{cycles}} ciklusa',
      sleepName: '{{phase}} faza', longer: 'san oko {{len}} dulji', shorter: 'san oko {{len}} kraći', better: 'ocjena sna viša za {{pts}}', worse: 'ocjena sna niža za {{pts}}', sleepCounts: '{{nIn}} noći u ovoj fazi, {{nOut}} u ostalima',
      why: 'Zašto?', whyText: 'Ovo gleda dane koje si unijela, ciklus po ciklus. Obrazac se pokaže tek kad se ponovio u barem dva od barem tri praćena ciklusa, a mala razlika u snu ostaje skrivena. To je obrazac u tvojim podacima, a ne dokaz uzroka.',
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
