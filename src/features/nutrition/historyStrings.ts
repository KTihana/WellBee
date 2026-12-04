import i18n from '../../i18n';

/** Strings for the Diary history (calories by day, 7 / 30 days), EN + HR. */
const en = { hist: {
  title: 'Calories by day', range: 'Range', days7: '7 days', days30: '30 days',
  chart: 'Calories per day, each bar split into protein, carbs and fat. The dashed line is that day\'s goal.',
  day: '{{date}}: {{kcal}} kcal, goal {{goal}}', dayOver: '{{date}}: {{kcal}} kcal, over the goal by {{over}}', dayEmpty: '{{date}}: nothing logged',
  avg: 'Avg {{kcal}} kcal', near: '{{near}} of {{n}} days near goal', empty: 'Log a few days and your averages show up here.',
  kcal: '{{kcal}} kcal', none: 'nothing logged', open: 'Open day', goal: 'Goal {{kcal}}', pAbbr: 'P', cAbbr: 'C', fAbbr: 'F',
  details: 'Details', sheetTitle: 'Averages over {{n}} days', sheetNote: 'Averages of the days you logged, against your daily targets.',
} };
const hr = { hist: {
  title: 'Kalorije po danima', range: 'Razdoblje', days7: '7 dana', days30: '30 dana',
  chart: 'Kalorije po danu, svaki stupac podijeljen na bjelančevine, ugljikohidrate i masti. Isprekidana crta je cilj tog dana.',
  day: '{{date}}: {{kcal}} kcal, cilj {{goal}}', dayOver: '{{date}}: {{kcal}} kcal, iznad cilja za {{over}}', dayEmpty: '{{date}}: ništa nije zapisano',
  avg: 'Prosjek {{kcal}} kcal', near: '{{near}} od {{n}} dana blizu cilja', empty: 'Zapiši nekoliko dana pa će se ovdje pojaviti tvoji prosjeci.',
  kcal: '{{kcal}} kcal', none: 'ništa nije zapisano', open: 'Otvori dan', goal: 'Cilj {{kcal}}', pAbbr: 'B', cAbbr: 'U', fAbbr: 'M',
  details: 'Detalji', sheetTitle: 'Prosjeci u {{n}} dana', sheetNote: 'Prosjeci dana koje si zapisala, prema tvojim dnevnim ciljevima.',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
