import i18n from '../../i18n';

/** Doctor trackers: Health > Symptoms, My history, Visit prep, and their doctor-report lines (`tracker.*`). */
const en = {
  report: { area: { symptoms: 'Symptoms and digestion', history: 'My history', visits: 'Visit notes' }, d: { extra: { symptoms: 'Symptoms, illnesses and digestion', history: 'Medical history', visits: 'Visit notes' } } },
  tracker: {
    sx: {
      title: 'Symptoms', showAll: 'Show all', add: 'Symptom', empty: 'Nothing logged. That is fine.', still: 'Still there?', end: 'It is gone', since: 'since {{when}}', trendTitle: 'Last 30 days', trend: '{{count}} times, severity {{avg}}',
      up: 'More than before', down: 'Less than before', same: 'Same as before', new: 'New', sheet: 'Symptom', which: 'What', otherName: 'Name', severity: 'How strong, 0 to 10', area: 'Where', started: 'Started', day: 'Day', time: 'Time',
      duration: 'How long', trigger: 'Possible trigger', note: 'Note', save: 'Save', saved: 'Symptom saved', removed: 'Symptom removed', ended: 'Marked as gone', more: 'More', less: 'Less', lasted: 'lasted {{time}}',
    },
    symptom: { headache: 'Headache', migraine: 'Migraine', cramps: 'Cramps', backPain: 'Back pain', jointPain: 'Joint pain', nausea: 'Nausea', dizziness: 'Dizziness', fatigue: 'Fatigue', rash: 'Rash', acne: 'Acne flare', bloating: 'Bloating', other: 'Other' },
    area: { head: 'Head', neck: 'Neck', chest: 'Chest', belly: 'Belly', back: 'Back', arms: 'Arms', legs: 'Legs', joints: 'Joints', skin: 'Skin' },
    dur: { lt1h: 'Under 1 h', hours: 'A few hours', day: 'All day', ongoing: 'Ongoing' },
    trigger: { stress: 'Stress', food: 'Food', poorSleep: 'Poor sleep', period: 'Period', weather: 'Weather', exercise: 'Exercise', screens: 'Screens', alcohol: 'Alcohol' },
    ill: {
      title: 'Sick days', button: "I'm ill today", cold: 'Cold', flu: 'Flu', stomach: 'Stomach bug', infection: 'Infection', other: 'Other', now: 'Ill since {{when}}, day {{n}}', better: "I'm better", temp: 'Temperature (°C)', tempAdd: 'Add temperature', sheet: "I'm ill", type: 'What', fever: 'Fever',
      saved: 'Sick day started', ended: 'Glad you are better', removed: 'Sick day removed', perYear: '{{count}} times in {{year}}', none: 'No sick days logged.', past: 'Earlier', days: '{{n}} days', day1: '1 day',
    },
    dig: {
      title: 'Digestion', history: 'Earlier entries', cardTitle: 'Bowel movement', logOne: 'Log one', again: 'Log another one?', yes: 'Yes', no: 'No', logFirst: 'Log first, then pick a type', whatLike: 'What was it like?', today: '{{n}} today', entryRemoved: 'Poop removed', poop: 'Poop', none: 'Log 0', latest: 'Latest', noLatest: 'Nothing logged today', typeOf: 'Type {{n}}', bloated: 'Bloated', logged: 'Poop logged', loggedType: 'Logged: type {{n}}', loggedNone: 'Marked: none today', loggedBloat: 'Bloating logged', removed: 'Removed',
      sheet: 'Poop', time: 'Time', type: 'Type (optional)', size: 'Size', sizes: { small: 'Small', medium: 'Medium', large: 'Large' }, flags: 'Also', blood: 'Blood in your poo is worth mentioning to a doctor.', bloodSource: 'NHS', save: 'Done', saved: 'Saved',
      exact: 'Exact type', bloodLabel: 'Blood', bloodColour: { label: 'Colour', red: 'Bright red', dark: 'Dark or black' },
      bloodNote: { none: 'Worth mentioning to a doctor.', red: 'A small, one-off bit of bright red blood is not usually serious, but a GP can check.', dark: 'NHS: black or dark red poo needs an urgent check with a doctor.' },
      more: 'More', less: 'Less', logFirstShort: 'Log first',
      flag: { urgency: 'Urgent', pain: 'Pain', straining: 'Straining', blood: 'Blood' },
      freq: 'How often', todayCount: 'Today', avgDay: '{{n}} a day on average', avgWeek: 'about {{n}} a week', weekBars: 'Per day, by week', perDayUnit: 'a day', unknown: 'No data', knownDays: '{{n}} days with entries', source: 'Bristol Stool Form Scale (Lewis and Heaton, 1997)',
    },
    shape: { hard: 'Hard', normal: 'Normal', loose: 'Loose' },
    bristol: { short: { 1: 'Hard', 2: 'Lumpy', 3: 'Cracks', 4: 'Smooth', 5: 'Soft', 6: 'Mushy', 7: 'Liquid' }, type: 'Type {{n}}', 1: 'Hard lumps', 2: 'Lumpy sausage', 3: 'Cracked sausage', 4: 'Smooth sausage', 5: 'Soft blobs', 6: 'Mushy pieces', 7: 'Liquid' },
    h: {
      diagnosis: 'Diagnoses', surgery: 'Surgeries and procedures', allergy: 'Allergies', vaccine: 'Vaccinations', family: 'Family history',
      add: 'Add', save: 'Save', saved: 'Saved', removed: '{{name}} removed', name: 'Name', since: 'Since', when: 'When', date: 'Date', allergen: 'Allergic to', reaction: 'Reaction', severity: 'Severity', vaccineName: 'Vaccine', relative: 'Relative', condition: 'Condition',
      namePh: 'For example, asthma', surgeryPh: 'For example, appendix removal', conditionPh: 'For example, high blood pressure', year: 'Year or date (optional)', history: 'Changes', empty: 'Nothing yet.', note: 'Note', changed: '{{field}} changed to {{to}}', first: 'Added',
    },
    gut: { alongside: 'Alongside', week: 'Week of', bowel: 'Per day', fibre: 'Fibre g', water: 'Water ml' },
    sev: { mild: 'Mild', moderate: 'Moderate', severe: 'Severe' },
    react: { rash: 'Rash', hives: 'Hives', swelling: 'Swelling', breathing: 'Trouble breathing', stomach: 'Stomach upset', anaphylaxis: 'Anaphylaxis' },
    rel: { mother: 'Mother', father: 'Father', sibling: 'Sibling', grandparent: 'Grandparent', other: 'Someone else' },
    vaccine: { tetanus: 'Tetanus', hepatitisB: 'Hepatitis B', mmr: 'MMR (measles, mumps, rubella)', hpv: 'HPV', flu: 'Flu', covid: 'COVID-19', tickBorne: 'Tick-borne encephalitis' },
    allergy: { animalFur: 'Animal fur', pollen: 'Pollen', dustMites: 'Dust mites', peanuts: 'Peanuts', treeNuts: 'Tree nuts', dairy: 'Dairy / milk', gluten: 'Gluten / wheat', eggs: 'Eggs', shellfish: 'Shellfish', penicillin: 'Penicillin', latex: 'Latex', nickel: 'Nickel', fragrance: 'Fragrance' },
    familyCond: { diabetes: 'Diabetes', highBloodSugar: 'High blood sugar', highBloodPressure: 'High blood pressure', heartDisease: 'Heart disease', thyroid: 'Thyroid condition', asthma: 'Asthma', cancer: 'Cancer', osteoporosis: 'Osteoporosis', migraine: 'Migraine', autoimmune: 'Autoimmune condition' },
    q: {
      title: 'Questions for my doctor', add: 'Add question', ph: 'What do you want to ask?', save: 'Save', saved: 'Question saved', removed: 'Question removed', empty: 'No questions yet.', answered: 'Answered', open: 'Mark answered',
      visit: 'After a visit', visitAdd: 'Add visit notes', visitTitle: 'Visit notes', date: 'Date', doctor: 'Doctor or clinic (optional)', notes: 'Notes', visitSaved: 'Visit notes saved', visitRemoved: 'Visit notes removed', last: 'Last visit',
    },
    body: { title: 'Waist and hips', waist: 'Waist (cm)', hips: 'Hips (cm)', ratio: 'Waist-to-hip ratio', add: 'Add measurement', saved: 'Measurements saved' },
    resting: { label: 'Resting (morning)', card: 'Resting pulse', pulse: 'Pulse', toggle: 'Measured at rest in the morning', note: 'resting' },
    r: {
      symptom: 'Symptom', times: 'Times', avg: 'Average', max: 'Highest', scale: 'Severity 0 (none) to 10 (worst).', date: 'Date', sev: 'Severity', details: 'Details', lasted: 'lasted {{time}}', trigger: 'Trigger',
      sick: 'Illnesses', from: 'From', type: 'Type', days: 'Days', temp: 'Temperature', perYear: 'Sick episodes per year', digestion: 'Digestion', bristol: 'Stool type (Bristol scale)', bloated: 'Bloating on {{count}} days', name: 'Name', shapes: 'Shape', stoolFreq: '{{total}} bowel movements on {{days}} days with entries: {{perDay}} a day on average (about {{perWeek}} a week). Days without an entry are not counted.', stoolFlags: 'Also noted', sumSymptoms: 'Most frequent symptoms', sumSick: '{{count}} episodes', sumStool: '{{perDay}} bowel movements a day on average ({{days}} days with entries)',
    },
  },
};
const hr = {
  report: { area: { symptoms: 'Simptomi i probava', history: 'Moja povijest', visits: 'Bilješke s pregleda' }, d: { extra: { symptoms: 'Simptomi, bolesti i probava', history: 'Povijest bolesti', visits: 'Bilješke s pregleda' } } },
  tracker: {
    sx: {
      title: 'Simptomi', showAll: 'Prikaži sve', add: 'Simptom', empty: 'Ništa nije zabilježeno. To je u redu.', still: 'Još traje?', end: 'Prošlo je', since: 'od {{when}}', trendTitle: 'Zadnjih 30 dana', trend: '{{count}} puta, jačina {{avg}}',
      up: 'Više nego prije', down: 'Manje nego prije', same: 'Kao i prije', new: 'Novo', sheet: 'Simptom', which: 'Što', otherName: 'Naziv', severity: 'Koliko jako, od 0 do 10', area: 'Gdje', started: 'Počelo', day: 'Dan', time: 'Vrijeme',
      duration: 'Koliko dugo', trigger: 'Mogući okidač', note: 'Bilješka', save: 'Spremi', saved: 'Simptom spremljen', removed: 'Simptom uklonjen', ended: 'Označeno kao prošlo', more: 'Više', less: 'Manje', lasted: 'trajalo {{time}}',
    },
    symptom: { headache: 'Glavobolja', migraine: 'Migrena', cramps: 'Grčevi', backPain: 'Bol u leđima', jointPain: 'Bol u zglobovima', nausea: 'Mučnina', dizziness: 'Vrtoglavica', fatigue: 'Umor', rash: 'Osip', acne: 'Pojačane akne', bloating: 'Nadutost', other: 'Drugo' },
    area: { head: 'Glava', neck: 'Vrat', chest: 'Prsa', belly: 'Trbuh', back: 'Leđa', arms: 'Ruke', legs: 'Noge', joints: 'Zglobovi', skin: 'Koža' },
    dur: { lt1h: 'Manje od 1 h', hours: 'Nekoliko sati', day: 'Cijeli dan', ongoing: 'Još traje' },
    trigger: { stress: 'Stres', food: 'Hrana', poorSleep: 'Slab san', period: 'Menstruacija', weather: 'Vrijeme', exercise: 'Vježbanje', screens: 'Ekrani', alcohol: 'Alkohol' },
    ill: {
      title: 'Bolesti', button: 'Bolesna sam danas', cold: 'Prehlada', flu: 'Gripa', stomach: 'Probavne tegobe', infection: 'Infekcija', other: 'Drugo', now: 'Bolesna od {{when}}, {{n}}. dan', better: 'Bolje mi je', temp: 'Temperatura (°C)', tempAdd: 'Dodaj temperaturu', sheet: 'Bolesna sam', type: 'Što', fever: 'Vrućica',
      saved: 'Bolest započeta', ended: 'Drago mi je da ti je bolje', removed: 'Bolest uklonjena', perYear: '{{count}} puta u {{year}}.', none: 'Nema zabilježenih bolesti.', past: 'Ranije', days: '{{n}} dana', day1: '1 dan',
    },
    dig: {
      title: 'Probava', history: 'Raniji unosi', cardTitle: 'Stolica', logOne: 'Zabilježi', again: 'Zabilježiti još jednu?', yes: 'Da', no: 'Ne', logFirst: 'Prvo zabilježi, zatim odaberi vrstu', whatLike: 'Kakva je bila?', today: 'danas {{n}}', entryRemoved: 'Stolica uklonjena', poop: 'Stolica', none: 'Zabilježi 0', latest: 'Zadnja', noLatest: 'Danas još ništa', typeOf: 'Vrsta {{n}}', bloated: 'Nadutost', logged: 'Stolica zabilježena', loggedType: 'Zabilježeno: tip {{n}}', loggedNone: 'Označeno: danas nijednom', loggedBloat: 'Nadutost zabilježena', removed: 'Uklonjeno',
      sheet: 'Stolica', time: 'Vrijeme', type: 'Vrsta (neobavezno)', size: 'Veličina', sizes: { small: 'Mala', medium: 'Srednja', large: 'Velika' }, flags: 'Još', blood: 'Krv u stolici vrijedi spomenuti liječniku.', bloodSource: 'NHS', save: 'Gotovo', saved: 'Spremljeno',
      exact: 'Točan tip', bloodLabel: 'Krv', bloodColour: { label: 'Boja', red: 'Svijetlocrvena', dark: 'Tamna ili crna' },
      bloodNote: { none: 'Vrijedi spomenuti liječniku.', red: 'Mala, jednokratna količina svijetlocrvene krvi obično nije ozbiljna, ali liječnik može provjeriti.', dark: 'NHS: crna ili tamnocrvena stolica zahtijeva hitan pregled kod liječnika.' },
      more: 'Više', less: 'Manje', logFirstShort: 'Prvo zabilježi',
      flag: { urgency: 'Hitno', pain: 'Bol', straining: 'Napinjanje', blood: 'Krv' },
      freq: 'Koliko često', todayCount: 'Danas', avgDay: 'prosječno {{n}} dnevno', avgWeek: 'oko {{n}} tjedno', weekBars: 'Dnevno, po tjednima', perDayUnit: 'dnevno', unknown: 'Nema podataka', knownDays: '{{n}} dana s unosima', source: 'Bristolska ljestvica oblika stolice (Lewis i Heaton, 1997.)',
    },
    shape: { hard: 'Tvrda', normal: 'Normalna', loose: 'Rijetka' },
    bristol: { short: { 1: 'Tvrdo', 2: 'Grude', 3: 'Pukotine', 4: 'Glatko', 5: 'Meko', 6: 'Kaša', 7: 'Tekuće' }, type: 'Vrsta {{n}}', 1: 'Tvrde grudice', 2: 'Kobasica s grudama', 3: 'Kobasica s pukotinama', 4: 'Glatka kobasica', 5: 'Mekani komadi', 6: 'Kašasti komadi', 7: 'Tekuće' },
    h: {
      diagnosis: 'Dijagnoze', surgery: 'Operacije i zahvati', allergy: 'Alergije', vaccine: 'Cijepljenja', family: 'Obiteljska anamneza',
      add: 'Dodaj', save: 'Spremi', saved: 'Spremljeno', removed: '{{name}} uklonjeno', name: 'Naziv', since: 'Od', when: 'Kada', date: 'Datum', allergen: 'Alergija na', reaction: 'Reakcija', severity: 'Jačina', vaccineName: 'Cjepivo', relative: 'Srodnik', condition: 'Stanje',
      namePh: 'Na primjer, astma', surgeryPh: 'Na primjer, uklanjanje slijepog crijeva', conditionPh: 'Na primjer, visok krvni tlak', year: 'Godina ili datum (neobavezno)', history: 'Promjene', empty: 'Još ništa.', note: 'Bilješka', changed: '{{field}} promijenjeno u {{to}}', first: 'Dodano',
    },
    gut: { alongside: 'Uz to', week: 'Tjedan od', bowel: 'Dnevno', fibre: 'Vlakna g', water: 'Voda ml' },
    sev: { mild: 'Blaga', moderate: 'Umjerena', severe: 'Teška' },
    react: { rash: 'Osip', hives: 'Koprivnjača', swelling: 'Oticanje', breathing: 'Otežano disanje', stomach: 'Probavne tegobe', anaphylaxis: 'Anafilaksija' },
    rel: { mother: 'Majka', father: 'Otac', sibling: 'Brat ili sestra', grandparent: 'Baka ili djed', other: 'Netko drugi' },
    vaccine: { tetanus: 'Tetanus', hepatitisB: 'Hepatitis B', mmr: 'MPR (ospice, zaušnjaci, rubeola)', hpv: 'HPV', flu: 'Gripa', covid: 'COVID-19', tickBorne: 'Krpeljni meningoencefalitis' },
    allergy: { animalFur: 'Životinjska dlaka', pollen: 'Pelud', dustMites: 'Grinje', peanuts: 'Kikiriki', treeNuts: 'Orašasti plodovi', dairy: 'Mliječni proizvodi', gluten: 'Gluten / pšenica', eggs: 'Jaja', shellfish: 'Školjkaši', penicillin: 'Penicilin', latex: 'Lateks', nickel: 'Nikal', fragrance: 'Mirisi / parfemi' },
    familyCond: { diabetes: 'Dijabetes', highBloodSugar: 'Povišen šećer u krvi', highBloodPressure: 'Visoki krvni tlak', heartDisease: 'Srčane bolesti', thyroid: 'Bolesti štitnjače', asthma: 'Astma', cancer: 'Karcinom', osteoporosis: 'Osteoporoza', migraine: 'Migrena', autoimmune: 'Autoimune bolesti' },
    q: {
      title: 'Pitanja za liječnika', add: 'Dodaj pitanje', ph: 'Što želiš pitati?', save: 'Spremi', saved: 'Pitanje spremljeno', removed: 'Pitanje uklonjeno', empty: 'Još nema pitanja.', answered: 'Odgovoreno', open: 'Označi kao odgovoreno',
      visit: 'Nakon pregleda', visitAdd: 'Dodaj bilješke s pregleda', visitTitle: 'Bilješke s pregleda', date: 'Datum', doctor: 'Liječnik ili ustanova (neobavezno)', notes: 'Bilješke', visitSaved: 'Bilješke spremljene', visitRemoved: 'Bilješke uklonjene', last: 'Zadnji pregled',
    },
    body: { title: 'Struk i bokovi', waist: 'Struk (cm)', hips: 'Bokovi (cm)', ratio: 'Omjer struka i bokova', add: 'Dodaj mjerenje', saved: 'Mjere spremljene' },
    resting: { label: 'U mirovanju (ujutro)', card: 'Puls u mirovanju', pulse: 'Puls', toggle: 'Izmjereno u mirovanju ujutro', note: 'u mirovanju' },
    r: {
      symptom: 'Simptom', times: 'Puta', avg: 'Prosjek', max: 'Najviše', scale: 'Jačina od 0 (nikakva) do 10 (najgora).', date: 'Datum', sev: 'Jačina', details: 'Pojedinosti', lasted: 'trajalo {{time}}', trigger: 'Okidač',
      sick: 'Bolesti', from: 'Od', type: 'Vrsta', days: 'Dana', temp: 'Temperatura', perYear: 'Bolesti po godini', digestion: 'Probava', bristol: 'Oblik stolice (Bristolska ljestvica)', bloated: 'Nadutost {{count}} dana', name: 'Naziv', shapes: 'Oblik', stoolFreq: '{{total}} stolica u {{days}} dana s unosima: prosječno {{perDay}} dnevno (oko {{perWeek}} tjedno). Dani bez unosa se ne računaju.', stoolFlags: 'Dodatno zabilježeno', sumSymptoms: 'Najčešći simptomi', sumSick: '{{count}} puta', sumStool: 'prosječno {{perDay}} stolica dnevno ({{days}} dana s unosima)',
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
