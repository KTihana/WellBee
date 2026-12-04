import i18n from '../../i18n';

/** Cycle strings (EN + HR, informal "ti"). The phase names (cycle.menstrual ...) live in the global resources. */
const en = {
  cycle: {
    dayN: 'Day {{n}}', dayWord: 'Day',
    phaseLong: { menstrual: 'Period', follicular: 'Follicular phase', ovulatory: 'Ovulation', luteal: 'Luteal phase' },
    status: {
      upcoming_one: 'Period in about {{count}} day', upcoming_other: 'Period in about {{count}} days', tomorrow: 'Period tomorrow', today: 'Period expected today',
      late_one: 'Period is {{count}} day late', late_other: 'Period is {{count}} days late', on: 'Day {{n}} of your period', around: 'Around {{date}}',
    },
    started: 'Period started', ended: 'Period ended', earlier: 'It started earlier', addLast: 'Add last period', lastQ: 'When did your last period start?', startDate: 'Start date',
    legend: { period: 'Period', fertile: 'Fertile window', expected: 'Expected period', ovulation: 'Ovulation' },
    key: { period: 'days you logged', expected: 'predicted from your cycles', fertile: 'days pregnancy is possible', ovulation: 'estimated egg release', tint: 'day colour' },
    estimate: 'Estimates only, not for contraception.',
    thisPhase: 'This phase', why: 'Why?', yourDna: 'Your DNA', earlyEvidence: 'Early evidence',
    kind: { food: 'Food', training: 'Training', sleep: 'Sleep' },
    strip: 'Around today', day: 'day {{n}}',
    toast: { started: 'Period started', ended: 'Period ended', removed: 'Period removed' },
    log: { details: 'Log details', title: 'Your period today', flow: 'Flow', cramps: 'Cramps', colour: 'Colour', symptoms: 'Symptoms', startedHere: 'Period started this day', endedHere: 'Period ended this day', removeHere: 'Remove this period', logged: 'Logged' },
    flow: { 1: 'Light', 2: 'Medium', 3: 'Heavy', 4: 'Very heavy' },
    flowAnswer: { none: 'None', spot: 'Spotting', light: 'Light', medium: 'Medium', heavy: 'Heavy' },
    cramps: { none: 'None', mild: 'Mild', moderate: 'Moderate', strong: 'Strong', severe: 'Severe' },
    colour: { pink: 'Pink', bright: 'Bright red', dark: 'Dark red', brown: 'Brown', grey: 'Grey / other' },
    question: { title: 'How is your period today?' },
    symptom: {
      cramps: 'Cramps', bloating: 'Bloating', headache: 'Headache', 'tender-breasts': 'Tender breasts', cravings: 'Cravings', 'low-energy': 'Low energy',
      'mood-swings': 'Mood swings', breakouts: 'Breakouts', 'poor-sleep': 'Poor sleep',
    },
    prompt: { title: 'Period started today?', yes: 'Yes', no: 'Not yet' },
    editPeriod: 'Edit period', overlay: 'Period',
    phases: {
      title: 'The 4 phases', days: 'day {{from}}–{{to}}', day: 'day {{n}}', here: 'You are here',
      menstrual: 'Your period. Energy can dip.',
      follicular: 'Energy often rises as your body gets ready to ovulate.',
      ovulatory: 'An egg is released, around your most fertile days. Many feel their best.',
      luteal: 'Progesterone is higher. Tiredness, cravings and a low mood are common before your period.',
    },
    flags: {
      title: 'Worth a look', source: 'Source', openLabs: 'Open Labs',
      irregular: {
        spread: { title: 'Your cycles vary quite a bit', text: 'Your last cycles were between {{min}} and {{max}} days long.' },
        short: { title: 'Your cycles are on the short side', text: 'Your last cycles were between {{min}} and {{max}} days long.' },
        long: { title: 'Your cycles are on the long side', text: 'Your last cycles were between {{min}} and {{max}} days long.' },
        why: 'Cycles of 24 to 38 days, within a few days of each other, are typical. Stress, sleep, weight changes and hormones can all shift them. If it carries on, mention it at your next check-up.',
      },
      missed: {
        title: 'Your period is late', text: 'It has been {{n}} days since your last period started. This is often stress or a change in routine. If it keeps going, mention it to your doctor.',
        why: 'A missed period has many possible causes: pregnancy, stress, big changes in weight or training, thyroid or PCOS. If it carries on, it is worth talking to your doctor.',
      },
      heavy: {
        title: 'Your periods look heavy',
        flow: 'Heavy bleeding can lower your iron. A ferritin blood test is a good idea.',
        length: 'Your last long period lasted {{n}} days. Long, heavy periods can lower your iron. A ferritin blood test is a good idea.',
        why: 'Bleeding loses iron, and heavy or long periods lose more. Ferritin shows your iron stores and is a simple blood test. If it is low, your doctor can say what to do.',
      },
      pain: {
        title: 'Your periods look painful', text: 'Cramps on most period days, together with heavy bleeding, are worth mentioning to your doctor.',
        why: 'Pain that comes back every period, with heavy bleeding, sometimes has a treatable cause such as endometriosis or fibroids. Your doctor can check.',
      },
    },
    tips: {
      menstrual: {
        food: { short: 'Iron-rich foods with vitamin C', text: 'Add iron-rich foods like lentils, tofu, pumpkin seeds or spinach, with something rich in vitamin C.', why: 'Bleeding loses some iron, and the EFSA reference intake for women before menopause is 16 mg a day. Vitamin C helps your body absorb iron from plants; tea and coffee with the meal can lower it.' },
        training: { short: 'Train as you feel', text: 'Train as you feel. Gentle movement like walking or yoga can ease cramps, and rest is fine too.', why: 'Exercise reduced period pain in several small trials. Studies of performance across the cycle are mixed and the differences are small, so there is no need to change your plan unless you want to.' },
        sleep: { short: 'Heat before bed for cramps', text: 'A warm shower or a heat pack before bed can help if cramps keep you up.', why: 'Heat is a simple, low-risk way to ease cramps, and period pain is one common reason for lighter sleep at this time. Keep your usual bed and wake times.' },
      },
      follicular: {
        food: { short: 'Regular, varied meals', text: 'Keep meals regular, with plenty of vegetables, protein and whole grains. Nothing special is needed.', why: 'The general healthy-eating guidance from EFSA and WHO applies in every phase. There is no good evidence that this phase needs a different diet.' },
        training: { short: 'Push a little if you feel up for it', text: 'A good time to push a little if you feel up for it. Do what you enjoy.', why: 'Some studies see slightly better strength gains when training is focused on this phase, but the research is early and the differences are small. Listening to your energy is just as good a guide.' },
        sleep: { short: 'Keep bed and wake times regular', text: 'Sleep is often at its steadiest now. Keep your bed and wake times regular.', why: 'Some small studies find sleep a little more efficient before ovulation than after it. Differences between women are large.' },
      },
      ovulatory: {
        food: { short: 'Fibre and fluids', text: 'Keep up the fibre and fluids. They help digestion and steady energy.', why: 'Fibre (25 g a day) and enough fluid are general EFSA recommendations. Ovulation does not change them.' },
        training: { short: 'Harder sessions, warm up well', text: 'Good for harder sessions if you feel strong. Warm up well: some research links ovulation with looser joints.', why: 'Hormone levels peak around ovulation. Some studies link this time with more knee ligament injuries, but the results are mixed. A longer warm-up is a cheap, safe precaution.' },
        sleep: { short: 'A cooler room helps', text: 'Your body temperature starts to rise now. A cooler room helps you sleep.', why: 'Body temperature goes up by about 0.3 to 0.5 °C after ovulation and stays up until your period. A cooler bedroom (around 18 °C) is a general tip for better sleep.' },
      },
      luteal: {
        food: { short: 'Regular meals for steady energy', text: 'A bigger appetite and cravings are normal. Regular meals with protein, fibre and slow carbs keep energy steady.', why: 'Studies find people eat a little more in the luteal phase, and the body uses a bit more energy. Regular meals and fibre help keep blood sugar steady.' },
        training: { short: 'Easier sessions are fine', text: 'If energy dips towards the end, shorter or easier sessions are fine. Strength training still works.', why: 'Studies of performance across the cycle show only small, inconsistent differences. Many women feel more tired before their period, so adjusting to how you feel is reasonable.' },
        sleep: { short: 'Regular bedtime, cool room', text: 'Lighter sleep before your period is common. A regular bedtime and a cool room help.', why: 'Many women report poorer sleep in the days before a period, and a higher body temperature is one likely reason. It usually settles once the period starts.' },
      },
    },
  },
};
const hr = {
  cycle: {
    dayN: '{{n}}. dan', dayWord: 'Dan',
    phaseLong: { menstrual: 'Menstruacija', follicular: 'Folikularna faza', ovulatory: 'Ovulacija', luteal: 'Lutealna faza' },
    status: {
      upcoming_one: 'Menstruacija za ~{{count}} dan', upcoming_few: 'Menstruacija za ~{{count}} dana', upcoming_other: 'Menstruacija za ~{{count}} dana',
      tomorrow: 'Menstruacija sutra', today: 'Menstruacija se očekuje danas',
      late_one: 'Menstruacija kasni {{count}} dan', late_few: 'Menstruacija kasni {{count}} dana', late_other: 'Menstruacija kasni {{count}} dana',
      on: '{{n}}. dan menstruacije', around: 'Oko {{date}}',
    },
    started: 'Menstruacija je počela', ended: 'Menstruacija je završila', earlier: 'Počela je ranije', addLast: 'Dodaj zadnju menstruaciju', lastQ: 'Kada ti je počela zadnja menstruacija?', startDate: 'Datum početka',
    legend: { period: 'Menstruacija', fertile: 'Plodni dani', expected: 'Očekivana menstruacija', ovulation: 'Ovulacija' },
    key: { period: 'dani koje si zabilježila', expected: 'predviđeno iz tvojih ciklusa', fertile: 'dani kad je trudnoća moguća', ovulation: 'procijenjeno oslobađanje jajne stanice', tint: 'boja dana' },
    estimate: 'Samo procjena, nije za kontracepciju.',
    thisPhase: 'Ova faza', why: 'Zašto?', yourDna: 'Tvoj DNK', earlyEvidence: 'Rani dokazi',
    kind: { food: 'Prehrana', training: 'Trening', sleep: 'San' },
    strip: 'Oko danas', day: '{{n}}. dan',
    toast: { started: 'Menstruacija počela', ended: 'Menstruacija završila', removed: 'Menstruacija uklonjena' },
    log: { details: 'Zapiši detalje', title: 'Tvoja menstruacija danas', flow: 'Krvarenje', cramps: 'Grčevi', colour: 'Boja', symptoms: 'Simptomi', startedHere: 'Menstruacija je počela ovaj dan', endedHere: 'Menstruacija je završila ovaj dan', removeHere: 'Ukloni ovu menstruaciju', logged: 'Zabilježeno' },
    flow: { 1: 'Lagano', 2: 'Srednje', 3: 'Jako', 4: 'Vrlo jako' },
    flowAnswer: { none: 'Nema', spot: 'Mrljanje', light: 'Lagano', medium: 'Srednje', heavy: 'Jako' },
    cramps: { none: 'Nema', mild: 'Blagi', moderate: 'Umjereni', strong: 'Jaki', severe: 'Vrlo jaki' },
    colour: { pink: 'Ružičasta', bright: 'Svijetlo\u00ADcrvena', dark: 'Tamno\u00ADcrvena', brown: 'Smeđa', grey: 'Siva / druga' },
    question: { title: 'Kako je danas s menstruacijom?' },
    symptom: {
      cramps: 'Grčevi', bloating: 'Nadutost', headache: 'Glavobolja', 'tender-breasts': 'Osjetljive grudi', cravings: 'Žudnja za hranom', 'low-energy': 'Malo energije',
      'mood-swings': 'Promjene raspoloženja', breakouts: 'Prištići', 'poor-sleep': 'Loš san',
    },
    prompt: { title: 'Je li ti danas počela menstruacija?', yes: 'Da', no: 'Još ne' },
    editPeriod: 'Uredi menstruaciju', overlay: 'Menstruacija',
    phases: {
      title: 'Četiri faze', days: '{{from}}.–{{to}}. dan', day: '{{n}}. dan', here: 'Ovdje si',
      menstrual: 'Tvoja menstruacija. Energija može pasti.',
      follicular: 'Energija često raste dok se tijelo priprema za ovulaciju.',
      ovulatory: 'Jajna stanica se oslobađa, uz tvoje najplodnije dane. Mnoge se osjećaju najbolje.',
      luteal: 'Progesteron je viši. Umor, žudnja za hranom i slabije raspoloženje česti su prije menstruacije.',
    },
    flags: {
      title: 'Vrijedi pogledati', source: 'Izvor', openLabs: 'Otvori Nalaze',
      irregular: {
        spread: { title: 'Tvoji ciklusi dosta variraju', text: 'Zadnji ciklusi trajali su od {{min}} do {{max}} dana.' },
        short: { title: 'Tvoji ciklusi su prilično kratki', text: 'Zadnji ciklusi trajali su od {{min}} do {{max}} dana.' },
        long: { title: 'Tvoji ciklusi su prilično dugi', text: 'Zadnji ciklusi trajali su od {{min}} do {{max}} dana.' },
        why: 'Ciklusi od 24 do 38 dana, koji se razlikuju za nekoliko dana, uobičajeni su. Stres, san, promjene težine i hormoni mogu ih pomaknuti. Ako se nastavi, spomeni to na sljedećem pregledu.',
      },
      missed: {
        title: 'Menstruacija kasni', text: 'Prošlo je {{n}} dana otkako ti je počela zadnja menstruacija. Često je razlog stres ili promjena rutine. Ako se nastavi, spomeni to liječniku.',
        why: 'Izostanak menstruacije može imati mnogo uzroka: trudnoću, stres, veće promjene težine ili treninga, štitnjaču ili PCOS. Ako se nastavi, vrijedi razgovarati s liječnikom.',
      },
      heavy: {
        title: 'Menstruacije su ti obilne',
        flow: 'Obilno krvarenje može sniziti željezo. Dobro je napraviti krvnu pretragu feritina.',
        length: 'Zadnja duga menstruacija trajala je {{n}} dana. Duge i obilne menstruacije mogu sniziti željezo. Dobro je napraviti krvnu pretragu feritina.',
        why: 'Krvarenjem se gubi željezo, a obilne ili duge menstruacije gube ga više. Feritin pokazuje zalihe željeza i jednostavna je krvna pretraga. Ako je nizak, liječnik će reći što dalje.',
      },
      pain: {
        title: 'Menstruacije su ti bolne', text: 'Grčeve većinu dana menstruacije, uz obilno krvarenje, vrijedi spomenuti liječniku.',
        why: 'Bol koja se vraća svaki ciklus, uz obilno krvarenje, ponekad ima uzrok koji se može liječiti, poput endometrioze ili miomâ. Liječnik to može provjeriti.',
      },
    },
    tips: {
      menstrual: {
        food: { short: 'Hrana bogata željezom uz vitamin C', text: 'Dodaj hranu bogatu željezom, poput leće, tofua, sjemenki bundeve ili špinata, uz nešto s vitaminom C.', why: 'Krvarenjem se gubi malo željeza, a EFSA preporučuje 16 mg dnevno za žene prije menopauze. Vitamin C pomaže tijelu da upije željezo iz biljaka, a čaj i kava uz obrok to smanjuju.' },
        training: { short: 'Treniraj prema osjećaju', text: 'Treniraj prema osjećaju. Lagano kretanje, poput šetnje ili joge, može ublažiti grčeve, a i odmor je u redu.', why: 'U nekoliko manjih istraživanja vježbanje je smanjilo bolove tijekom menstruacije. Istraživanja o sportskoj izvedbi kroz ciklus nisu usklađena, a razlike su male, pa plan ne moraš mijenjati ako ne želiš.' },
        sleep: { short: 'Toplina prije spavanja za grčeve', text: 'Topli tuš ili termofor prije spavanja mogu pomoći ako te grčevi drže budnom.', why: 'Toplina je jednostavan i siguran način da se ublaže grčevi, a bolovi su jedan od čestih razloga lakšeg sna u ovom razdoblju. Zadrži uobičajeno vrijeme odlaska u krevet i ustajanja.' },
      },
      follicular: {
        food: { short: 'Redoviti, raznoliki obroci', text: 'Jedi redovito, s puno povrća, bjelančevina i cjelovitih žitarica. Ništa posebno nije potrebno.', why: 'Opće smjernice EFSA-e i WHO-a vrijede u svakoj fazi. Nema dobrih dokaza da ova faza traži drugačiju prehranu.' },
        training: { short: 'Pojačaj malo ako se osjećaš spremno', text: 'Dobro vrijeme da malo pojačaš ako se osjećaš spremno. Radi ono što voliš.', why: 'Neka istraživanja bilježe nešto bolji napredak u snazi kad se trening usmjeri na ovu fazu, ali su rana i razlike su male. Slušanje vlastite energije jednako je dobar vodič.' },
        sleep: { short: 'Redovito vrijeme spavanja i ustajanja', text: 'San je često najmirniji upravo sada. Drži redovito vrijeme odlaska u krevet i ustajanja.', why: 'Neka manja istraživanja nalaze nešto učinkovitiji san prije ovulacije nego nakon nje. Razlike među ženama su velike.' },
      },
      ovulatory: {
        food: { short: 'Vlakna i tekućina', text: 'Nastavi s vlaknima i tekućinom. Pomažu probavi i ujednačenoj energiji.', why: 'Vlakna (25 g dnevno) i dovoljno tekućine opće su preporuke EFSA-e. Ovulacija ih ne mijenja.' },
        training: { short: 'Zahtjevniji treninzi, dobro se zagrij', text: 'Dobro vrijeme za zahtjevnije treninge ako se osjećaš snažno. Dobro se zagrij: neka istraživanja povezuju ovulaciju s labavijim zglobovima.', why: 'Razine hormona najviše su oko ovulacije. Neke studije povezuju to razdoblje s više ozljeda ligamenata koljena, ali su rezultati nejasni. Duže zagrijavanje jeftina je i sigurna mjera opreza.' },
        sleep: { short: 'Hladnija soba pomaže', text: 'Tjelesna temperatura sada počinje rasti. Hladnija soba pomaže pri spavanju.', why: 'Temperatura tijela poraste za oko 0,3 do 0,5 °C nakon ovulacije i ostaje viša do menstruacije. Hladnija spavaća soba (oko 18 °C) opći je savjet za bolji san.' },
      },
      luteal: {
        food: { short: 'Redoviti obroci za ujednačenu energiju', text: 'Veći apetit i žudnja za hranom su normalni. Redoviti obroci s bjelančevinama, vlaknima i sporim ugljikohidratima drže energiju ujednačenom.', why: 'Istraživanja pokazuju da ljudi u lutealnoj fazi jedu nešto više, a tijelo troši malo više energije. Redoviti obroci i vlakna pomažu da šećer u krvi ostane ujednačen.' },
        training: { short: 'Lakši treninzi su u redu', text: 'Ako energija pada pred kraj, kraći ili lakši treninzi su u redu. Trening snage i dalje djeluje.', why: 'Istraživanja izvedbe kroz ciklus pokazuju samo male i nedosljedne razlike. Mnoge žene su umornije prije menstruacije, pa je razumno prilagoditi se osjećaju.' },
        sleep: { short: 'Redovit odlazak u krevet, hladna soba', text: 'Lakši san prije menstruacije je čest. Redovito vrijeme odlaska u krevet i hladna soba pomažu.', why: 'Mnoge žene prijavljuju lošiji san u danima prije menstruacije, a viša tjelesna temperatura jedan je od vjerojatnih razloga. Obično se smiri kad menstruacija počne.' },
      },
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
