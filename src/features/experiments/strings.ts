import i18n from '../../i18n';

/** Personal experiments (Me > Experiments, Today card). */
const en = {
  exp: {
    try: 'Try something', start: 'Start', save: 'Save', saved: 'Experiment saved', started: '{{name}} started', removed: '{{name}} removed', remove: 'Remove', stop: 'Finish now',
    edit: 'Edit {{name}}', name: 'Name', namePh: 'For example, no sugar after dinner', length: 'For how long', watch: 'Watch', tryOne: 'Try {{name}}',
    weeks_one: '{{count}} week', weeks_other: '{{count}} weeks', dayOf: 'Day {{day}} of {{of}}', doneToday: 'Done today', tickToday: 'Did it today: {{name}}', over: 'Finished', todayTitle: 'Experiments',
    preset: { noDairy: 'No dairy', magnesium: 'Magnesium at night', noScreens: 'No screens after 22:00', earlyDinner: 'Earlier dinner', skinProduct: 'New skincare product', custom: 'Your own' },
    metric: { sleep: 'Sleep', mood: 'Mood', skin: 'Skin', energy: 'Energy', digestion: 'Digestion' },
    verdict: {
      up: '{{m}} looked better: {{b}} before, {{d}} during (out of 5)', down: '{{m}} looked lower: {{b}} before, {{d}} during (out of 5)',
      same: '{{m}}: no clear change', notEnough: '{{m}}: not enough logged days to tell',
    },
    honest: 'Only your own days, so this points the way and proves nothing.', ticks: 'You marked {{n}} of {{days}} days, so take it lightly.',
    empty: 'Pick one to start.',
  },
};
const hr = {
  exp: {
    try: 'Isprobaj nešto', start: 'Počni', save: 'Spremi', saved: 'Pokus spremljen', started: '{{name}} počinje', removed: '{{name}} uklonjeno', remove: 'Ukloni', stop: 'Završi sada',
    edit: 'Uredi {{name}}', name: 'Naziv', namePh: 'Na primjer, bez slatkog nakon večere', length: 'Koliko dugo', watch: 'Prati', tryOne: 'Isprobaj: {{name}}',
    weeks_one: '{{count}} tjedan', weeks_few: '{{count}} tjedna', weeks_other: '{{count}} tjedana', dayOf: 'Dan {{day}} od {{of}}', doneToday: 'Gotovo danas', tickToday: 'Danas napravljeno: {{name}}', over: 'Završeno', todayTitle: 'Pokusi',
    preset: { noDairy: 'Bez mliječnih proizvoda', magnesium: 'Magnezij navečer', noScreens: 'Bez ekrana nakon 22:00', earlyDinner: 'Ranija večera', skinProduct: 'Novi proizvod za njegu kože', custom: 'Vlastiti' },
    metric: { sleep: 'Spavanje', mood: 'Raspoloženje', skin: 'Koža', energy: 'Energija', digestion: 'Probava' },
    verdict: {
      up: '{{m}}: izgledalo je bolje, {{b}} prije, {{d}} tijekom (od 5)', down: '{{m}}: izgledalo je slabije, {{b}} prije, {{d}} tijekom (od 5)',
      same: '{{m}}: nema jasne promjene', notEnough: '{{m}}: premalo zabilježenih dana za zaključak',
    },
    honest: 'Samo tvoji dani, pa ovo samo upućuje i ništa ne dokazuje.', ticks: 'Označila si {{n}} od {{days}} dana, zato ovo uzmi s rezervom.',
    empty: 'Odaberi jedan za početak.',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
