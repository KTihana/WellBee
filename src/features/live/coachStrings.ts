import i18n from '../../i18n';

/** Progress coach in live workouts (live.coach.*), EN + HR (informal "ti"). */
const en = {
  live: {
    coach: {
      ready: 'Ready for more? {{text}}', tryLoad: 'Try {{kg}} kg × {{lo}}–{{hi}}', tryReps: 'Try {{reps}} reps', tryKg: 'Try {{kg}} kg × {{reps}}', use: 'Use', useAria: 'Use this for all sets of {{name}}',
      why: {
        topOfRange: 'Every set reached {{hi}} reps last time ({{from}}). A small step up keeps you progressing, and the reps start again at {{lo}}.',
        topOfRangeReps: 'Every set reached {{hi}} reps last time. One more rep keeps you progressing.',
        belowRangeTwice: 'Reps were under {{lo}} two sessions in a row. A little lighter brings you back into {{lo}}–{{hi}}.',
        stalled: 'The numbers stayed the same for a few sessions. A lighter one lets you recover, then you build up again.',
      },
    },
    liftsUp_one: '{{count}} lift went up', liftsUp_other: '{{count}} lifts went up',
  },
};
const hr = {
  live: {
    coach: {
      ready: 'Spremna za više? {{text}}', tryLoad: 'Probaj {{kg}} kg × {{lo}}–{{hi}}', tryReps: 'Probaj {{reps}} pon.', tryKg: 'Probaj {{kg}} kg × {{reps}}', use: 'Primijeni', useAria: 'Primijeni na sve serije: {{name}}',
      why: {
        topOfRange: 'Zadnji put je svaka serija dosegla {{hi}} ponavljanja ({{from}}). Mali korak naviše te drži u napretku, a ponavljanja kreću ponovno od {{lo}}.',
        topOfRangeReps: 'Zadnji put je svaka serija dosegla {{hi}} ponavljanja. Još jedno ponavljanje te drži u napretku.',
        belowRangeTwice: 'Ponavljanja su dva treninga zaredom bila ispod {{lo}}. Malo lakše te vraća u raspon {{lo}}–{{hi}}.',
        stalled: 'Brojke se nekoliko treninga nisu mijenjale. Lakši trening pomaže oporavku, a onda opet gradiš.',
      },
    },
    liftsUp_one: '{{count}} vježba je napredovala', liftsUp_few: '{{count}} vježbe su napredovale', liftsUp_other: '{{count}} vježbi je napredovalo',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
