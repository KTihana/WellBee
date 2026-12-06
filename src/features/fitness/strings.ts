import i18n from '../../i18n';

/** `fit` strings (EN/HR, HR informal "ti"): the Fitness screens (Overview / Routines / Progress), the routine builder and the schedule sheet. */
const en = {
  tabs: { today: 'Today', plan: 'Plan', routines: 'Routines', progress: 'Progress', body: 'Body' },
  plan: { week: 'Your week', rest: 'Rest', restDay: 'Rest day', next: 'Next: {{day}}, {{name}}', thisWeek: 'This week', thisDay: 'Just this day', view: 'View', viewWeek: 'Week', viewMonth: 'Month', prevMonth: 'Last month', nextMonth: 'Next month', everyWeek: 'Every week', scope: 'Change', routine: 'Routine', moveTo: 'Move to', moveNamed: 'Move {{name}} to', moveMode: 'Move or swap', moveBtn: 'Move', swapBtn: 'Swap', changed: 'Plan changed', prev: 'Last week', nextWeek: 'Next week', did: 'done', doneOf: '{{done}} of {{of}} done', ex_one: '{{count}} ex', ex_other: '{{count}} ex', change: 'Change {{day}}' },
  streak: { title: 'Streak', current_other: '{{count}} weeks in a row', best_other: 'Best: {{count}} weeks' },
  photos: { title: 'Photos', add: 'Add photo', compare: 'Compare', before: 'Before', after: 'After', open: 'Photo from {{date}}', added: 'Photo saved' },
  body: { open: 'Open {{name}} chart', add: 'Add today', addTitle: 'Add today', saved: 'Saved', deleted: 'Measurement removed', weight: 'Weight', waist: 'Waist', hips: 'Hips', chest: 'Chest', arm: 'Arms', thigh: 'Thighs', fat: 'Body fat', workouts: 'Workouts', all: 'All measures', history: 'History', totalChange: 'Total change', start: 'Starting', current: 'Current', sinceLast: 'Since last log', toGoal: 'to goal', addMetric: 'Log {{name}}', noHistory: 'No measurements recorded yet.', deleteConfirm: 'Delete this measurement entry?', otherMeasures: 'Other measurements', lastVal: 'Last: {{val}}', changeHint: '{{delta}} from last' },
  new: 'New', newRoutine: 'New routine', edit: 'Edit', editNamed: 'Edit {{name}}', start: 'Start', schedule: 'Schedule', log: 'Log', today: 'Today',
  names: { leg: 'Leg day', full: 'Full body', knee: 'Knee-safe lower body', incline: 'Incline treadmill walk', easy: 'Easy walk' },
  count: { ex_one: '{{count}} exercise', ex_other: '{{count}} exercises', sets_one: '{{count}} set', sets_other: '{{count}} sets' },
  hero: {
    eyebrow: 'Next workout', today: 'Today', tomorrow: 'Tomorrow', what: '{{ex}}, {{sets}}', minutes: '{{min}} min', none: 'No routine yet',
    week_one: '{{count}} workout · {{min}} min this week', week_other: '{{count}} workouts · {{min}} min this week',
  },
  routines: { recommended: 'Recommended ({{count}})', title: 'Your routines', notScheduled: 'Not scheduled' },
  tips: {
    title: 'Training and your DNA', add: 'Add', added: 'Added',
    rep: 'Hip thrusts at {{min}} to {{max}} reps suit you', joint: 'Be kind to your joints: incline walks, not running', rest: 'Rest a day between hard sessions',
    addedWalk: '{{name}} added to your week',
    yourDna: 'Your DNA: {{gene}} ({{genotype}}) · {{level}} evidence', early: 'Early evidence', note: 'A gentle nudge from research, not a diagnosis.',
    lean: { power: 'Your genes lean towards power: heavier sets with fewer reps, plus a few sprints or jumps.', endurance: 'Your genes lean towards endurance: lighter weights, more reps.' },
  },
  cue: { rep: 'Your sweet spot is {{min}} to {{max}} reps', joint: 'Keep it slow and controlled, ease in' },
  week: { title: 'This week', min: '{{n}} min', aria: '{{n}} minutes of movement this week, by day' },
  recent: { title: 'Recent workouts', min: '{{n}} min' },
  rows: { done: 'Mark {{name}} done', sets: '{{done}} of {{of}} sets', today: 'Today: {{done}} of {{of}} done', ticked: '{{name}} done', unticked: '{{name}} not done', notDone: 'not done', week: 'This week', bar: '{{day}}: {{done}} of {{of}} exercises', barNone: '{{day}}: nothing planned' },
  builder: {
    title: 'New routine', editTitle: 'Edit routine', name: 'Routine name', namePh: 'Routine name', defaultName: 'My routine',
    dna: 'Picked for your DNA', basics: 'Popular exercises', starters: 'Quick starts', starter: { full: 'Full body', upper: 'Upper body', lower: 'Lower body', push: 'Push', pull: 'Pull', legs: 'Legs' }, group: { legs: 'Legs', push: 'Push', pull: 'Pull', core: 'Core' }, own: 'Write your own', ownPh: 'Exercise name',
    searchPh: 'Search or add an exercise', addNamed: 'Add "{{name}}"', suggested: 'Suggested', open: 'Edit {{name}}',
    last: 'Last: {{text}}', sets: 'Sets', reps: 'Reps', sec: 'Seconds', kg: 'kg', rest: 'Rest s', minutes: 'Minutes', save: 'Save routine', removeEx: 'Remove {{name}}',
  },
  sched: { title: 'Schedule {{name}}', off: 'Take off the calendar', toast: '{{name}} scheduled: {{when}}' },
  strength: { title: 'Strength', best: '{{name}}, best {{kg}} kg', add: 'Exercise', empty: 'Finish a workout with weights and your strength line shows up here.', none: 'No sets with weight in this time.', range: 'Time range', r1M: '1M', r3M: '3M', r1Y: '1Y' },
  weight: { title: 'Body weight', label: 'Weight', kg: '{{kg}} kg', none: 'Not logged yet', avg: 'Weekly average {{kg}} kg', goal: 'Goal {{kg}} kg', goalLabel: 'Goal weight in kg (optional)', dayLabel: 'Day', less: 'Fewer kg', more: 'More kg', toast: 'Weight: {{kg}} kg' },
  steps: { title: 'Steps', today: '{{n}} today', of: 'goal {{goal}} a day', add: '{{n}}', addAria: 'Add 1,000 steps', toast: 'Steps: +{{n}}', save: 'Save', cancel: 'Cancel', autoEnable: 'Auto-track steps from phone', autoOn: 'Auto-tracking from phone', autoDenied: 'Allow Physical activity in Android settings to auto-track steps.' },
  records: { title: 'Personal records', all: 'See all', less: 'Show fewer', empty: 'Your heaviest sets show up here.', value: '{{kg}} kg × {{reps}}' },
};
const hr = {
  tabs: { today: 'Danas', plan: 'Plan', routines: 'Rutine', progress: 'Napredak', body: 'Tijelo' },
  plan: { week: 'Tvoj tjedan', rest: 'Odmor', restDay: 'Dan odmora', next: 'Sljedeće: {{day}}, {{name}}', thisWeek: 'Ovaj tjedan', thisDay: 'Samo ovaj dan', view: 'Prikaz', viewWeek: 'Tjedan', viewMonth: 'Mjesec', prevMonth: 'Prošli mjesec', nextMonth: 'Sljedeći mjesec', everyWeek: 'Svaki tjedan', scope: 'Promijeni', routine: 'Rutina', moveTo: 'Premjesti na', moveNamed: 'Premjesti {{name}} na', moveMode: 'Premjesti ili zamijeni', moveBtn: 'Premjesti', swapBtn: 'Zamijeni', changed: 'Plan promijenjen', prev: 'Prošli tjedan', nextWeek: 'Sljedeći tjedan', did: 'gotovo', doneOf: '{{done}} od {{of}} gotovo', ex_one: '{{count}} vj.', ex_few: '{{count}} vj.', ex_other: '{{count}} vj.', change: 'Promijeni {{day}}' },
  streak: { title: 'Niz', current_one: '{{count}} tjedan zaredom', current_few: '{{count}} tjedna zaredom', current_other: '{{count}} tjedana zaredom', best_one: 'Najbolje: {{count}} tjedan', best_few: 'Najbolje: {{count}} tjedna', best_other: 'Najbolje: {{count}} tjedana' },
  photos: { title: 'Slike', add: 'Dodaj sliku', compare: 'Usporedi', before: 'Prije', after: 'Poslije', open: 'Slika od {{date}}', added: 'Slika spremljena' },
  body: { open: 'Otvori graf: {{name}}', add: 'Dodaj danas', addTitle: 'Dodaj danas', saved: 'Spremljeno', deleted: 'Mjerenje obrisano', weight: 'Težina', waist: 'Struk', hips: 'Bokovi', chest: 'Prsa', arm: 'Ruke', thigh: 'Bedra', fat: 'Tjelesna mast', workouts: 'Treninzi', all: 'Sve mjere', history: 'Povijest', totalChange: 'Ukupna promjena', start: 'Početno', current: 'Trenutno', sinceLast: 'Od zadnjeg zapisa', toGoal: 'do cilja', addMetric: 'Zapiši: {{name}}', noHistory: 'Još nema zabilježenih mjerenja.', deleteConfirm: 'Obrisati ovo mjerenje?', otherMeasures: 'Ostale mjere', lastVal: 'Zadnje: {{val}}', changeHint: '{{delta}} od zadnjeg' },
  new: 'Nova', newRoutine: 'Nova rutina', edit: 'Uredi', editNamed: 'Uredi {{name}}', start: 'Kreni', schedule: 'Zakaži', log: 'Zapiši', today: 'Danas',
  names: { leg: 'Dan za noge', full: 'Cijelo tijelo', knee: 'Donji dio tijela, nježno za koljena', incline: 'Hodanje na traci uz nagib', easy: 'Lagana šetnja' },
  count: { ex_one: '{{count}} vježba', ex_few: '{{count}} vježbe', ex_other: '{{count}} vježbi', sets_one: '{{count}} serija', sets_few: '{{count}} serije', sets_other: '{{count}} serija' },
  hero: {
    eyebrow: 'Sljedeći trening', today: 'Danas', tomorrow: 'Sutra', what: '{{ex}}, {{sets}}', minutes: '{{min}} min', none: 'Još nema rutine',
    week_one: '{{count}} trening · {{min}} min ovaj tjedan', week_few: '{{count}} treninga · {{min}} min ovaj tjedan', week_other: '{{count}} treninga · {{min}} min ovaj tjedan',
  },
  routines: { recommended: 'Preporučeno ({{count}})', title: 'Tvoje rutine', notScheduled: 'Nije zakazano' },
  tips: {
    title: 'Trening i tvoja DNA', add: 'Dodaj', added: 'Dodano',
    rep: 'Potisak kukovima s {{min}} do {{max}} ponavljanja ti odgovara', joint: 'Čuvaj zglobove: hod uzbrdo, ne trčanje', rest: 'Odmori dan između teških treninga',
    addedWalk: '{{name}} je dodano u tvoj tjedan',
    yourDna: 'Tvoja DNK: {{gene}} ({{genotype}}) · dokaz: {{level}}', early: 'Rani dokazi', note: 'Blagi poticaj iz istraživanja, ne dijagnoza.',
    lean: { power: 'Tvoji geni naginju snazi: teže serije s manje ponavljanja, uz nekoliko sprintova ili skokova.', endurance: 'Tvoji geni naginju izdržljivosti: lakši utezi, više ponavljanja.' },
  },
  cue: { rep: 'Tvoj najbolji raspon je {{min}} do {{max}} ponavljanja', joint: 'Polako i kontrolirano, uđi lagano' },
  week: { title: 'Ovaj tjedan', min: '{{n}} min', aria: '{{n}} minuta kretanja ovaj tjedan, po danima' },
  recent: { title: 'Nedavni treninzi', min: '{{n}} min' },
  rows: { done: 'Označi {{name}} kao gotovo', sets: '{{done}} od {{of}} serija', today: 'Danas: {{done}} od {{of}} gotovo', ticked: '{{name}} gotovo', unticked: '{{name}} nije gotovo', notDone: 'nije gotovo', week: 'Ovaj tjedan', bar: '{{day}}: {{done}} od {{of}} vježbi', barNone: '{{day}}: ništa planirano' },
  builder: {
    title: 'Nova rutina', editTitle: 'Uredi rutinu', name: 'Naziv rutine', namePh: 'Naziv rutine', defaultName: 'Moja rutina',
    dna: 'Odabrano za tvoju DNA', basics: 'Popularne vježbe', starters: 'Brzi start', starter: { full: 'Cijelo tijelo', upper: 'Gornji dio tijela', lower: 'Donji dio tijela', push: 'Potisak', pull: 'Povlačenje', legs: 'Noge' }, group: { legs: 'Noge', push: 'Potisak', pull: 'Povlačenje', core: 'Trup' }, own: 'Upiši svoju', ownPh: 'Naziv vježbe',
    searchPh: 'Traži ili dodaj vježbu', addNamed: 'Dodaj "{{name}}"', suggested: 'Predloženo', open: 'Uredi {{name}}',
    last: 'Zadnji put: {{text}}', sets: 'Serije', reps: 'Ponavlj.', sec: 'Sekunde', kg: 'kg', rest: 'Odmor s', minutes: 'Minute', save: 'Spremi rutinu', removeEx: 'Ukloni {{name}}',
  },
  sched: { title: 'Zakaži {{name}}', off: 'Skini s kalendara', toast: '{{name}} zakazano: {{when}}' },
  strength: { title: 'Snaga', best: '{{name}}, najbolje {{kg}} kg', add: 'Vježba', empty: 'Završi trening s utezima i tvoja linija snage pojavit će se ovdje.', none: 'Nema serija s utegom u ovom razdoblju.', range: 'Razdoblje', r1M: '1 mj', r3M: '3 mj', r1Y: '1 g' },
  weight: { title: 'Tjelesna težina', label: 'Težina', kg: '{{kg}} kg', none: 'Još nije zapisano', avg: 'Tjedni prosjek {{kg}} kg', goal: 'Cilj {{kg}} kg', goalLabel: 'Ciljna težina u kg (neobavezno)', dayLabel: 'Dan', less: 'Manje kg', more: 'Više kg', toast: 'Težina: {{kg}} kg' },
  steps: { title: 'Koraci', today: '{{n}} danas', of: 'cilj {{goal}} dnevno', add: '{{n}}', addAria: 'Dodaj 1000 koraka', toast: 'Koraci: +{{n}}', save: 'Spremi', cancel: 'Odustani', autoEnable: 'Automatski broji korake s mobitela', autoOn: 'Automatsko brojanje s mobitela', autoDenied: 'Dopusti Fizičku aktivnost u postavkama Androida za automatsko brojanje.' },
  records: { title: 'Osobni rekordi', all: 'Prikaži sve', less: 'Prikaži manje', empty: 'Tvoje najteže serije pojavit će se ovdje.', value: '{{kg}} kg × {{reps}}' },
};
i18n.addResourceBundle('en', 'translation', { fit: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { fit: hr }, true, true);
