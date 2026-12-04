import i18n from '../../i18n';

/** Review (Me > Review, and the Sunday / 1st-of-month card on Today). EN + HR, informal "ti", no guilt. */
const en = { review: {
  title: 'Review', label: 'Period', week: 'Week', month: 'Month', yourWeek: 'Your week', yourMonth: 'Your month', inShort: 'Your week in short', inShortMonth: 'Your month in short', see: 'See your review',
  empty: 'Your review fills in as you log. Come back in a few days.',
  winsTitle: 'Nice going', changesTitle: 'Compared with before', focusTitle: 'A gentle next step', why: 'Why?',
  win: {
    foodDays: 'You logged food on {{n}} of {{of}} days.', sleepGoal_one: 'You slept 7 hours or more on {{count}} night.', sleepGoal_other: 'You slept 7 hours or more on {{count}} nights.',
    workouts_one: '{{count}} workout, {{min}} minutes of moving.', workouts_other: '{{count}} workouts, {{min}} minutes of moving.', waterDays: 'You logged water on {{n}} days.',
  },
  stat: {
    food: 'Eating', foodV: 'About {{kcal}} kcal and {{protein}} g protein a day', foodSub: 'on {{days}} logged days', water: 'Water', waterV: 'About {{ml}} ml a day', waterSub: 'on {{days}} days',
    sleep: 'Sleep', sleepV: '{{h}} a night on average', sleepSub: '{{nights}} nights', sleepSubQ: '{{nights}} nights, feeling {{q}} out of 5', mood: 'Mood', moodV: 'Mostly {{level}}', moodSub: '{{count}} check-ins',
    movement: 'Movement', movementV_one: '{{count}} session, {{min}} min', movementV_other: '{{count}} sessions, {{min}} min',
  },
  change: {
    sleepUp: 'Sleep is up: about {{from}} to {{to}} a night.', sleepDown: 'Sleep dipped a little: about {{from}} to {{to}} a night.',
    movementUp: 'More movement than before: {{from}} to {{to}} sessions.', movementDown: 'A lighter stretch for movement: {{from}} to {{to}} sessions.',
    foodDaysUp: 'You logged food on {{to}} days, up from {{from}}.', foodDaysDown: 'A lighter stretch for food logging: {{to}} days, against {{from}}.',
  },
  focus: { gap: '{{n}} from food was low this week. A little more would help.', sleep: 'A little more sleep: you are averaging {{h}}, and 7 hours or more is the aim.', dna: 'Your DNA: {{line}} ({{genes}}, {{evidence}} evidence).' },
  p: {
    pdfWeek: 'Weekly review', pdfMonth: 'Monthly review', colArea: 'Area', colResult: 'Result', colChange: 'Change', colNote: 'Details',
    prev: 'Earlier', next: 'Later', pick: 'Period', thisWeek: 'This week', thisMonth: 'This month', noData: 'Nothing logged in this period.', patterns: 'Patterns',
    label: { food: 'Food', water: 'Water', sleep: 'Sleep', mood: 'Mood', stress: 'Stress', workouts: 'Workouts', sets: 'Exercises', steps: 'Steps', supplements: 'Supplements', skin: 'Skin', hair: 'Hair', meditation: 'Meditation', cold: 'Cold showers', cycle: 'Cycle', bp: 'Blood pressure', glucose: 'Blood sugar', pulse: 'Pulse', temp: 'Temperature', labs: 'Labs', weight: 'Weight', goals: 'Goals', experiments: 'Experiments' },
    practiceV_one: '{{count}} session, {{min}} min', practiceV_other: '{{count}} sessions, {{min}} min',
    food: '{{kcal}} kcal, {{protein}} g protein', foodShort: '{{kcal}} kcal · {{protein}} g protein', aDayOn: 'a day, {{days}} days', days_one: '{{count}} day', days_other: '{{count}} days', ofDays_one: 'of {{count}} day', ofDays_other: 'of {{count}} days',
    nights_one: '{{count}} night', nights_other: '{{count}} nights', nightsQ_one: '{{count}} night, {{word}}', nightsQ_other: '{{count}} nights, {{word}}', restedHigh: 'well rested', restedMid: 'mostly rested', restedLow: 'a little rested', restedNone: 'tired',
    moodMostly: 'Mostly {{level}}', checkins_one: '{{count}} check-in', checkins_other: '{{count}} check-ins',
    stress1: 'None', stress2: 'Low', stress3: 'Some', stress4: 'High', stress5: 'Very high',
    workouts_one: '{{count}} workout, {{min}} min', workouts_other: '{{count}} workouts, {{min}} min', workoutsPlanned: '{{done}} of {{planned}} planned', minutes: '{{min}} min',
    sets_one: '{{count}} set', sets_other: '{{count}} sets', setsOf: '{{sets}} of {{of}} sets', exercises_one: '{{count}} exercise', exercises_other: '{{count}} exercises',
    stepsDay: '{{n}} a day', takenOf: '{{taken}} of {{expected}} taken', skin: 'morning {{am}}, evening {{pm}}', times_one: '{{count}} time', times_other: '{{count}} times',
    periodStarted: 'period started', flowDays_one: '{{count}} flow day, heaviest {{level}}', flowDays_other: '{{count}} flow days, heaviest {{level}}', cramps: 'cramps up to {{level}}', colour: 'colour {{colour}}',
    readings_one: '{{count}} reading', readings_other: '{{count}} readings', pulseShort: 'pulse',
    labReports_one: '{{count}} lab report', labReports_other: '{{count}} lab reports', outside: 'outside range: {{list}}', allInRange: 'all in range', low: 'low', high: 'high',
    weightReadings: '{{count}} readings, {{min}} to {{max}} kg', stepsReached_one: '{{count}} step reached', stepsReached_other: '{{count}} steps reached', ticked_one: '{{count}} day ticked', ticked_other: '{{count}} days ticked',
  },
  h: '{{h}} h {{m}} min',
} };
const hr = { review: {
  title: 'Pregled', label: 'Razdoblje', week: 'Tjedan', month: 'Mjesec', yourWeek: 'Tvoj tjedan', yourMonth: 'Tvoj mjesec', inShort: 'Tvoj tjedan ukratko', inShortMonth: 'Tvoj mjesec ukratko', see: 'Pogledaj pregled',
  empty: 'Pregled se puni dok bilježiš. Navrati za nekoliko dana.',
  winsTitle: 'Lijepo ti ide', changesTitle: 'U odnosu na prije', focusTitle: 'Nježan idući korak', why: 'Zašto?',
  win: {
    foodDays: 'Hranu si zabilježila {{n}} od {{of}} dana.', sleepGoal_one: 'Spavala si 7 sati ili više {{count}} noć.', sleepGoal_few: 'Spavala si 7 sati ili više {{count}} noći.', sleepGoal_other: 'Spavala si 7 sati ili više {{count}} noći.',
    workouts_one: '{{count}} trening, {{min}} minuta kretanja.', workouts_few: '{{count}} treninga, {{min}} minuta kretanja.', workouts_other: '{{count}} treninga, {{min}} minuta kretanja.', waterDays: 'Vodu si zabilježila {{n}} dana.',
  },
  stat: {
    food: 'Prehrana', foodV: 'Oko {{kcal}} kcal i {{protein}} g bjelančevina dnevno', foodSub: 'na {{days}} zabilježenih dana', water: 'Voda', waterV: 'Oko {{ml}} ml dnevno', waterSub: 'na {{days}} dana',
    sleep: 'San', sleepV: 'U prosjeku {{h}} noću', sleepSub: '{{nights}} noći', sleepSubQ: '{{nights}} noći, osjećaj {{q}} od 5', mood: 'Raspoloženje', moodV: 'Uglavnom: {{level}}', moodSub: '{{count}} prijava',
    movement: 'Kretanje', movementV_one: '{{count}} trening, {{min}} min', movementV_few: '{{count}} treninga, {{min}} min', movementV_other: '{{count}} treninga, {{min}} min',
  },
  change: {
    sleepUp: 'San je dulji: oko {{from}} prema {{to}} noću.', sleepDown: 'San se malo skratio: oko {{from}} prema {{to}} noću.',
    movementUp: 'Više kretanja nego prije: {{from}} prema {{to}} treninga.', movementDown: 'Lakše razdoblje za kretanje: {{from}} prema {{to}} treninga.',
    foodDaysUp: 'Hranu si zabilježila {{to}} dana, a prije {{from}}.', foodDaysDown: 'Lakše razdoblje za bilježenje hrane: {{to}} dana, a prije {{from}}.',
  },
  focus: { gap: 'Iz hrane je ovaj tjedan stiglo premalo: {{l}}. Malo više bi pomoglo.', sleep: 'Malo više sna: u prosjeku spavaš {{h}}, a cilj je 7 sati ili više.', dna: 'Tvoja DNK: {{line}} ({{genes}}, {{evidence}} dokazi).' },
  p: {
    pdfWeek: 'Tjedni pregled', pdfMonth: 'Mjesečni pregled', colArea: 'Područje', colResult: 'Vrijednost', colChange: 'Promjena', colNote: 'Pojedinosti',
    prev: 'Ranije', next: 'Kasnije', pick: 'Razdoblje', thisWeek: 'Ovaj tjedan', thisMonth: 'Ovaj mjesec', noData: 'U ovom razdoblju nema zapisa.', patterns: 'Obrasci',
    label: { food: 'Prehrana', water: 'Voda', sleep: 'Spavanje', mood: 'Raspoloženje', stress: 'Stres', workouts: 'Treninzi', sets: 'Vježbe', steps: 'Koraci', supplements: 'Dodaci prehrani', skin: 'Njega kože', hair: 'Njega kose', meditation: 'Meditacija', cold: 'Hladni tuš', cycle: 'Menstrualni ciklus', bp: 'Krvni tlak', glucose: 'Glukoza u krvi', pulse: 'Puls', temp: 'Tjelesna temperatura', labs: 'Laboratorijski nalazi', weight: 'Težina', goals: 'Ciljevi', experiments: 'Pokusi' },
    practiceV_one: '{{count}} sesija, {{min}} min', practiceV_few: '{{count}} sesije, {{min}} min', practiceV_other: '{{count}} sesija, {{min}} min',
    food: '{{kcal}} kcal, {{protein}} g bjelančevina', foodShort: '{{kcal}} kcal · {{protein}} g bjelančevina', aDayOn: 'dnevni prosjek, {{days}} dana', days_one: '{{count}} dan', days_few: '{{count}} dana', days_other: '{{count}} dana', ofDays_one: 'od {{count}} dana', ofDays_few: 'od {{count}} dana', ofDays_other: 'od {{count}} dana',
    nights_one: '{{count}} noć', nights_few: '{{count}} noći', nights_other: '{{count}} noći', nightsQ_one: '{{count}} noć, {{word}}', nightsQ_few: '{{count}} noći, {{word}}', nightsQ_other: '{{count}} noći, {{word}}', restedHigh: 'dobro odmorna', restedMid: 'uglavnom odmorna', restedLow: 'malo odmorna', restedNone: 'umorna',
    moodMostly: 'Uglavnom: {{level}}', checkins_one: '{{count}} prijava', checkins_few: '{{count}} prijave', checkins_other: '{{count}} prijava',
    stress1: 'Nema', stress2: 'Nizak', stress3: 'Umjeren', stress4: 'Visok', stress5: 'Vrlo visok',
    workouts_one: '{{count}} trening, {{min}} min', workouts_few: '{{count}} treninga, {{min}} min', workouts_other: '{{count}} treninga, {{min}} min', workoutsPlanned: '{{done}} od {{planned}} planiranih', minutes: '{{min}} min',
    sets_one: '{{count}} serija', sets_few: '{{count}} serije', sets_other: '{{count}} serija', setsOf: '{{sets}} od {{of}} serija', exercises_one: '{{count}} vježba', exercises_few: '{{count}} vježbe', exercises_other: '{{count}} vježbi',
    stepsDay: '{{n}} dnevno', takenOf: '{{taken}} od {{expected}} uzeto', skin: 'jutro {{am}}, večer {{pm}}', times_one: '{{count}} put', times_few: '{{count}} puta', times_other: '{{count}} puta',
    periodStarted: 'početak menstruacije', flowDays_one: '{{count}} dan krvarenja, najobilnije: {{level}}', flowDays_few: '{{count}} dana krvarenja, najobilnije: {{level}}', flowDays_other: '{{count}} dana krvarenja, najobilnije: {{level}}', cramps: 'grčevi do razine: {{level}}', colour: 'boja krvarenja: {{colour}}',
    readings_one: '{{count}} mjerenje', readings_few: '{{count}} mjerenja', readings_other: '{{count}} mjerenja', pulseShort: 'puls',
    labReports_one: '{{count}} nalaz', labReports_few: '{{count}} nalaza', labReports_other: '{{count}} nalaza', outside: 'izvan referentnog raspona: {{list}}', allInRange: 'sve u referentnom rasponu', low: 'nisko', high: 'visoko',
    weightReadings: '{{count}} mjerenja, {{min}} do {{max}} kg', stepsReached_one: '{{count}} međucilj postignut', stepsReached_few: '{{count}} međucilja postignuta', stepsReached_other: '{{count}} međucilja postignuto', ticked_one: '{{count}} dan označen', ticked_few: '{{count}} dana označena', ticked_other: '{{count}} dana označeno',
  },
  h: '{{h}} h {{m}} min',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
