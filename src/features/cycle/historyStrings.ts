import i18n from '../../i18n';

/** Past cycles page (cycle.history.*), EN + HR (informal "ti"). */
const en = {
  cycle: {
    history: {
      link: 'Past cycles', title: 'Past cycles', back: 'Cycle', edit: 'Edit this cycle',
      days_one: '{{count}} day', days_other: '{{count}} days',
      average: 'Average cycle', averagePeriod: 'Average period', shortest: 'Shortest', longest: 'Longest',
      current: 'Current', period: 'Period', flowAvg: 'Average flow', flowPeak: 'Peak flow', crampsPeak: 'Worst cramps', symptoms: 'Most logged',
      none: 'No finished cycles yet.', empty: 'Your past cycles will show up here.',
    },
  },
};
const hr = {
  cycle: {
    history: {
      link: 'Prošli ciklusi', title: 'Prošli ciklusi', back: 'Ciklus', edit: 'Uredi ovaj ciklus',
      days_one: '{{count}} dan', days_few: '{{count}} dana', days_other: '{{count}} dana',
      average: 'Prosječan ciklus', averagePeriod: 'Prosječna menstruacija', shortest: 'Najkraći', longest: 'Najdulji',
      current: 'Trenutni', period: 'Menstruacija', flowAvg: 'Prosječan tok', flowPeak: 'Najjači tok', crampsPeak: 'Najjači grčevi', symptoms: 'Najčešće',
      none: 'Još nema završenih ciklusa.', empty: 'Tvoji prošli ciklusi pojavit će se ovdje.',
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
