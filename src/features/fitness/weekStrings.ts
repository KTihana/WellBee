import i18n from '../../i18n';

/** `fit.pw`: the Plan tab's week strip and day card (EN / HR, HR informal "ti", feminine forms). */
const en = {
  wd: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  today: 'Today', restDay: 'Rest day', nothing: 'Nothing planned.', nothingDone: 'No workout this day.', planOne: 'Plan a workout', planTitle: 'Plan a workout', move: 'Move', skip: 'Skip', skipped: 'Skipped', unskip: "Don't skip", done: 'Done',
  moveTo: 'Move {{name}} to', thisDay: 'Just this day', everyWeek: 'Every week', scope: 'Change', routine: 'Routine',
  thisWeek: 'This week', bigOf: '{{n}} of {{goal}}', bigNone: '{{n}} done · no weekly goal', weekLine: '{{n}} of {{goal}} this week', weekNone: '{{n}} done this week', times_one: '{{count}} time', times_other: '{{count}} times', goal: 'Weekly goal', goalN: '{{n}} a week', noGoal: 'No goal',
  nextUp: 'Next up', nextLine: '{{day}}, {{name}}', prev: 'Last week', next: 'Next week',
  dayAria: '{{day}}: {{what}}', markPlanned: 'workout planned', markDone: 'done', markSkipped: 'skipped', markRest: 'rest day', more: 'more',
};
const hr = {
  wd: ['Po', 'Ut', 'Sr', 'Če', 'Pe', 'Su', 'Ne'],
  today: 'Danas', restDay: 'Dan odmora', nothing: 'Ništa nije planirano.', nothingDone: 'Bez treninga tog dana.', planOne: 'Planiraj trening', planTitle: 'Planiraj trening', move: 'Premjesti', skip: 'Preskoči', skipped: 'Preskočeno', unskip: 'Ne preskači', done: 'Gotovo',
  moveTo: 'Premjesti {{name}} na', thisDay: 'Samo ovaj dan', everyWeek: 'Svaki tjedan', scope: 'Promijeni', routine: 'Rutina',
  thisWeek: 'Ovaj tjedan', bigOf: '{{n}} od {{goal}}', bigNone: '{{n}} gotovo · bez tjednog cilja', weekLine: '{{n}} od {{goal}} ovaj tjedan', weekNone: '{{n}} gotovo ovaj tjedan', times_one: '{{count}} put', times_few: '{{count}} puta', times_other: '{{count}} puta', goal: 'Tjedni cilj', goalN: '{{n}} tjedno', noGoal: 'Bez cilja',
  nextUp: 'Sljedeće', nextLine: '{{day}}, {{name}}', prev: 'Prošli tjedan', next: 'Sljedeći tjedan',
  dayAria: '{{day}}: {{what}}', markPlanned: 'trening planiran', markDone: 'gotovo', markSkipped: 'preskočeno', markRest: 'dan odmora', more: 'još',
};
i18n.addResourceBundle('en', 'translation', { fit: { pw: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { fit: { pw: hr } }, true, true);
