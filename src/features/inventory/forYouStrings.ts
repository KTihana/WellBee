import i18n from '../../i18n';

/** `forYou` strings (EN/HR): "Suggested for you" at the top of the shopping list. Short, gentle, no scores. Reasons that come from DNA start with `dna`. */
const en = {
  title: 'Suggested for you ({{count}})', why: 'Why?', add: 'Add to list', notForMe: 'Not for me', eg: 'For example: {{name}}', listed: '{{name}} added to the list',
  footer: 'General guidance; check with your doctor for doses that fit you.',
  type: {
    cleanser: 'Cleanser', moisturiser: 'Moisturiser', spf: 'Sunscreen SPF 30 or higher', shampoo: 'Shampoo', conditioner: 'Conditioner', heat: 'Heat protectant',
    toothpaste: 'Fluoride toothpaste', brush: 'Soft or electric toothbrush', interdental: 'Interdental brushes', scraper: 'Tongue scraper',
  },
  note: { ironTest: 'Ask for a ferritin test', protein: 'Keep protein steady', preg: 'Check {{name}} with your doctor' },
  dose: {
    vitD: '1,000–2,000 IU a day', b12: '50–100 µg a day, or 1,000 µg 2–3 times a week', omega3: '250–500 mg EPA and DHA a day', iron: 'Dose from your doctor',
    folate: '400 µg a day', iodine: '150 µg a day', creatine: '3–5 g a day',
  },
  reason: {
    dWinter: 'From October to April there is too little sun for your skin to make vitamin D.',
    dLow: 'Your last vitamin D result was low ({{n}} nmol/L).',
    dDoctor: 'Talk to your doctor about a dose that fits you; a low result may need more than a shop supplement.',
    dnaD: 'Your DNA suggests keeping an eye on your vitamin D.',
    b12Veg: 'Vitamin B12 comes almost only from animal foods, so with a plant-based diet a supplement is the safe way to cover it.',
    b12Vegan: 'There is no reliable plant source of vitamin B12, so on a vegan diet a supplement is needed.',
    b12Low: 'Your last B12 result was low ({{n}} pmol/L).',
    dnaB12: 'Your DNA suggests keeping an eye on your B12.',
    o3NoFish: 'You eat no fish, the main source of EPA and DHA. Algae oil gives you the same omega-3s.',
    dnaO3: 'Your DNA suggests your body may make less EPA and DHA from plant omega-3, so algae oil can help.',
    ironLow: 'Your last ferritin result was low ({{n}} µg/L).',
    dnaIron: 'Your DNA says to take iron only when a blood test shows it is low.',
    ironTest: 'You have periods and eat no meat, which can lower iron. A ferritin blood test shows whether you need iron. Please do not take iron without one.',
    folateTrying: 'While you are trying, 400 µg of folic acid a day helps protect the baby. Keep taking it until week 12 of pregnancy.',
    folatePregnant: '400 µg of folic acid a day until week 12 of pregnancy helps protect the baby.',
    pregFlag: 'It is not marked safe for pregnancy. Ask your doctor before you use it while trying or pregnant.',
    iodineSalt: 'You said your salt is not iodised, so your iodine may be low. Iodised salt or a supplement covers it. (Most salt in Croatia is iodised, so "Not sure" counts as iodised.)',
    creatineStrength: 'You are working on strength. Creatine monohydrate, 3 to 5 g a day, is the best-studied supplement for it. It is a nice extra, not a need; drink enough water.',
    protein: 'While you are on this, protein at every meal helps you keep your muscle. No supplement needed.',
    bleed: 'Your gums bled lately. Cleaning between the teeth every day helps. See a dentist if the bleeding lasts more than 2 weeks.',
    newBrush: 'A toothbrush wears out after about 3 months. A new soft or electric one cleans better and is kinder to your gums.',
    heat: 'You use heat tools and have no protectant yet.',
  },
};
const hr: typeof en = {
  title: 'Predloženo za tebe ({{count}})', why: 'Zašto?', add: 'Dodaj na popis', notForMe: 'Ne treba mi', eg: 'Na primjer: {{name}}', listed: '{{name}} dodano na popis',
  footer: 'Opće smjernice; doze koje ti odgovaraju provjeri s liječnikom.',
  type: {
    cleanser: 'Sredstvo za čišćenje lica', moisturiser: 'Hidratantna krema', spf: 'Krema za sunčanje SPF 30 ili više', shampoo: 'Šampon', conditioner: 'Regenerator', heat: 'Zaštita od topline',
    toothpaste: 'Pasta za zube s fluorom', brush: 'Meka ili električna četkica za zube', interdental: 'Interdentalne četkice', scraper: 'Čistač za jezik',
  },
  note: { ironTest: 'Zatraži nalaz feritina', protein: 'Drži bjelančevine ujednačenima', preg: 'Provjeri s liječnikom: {{name}}' },
  dose: {
    vitD: '1.000–2.000 IU dnevno', b12: '50–100 µg dnevno ili 1.000 µg 2–3 puta tjedno', omega3: '250–500 mg EPA i DHA dnevno', iron: 'Dozu odredi liječnik',
    folate: '400 µg dnevno', iodine: '150 µg dnevno', creatine: '3–5 g dnevno',
  },
  reason: {
    dWinter: 'Od listopada do travnja sunca je premalo da bi tvoja koža sama stvarala vitamin D.',
    dLow: 'Tvoj zadnji nalaz vitamina D bio je nizak ({{n}} nmol/L).',
    dDoctor: 'Razgovaraj s liječnikom o dozi koja ti odgovara; nizak nalaz može tražiti više od dodatka iz trgovine.',
    dnaD: 'Tvoja DNK sugerira da pripaziš na vitamin D.',
    b12Veg: 'Vitamin B12 dolazi gotovo samo iz hrane životinjskog podrijetla, pa je uz biljnu prehranu dodatak siguran način da ga unosiš.',
    b12Vegan: 'Nema pouzdanog biljnog izvora vitamina B12, pa je uz vegansku prehranu dodatak potreban.',
    b12Low: 'Tvoj zadnji nalaz B12 bio je nizak ({{n}} pmol/L).',
    dnaB12: 'Tvoja DNK sugerira da pripaziš na B12.',
    o3NoFish: 'Ne jedeš ribu, glavni izvor EPA i DHA. Ulje algi daje ti iste omega-3 masnoće.',
    dnaO3: 'Tvoja DNK sugerira da tvoje tijelo iz biljnih omega-3 možda stvara manje EPA i DHA, pa ti ulje algi može pomoći.',
    ironLow: 'Tvoj zadnji nalaz feritina bio je nizak ({{n}} µg/L).',
    dnaIron: 'Tvoja DNK kaže da željezo uzimaš samo kad krvna pretraga pokaže da ga je premalo.',
    ironTest: 'Imaš menstruaciju i ne jedeš meso, što može sniziti željezo. Krvna pretraga feritina pokazuje trebaš li željezo. Molim te, ne uzimaj željezo bez nje.',
    folateTrying: 'Dok pokušavaš zatrudnjeti, 400 µg folne kiseline dnevno pomaže zaštiti bebu. Uzimaj je do 12. tjedna trudnoće.',
    folatePregnant: '400 µg folne kiseline dnevno do 12. tjedna trudnoće pomaže zaštiti bebu.',
    pregFlag: 'Nije označeno kao sigurno u trudnoći. Pitaj liječnika prije nego ga uzimaš dok pokušavaš zatrudnjeti ili si trudna.',
    iodineSalt: 'Rekla si da sol kod kuće nije jodirana, pa ti jod može biti nizak. Jodirana sol ili dodatak to pokrivaju. (Većina soli u Hrvatskoj je jodirana, pa se "Ne znam" računa kao jodirana.)',
    creatineStrength: 'Radiš na snazi. Kreatin monohidrat, 3 do 5 g dnevno, najbolje je istražen dodatak za to. Lijep je dodatak, a ne potreba; pij dovoljno vode.',
    protein: 'Dok si na ovome, bjelančevine uz svaki obrok pomažu ti sačuvati mišiće. Dodatak ne treba.',
    bleed: 'Desni su ti nedavno krvarile. Svakodnevno čišćenje među zubima pomaže. Idi stomatologu ako krvarenje traje dulje od 2 tjedna.',
    newBrush: 'Četkica za zube istroši se nakon oko 3 mjeseca. Nova, meka ili električna, bolje čisti i blaža je prema desnima.',
    heat: 'Koristiš alate za toplinu, a još nemaš zaštitu.',
  },
};
i18n.addResourceBundle('en', 'translation', { forYou: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { forYou: hr }, true, true);
