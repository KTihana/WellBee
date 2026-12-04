import i18n from '../../i18n';

/** Labs and Check-ups strings (EN + HR). */
const en = {
  labs: {
    add: 'Add a result', addOne: 'New result', sheetTitle: 'Add a result', editTitle: 'Edit result', pick: 'Which test?', value: 'Value', date: 'Date', note: 'Note', more: 'More', less: 'Less',
    save: 'Save', saved: '{{name}} saved: {{value}} {{unit}}', removed: '{{name}} removed', remove: 'Remove',
    glucoseLink: 'Fasting glucose is in Check‑ups', empty: 'No results yet. Add one when you have it.',
    range: { between: 'Usual range {{low}} to {{high}} {{unit}}', under: 'Usual range under {{high}} {{unit}}', atLeast: 'Usual range at least {{low}} {{unit}}' },
    flag: { normal: 'In range', low: 'Below range', high: 'Above range' },
    trend: { up: 'Up from last time', down: 'Down from last time', same: 'Same as last time' },
    history: 'History', why: 'Why?', sourceLine: 'Usual range from', sourceNote: 'Your lab prints its own range on the report; that one counts.', open: 'Edit {{name}} {{date}}', latest: 'Latest {{date}}',
    dnaLine: 'Your DNA says this test is worth checking now and then.', trendOf: 'Trend of {{name}}',
  },
  checkups: {
    title: 'Check-ups', why: 'Why?', suggested: 'Suggested', moreKinds: 'More check-ups', fewer: 'Fewer', add: 'Add', done: 'Done today', doneToast: '{{name}} done. Next: {{when}}', addedToast: 'Added {{name}}: {{when}}',
    last: 'Last {{date}}', never: 'Not done yet', next: 'Next {{date}}', now: 'Due now', soon: 'Due in {{count}} days', every: 'Every {{n}} months', everyYear: 'Every year', everyYears: 'Every {{n}} years',
    editTitle: 'Edit check-up', newTitle: 'Add check-up', addCheckup: 'Add check-up', name: 'Name', nextDate: 'Appointment / next date', addCal: 'Add to calendar', repeat: 'Repeat', lastDone: 'Last done', save: 'Save', saved: '{{name}} saved', removed: '{{name}} removed', remove: 'Remove', edit: 'Edit {{name}}', more: 'More', less: 'Less',
    intervals: { 6: '6 months', 12: '1 year', 24: '2 years', 36: '3 years' },
  },
};
const hr = {
  labs: {
    add: 'Dodaj nalaz', addOne: 'Novi nalaz', sheetTitle: 'Dodaj nalaz', editTitle: 'Uredi nalaz', pick: 'Koja pretraga?', value: 'Vrijednost', date: 'Datum', note: 'Bilješka', more: 'Više', less: 'Manje',
    save: 'Spremi', saved: '{{name}} spremljeno: {{value}} {{unit}}', removed: '{{name}} uklonjeno', remove: 'Ukloni',
    glucoseLink: 'Glukoza natašte je u Pregledima', empty: 'Još nema nalaza. Dodaj ga kad ga dobiješ.',
    range: { between: 'Uobičajeni raspon {{low}} do {{high}} {{unit}}', under: 'Uobičajeni raspon ispod {{high}} {{unit}}', atLeast: 'Uobičajeni raspon najmanje {{low}} {{unit}}' },
    flag: { normal: 'U rasponu', low: 'Ispod raspona', high: 'Iznad raspona' },
    trend: { up: 'Više nego prošli put', down: 'Manje nego prošli put', same: 'Isto kao prošli put' },
    history: 'Povijest', why: 'Zašto?', sourceLine: 'Uobičajeni raspon prema izvoru', sourceNote: 'Tvoj laboratorij na nalazu ispisuje vlastiti raspon; on je mjerodavan.', open: 'Uredi {{name}} {{date}}', latest: 'Zadnje {{date}}',
    dnaLine: 'Tvoja DNK kaže da je ovu pretragu dobro povremeno provjeriti.', trendOf: 'Kretanje: {{name}}',
  },
  checkups: {
    title: 'Pregledi', why: 'Zašto?', suggested: 'Prijedlozi', moreKinds: 'Još pregleda', fewer: 'Manje', add: 'Dodaj', done: 'Obavljeno danas', doneToast: '{{name}} obavljeno. Sljedeće: {{when}}', addedToast: 'Dodano {{name}}: {{when}}',
    last: 'Zadnji {{date}}', never: 'Još nije obavljeno', next: 'Sljedeći {{date}}', now: 'Vrijeme je', soon: 'Za {{count}} dana', every: 'Svakih {{n}} mjeseci', everyYear: 'Svake godine', everyYears: 'Svake {{n}} godine',
    editTitle: 'Uredi pregled', newTitle: 'Dodaj pregled', addCheckup: 'Dodaj pregled', name: 'Naziv', nextDate: 'Datum pregleda / sljedeći', addCal: 'Dodaj u kalendar', repeat: 'Ponavljanje', lastDone: 'Zadnji put', save: 'Spremi', saved: '{{name}} spremljeno', removed: '{{name}} uklonjeno', remove: 'Ukloni', edit: 'Uredi {{name}}', more: 'Više', less: 'Manje',
    intervals: { 6: '6 mjeseci', 12: '1 godina', 24: '2 godine', 36: '3 godine' },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
