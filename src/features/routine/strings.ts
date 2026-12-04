import i18n from '../../i18n';

/** `routine` strings (EN/HR): the parts Skin care and Hair care share (Today card, Next 7 days, progress, More, the editor). */
const en = {
  routine: {
    edit: 'Edit', done: 'Done', guide: 'Guide me', lazy: 'Lazy version', back: 'Back',
    home: { title: 'Skin, hair and teeth' },
    pick: { add: 'Add product', choose: 'Choose product', title: 'Choose {{type}}' },
    ready: { yours: 'Your routine', built_one: 'Built from {{count}} product', built_other: 'Built from {{count}} products', none: 'Add what you have', missing: 'Missing', add: 'Add', spares: 'Also on your shelf', swap: 'Use {{name}} instead' },
    step: { product: 'Product', editProduct: 'Edit product', addNew: 'Add new', add: 'Add step', edit: 'Edit {{name}}', moved: '{{name}} moved to {{when}}' },
    skipped: 'Skipped today', skip: 'Skip today', unskip: "Don't skip", also: 'Also today', routines: 'Your routines', everyDay: 'Every day', every: 'Every {{count}} days',
    steps_one: '{{count}} step', steps_other: '{{count}} steps', minutes: 'About {{n}} min', today: 'Routine', nothing: 'Nothing planned',
    next7: { title: 'Next 7 days', open: '{{day}}. Open the day.', basics: 'Just the basics', done: 'done', gentle: 'Gentle', settling: 'Settling' },
    progress: { trend: 'Last {{n}} days', photos: 'Progress photos', title: 'Trend' },
    plan: { week: 'Week', month: 'Month', routine: 'Your routine', add: 'Add routine' },
    body: { title: 'Body, lips and hands', add: 'Add {{name}}' },
    hist: { title: 'History', partial: 'some steps', compare: 'This month and last', thisMonth: 'This month', lastMonth: 'Last month', days: 'Routine days done', avg: 'Average check-in', morning: 'Morning', evening: 'Evening', done: 'done', skipped: 'skipped {{count}}', edit: 'Open the day' },
    dna: { yours: 'Your DNA', your: 'Your DNA:', early: 'Early evidence', spf: 'Daily SPF {{n}} or higher', vitc: 'A vitamin C serum in the morning', barrier: 'A barrier moisturiser (ceramides)', slow: 'Add strong actives slowly' },
    editor: {
      title: 'Edit routine', routine: 'Routine', done: 'Done', everyDay: 'Every day', auto: 'Automatic', days: 'Days', daysFor: 'Days for {{name}}', remove: 'Remove {{name}}', drag: 'Hold and drag {{name}} to move it',
      addFrom: 'Add from your shelf', empty: 'Nothing here yet.', extra: 'Extra routines', extraEmpty: 'A weekly mask, body care or anything else.', addRoutine: 'Add routine', newName: 'New routine',
      name: 'Name', products: 'Products', when: 'When', removeRoutine: 'Remove routine', more: 'More', less: 'Less', back: 'Back to suggested', backDone: 'Back to suggested',
      morning: 'Morning', evening: 'Evening', doneToday: 'Done today', stepRemoved: '{{name}} removed', routineAdded: 'Routine added', routineRemoved: 'Routine removed', routineSaved: 'Saved',
    },
  },
};
const hr = {
  routine: {
    edit: 'Uredi', done: 'Gotovo', guide: 'Vodi me', lazy: 'Lijena verzija', back: 'Natrag',
    home: { title: 'Koža, kosa i zubi' },
    pick: { add: 'Dodaj proizvod', choose: 'Odaberi proizvod', title: 'Odaberi: {{type}}' },
    ready: { yours: 'Tvoja rutina', built_one: 'Izrađeno od {{count}} proizvoda', built_few: 'Izrađeno od {{count}} proizvoda', built_other: 'Izrađeno od {{count}} proizvoda', none: 'Dodaj što imaš', missing: 'Nedostaje', add: 'Dodaj', spares: 'Još na tvojoj polici', swap: 'Koristi {{name}} umjesto toga' },
    step: { product: 'Proizvod', editProduct: 'Uredi proizvod', addNew: 'Dodaj novi', add: 'Dodaj korak', edit: 'Uredi: {{name}}', moved: '{{name}} premješteno: {{when}}' },
    skipped: 'Preskočeno danas', skip: 'Preskoči danas', unskip: 'Ne preskači', also: 'Još danas', routines: 'Tvoje rutine', everyDay: 'Svaki dan', every: 'Svakih {{count}} dana',
    steps_one: '{{count}} korak', steps_few: '{{count}} koraka', steps_other: '{{count}} koraka', minutes: 'Oko {{n}} min', today: 'Rutina', nothing: 'Ništa planirano',
    next7: { title: 'Sljedećih 7 dana', open: '{{day}}. Otvori dan.', basics: 'Samo osnove', done: 'gotovo', gentle: 'Nježno', settling: 'Smirivanje' },
    progress: { trend: 'Zadnjih {{n}} dana', photos: 'Fotografije napretka', title: 'Trend' },
    plan: { week: 'Tjedan', month: 'Mjesec', routine: 'Tvoja rutina', add: 'Dodaj rutinu' },
    body: { title: 'Tijelo, usne i ruke', add: 'Dodaj: {{name}}' },
    hist: { title: 'Povijest', partial: 'neki koraci', compare: 'Ovaj i prošli mjesec', thisMonth: 'Ovaj mjesec', lastMonth: 'Prošli mjesec', days: 'Dana s gotovom rutinom', avg: 'Prosječna prijava', morning: 'Jutro', evening: 'Večer', skipped: 'preskočeno {{count}}', done: 'gotovo', edit: 'Otvori dan' },
    dna: { yours: 'Tvoja DNK', your: 'Tvoja DNK:', early: 'Rani dokazi', spf: 'Svakodnevni SPF {{n}} ili viši', vitc: 'Serum s vitaminom C ujutro', barrier: 'Hidratantna krema za barijeru (ceramidi)', slow: 'Jake aktivne sastojke uvodi polako' },
    editor: {
      title: 'Uredi rutinu', routine: 'Rutina', done: 'Gotovo', everyDay: 'Svaki dan', auto: 'Automatski', days: 'Dani', daysFor: 'Dani za {{name}}', remove: 'Ukloni {{name}}', drag: 'Drži i povuci {{name}} za premještanje',
      addFrom: 'Dodaj s tvoje police', empty: 'Ovdje još nema ničega.', extra: 'Dodatne rutine', extraEmpty: 'Tjedna maska, njega tijela ili bilo što drugo.', addRoutine: 'Dodaj rutinu', newName: 'Nova rutina',
      name: 'Naziv', products: 'Proizvodi', when: 'Kada', removeRoutine: 'Ukloni rutinu', more: 'Više', less: 'Manje', back: 'Natrag na predloženo', backDone: 'Natrag na predloženo',
      morning: 'Ujutro', evening: 'Navečer', doneToday: 'Gotovo danas', stepRemoved: '{{name}} uklonjeno', routineAdded: 'Rutina dodana', routineRemoved: 'Rutina uklonjena', routineSaved: 'Spremljeno',
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
