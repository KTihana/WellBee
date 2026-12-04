import i18n from '../../i18n';

const en = {
  eyebrow: 'Step {{n}} of {{total}}', back: 'Back', next: 'Next', skip: 'Skip', done: 'Finish', later: 'Set up later', save: 'Save',
  welcomeTitle: 'Welcome. Let us tune WellBee to you.', optional: 'Everything is optional. You can skip any step.',
  goalsTitle: 'What matters to you?', goalsHint: 'Tap all that apply.',
  goal: { longevity: 'Longevity', skin: 'Skin', strength: 'Strength', fatLoss: 'Fat loss', energy: 'Energy', sleep: 'Better sleep', cycle: 'Cycle health' },
  bodyTitle: 'About you', bodyHint: 'Used for targets and estimates. Stays on this device.',
  height: 'Height (cm)', weight: 'Weight (kg)', age: 'Age (years)', birth: 'or date of birth',
  cycleTitle: 'Your cycle', cycleHint: 'Helps WellBee show your phase. Skip it if you prefer.', lastPeriod: 'Last period started', cycleLen: 'Typical cycle length (days)', cycleUnknown: 'I do not know',
  moreTitle: 'More about you',
  bed: 'Usual bedtime', wake: 'Usual wake time',
  skinType: 'Skin type', skin: { dry: 'Dry', normal: 'Normal', oily: 'Oily', combination: 'Combination', sensitive: 'Sensitive' },
  concerns: 'Skin concerns', concern: { acne: 'Acne', pigmentation: 'Pigmentation', aging: 'Fine lines', redness: 'Redness', dryness: 'Dryness', dullness: 'Dullness' },
  place: 'Where do you train?', home: 'Home', gym: 'Gym', equipment: 'Equipment',
  equip: { none: 'None', dumbbells: 'Dumbbells', bands: 'Bands', barbell: 'Barbell', machines: 'Machines', kettlebell: 'Kettlebell', bench: 'Bench' },
  salt: 'Salt at home', salt_yes: 'Iodised', salt_no: 'Not iodised', salt_unsure: 'Not sure',
  diet: 'Diet', dietKind: { vegetarian: 'Vegetarian', 'lacto-ovo': 'Lacto-ovo', lacto: 'Lacto (no eggs)', ovo: 'Ovo (no dairy)', vegan: 'Vegan', pescatarian: 'Pescatarian', omnivore: 'Everything' }, allergies: 'Allergies or dislikes (comma separated)',
  pregnancy: 'Pregnancy mode', pregOff: 'Off', pregTrying: 'Trying', pregPregnant: 'Pregnant',
  editProfile: 'Edit my profile', editProfileSub: 'Goals, body, cycle and more', summary: 'Your answers stay on this device, encrypted.',
};
const hr = {
  eyebrow: 'Korak {{n}} od {{total}}', back: 'Natrag', next: 'Dalje', skip: 'Preskoči', done: 'Gotovo', later: 'Postavi poslije', save: 'Spremi',
  welcomeTitle: 'Dobrodošla. Prilagodimo WellBee tebi.', optional: 'Sve je neobavezno. Možeš preskočiti svaki korak.',
  goalsTitle: 'Što ti je važno?', goalsHint: 'Dodirni sve što se odnosi na tebe.',
  goal: { longevity: 'Dugovječnost', skin: 'Koža', strength: 'Snaga', fatLoss: 'Gubitak masnoće', energy: 'Energija', sleep: 'Bolji san', cycle: 'Zdravlje ciklusa' },
  bodyTitle: 'O tebi', bodyHint: 'Za ciljeve i procjene. Ostaje na ovom uređaju.',
  height: 'Visina (cm)', weight: 'Težina (kg)', age: 'Dob (godine)', birth: 'ili datum rođenja',
  cycleTitle: 'Tvoj ciklus', cycleHint: 'Pomaže WellBeeju prikazati tvoju fazu. Preskoči ako želiš.', lastPeriod: 'Zadnja menstruacija počela', cycleLen: 'Uobičajena duljina ciklusa (dani)', cycleUnknown: 'Ne znam',
  moreTitle: 'Još o tebi',
  bed: 'Uobičajeno vrijeme spavanja', wake: 'Uobičajeno vrijeme buđenja',
  skinType: 'Tip kože', skin: { dry: 'Suha', normal: 'Normalna', oily: 'Masna', combination: 'Mješovita', sensitive: 'Osjetljiva' },
  concerns: 'Problemi s kožom', concern: { acne: 'Akne', pigmentation: 'Pigmentacija', aging: 'Fine linije', redness: 'Crvenilo', dryness: 'Suhoća', dullness: 'Umoran ten' },
  place: 'Gdje treniraš?', home: 'Doma', gym: 'Teretana', equipment: 'Oprema',
  equip: { none: 'Nema', dumbbells: 'Bučice', bands: 'Elastične trake', barbell: 'Šipka', machines: 'Sprave', kettlebell: 'Girja', bench: 'Klupa' },
  salt: 'Sol kod kuće', salt_yes: 'Jodirana', salt_no: 'Nejodirana', salt_unsure: 'Ne znam',
  diet: 'Prehrana', dietKind: { vegetarian: 'Vegetarijanska', 'lacto-ovo': 'Lakto-ovo vegetarijanska', lacto: 'Laktovegetarijanska (bez jaja)', ovo: 'Ovovegetarijanska (bez mliječnih)', vegan: 'Veganska', pescatarian: 'Pescetarijanska', omnivore: 'Bez ograničenja' }, allergies: 'Alergije ili nesklonosti (odvoji zarezom)',
  pregnancy: 'Način trudnoće', pregOff: 'Isključeno', pregTrying: 'Pokušavam', pregPregnant: 'Trudna',
  editProfile: 'Uredi moj profil', editProfileSub: 'Ciljevi, tijelo, ciklus i više', summary: 'Tvoji odgovori ostaju na ovom uređaju, šifrirani.',
};
i18n.addResourceBundle('en', 'translation', { setup: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { setup: hr }, true, true);
