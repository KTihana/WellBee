import i18n from '../../i18n';

/** Exercise muscle names and the exercise picker (fitplan.*), EN + HR (informal "ti"). Used by the routine builder and the live workout. */
const en = {
  fitplan: {
    muscle: { quads: 'Quads', glutes: 'Glutes', hamstrings: 'Hamstrings', calves: 'Calves', chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', core: 'Core', hips: 'Hips', heart: 'Heart' },
    picker: { title: 'Pick an exercise', search: 'Search exercises', swaps: 'Easier or harder', all: 'All exercises', custom: 'Use "{{name}}"', cues: 'How', none: 'No match' },
  },
};
const hr = {
  fitplan: {
    muscle: { quads: 'Prednja strana bedara', glutes: 'Stražnjica', hamstrings: 'Stražnja strana bedara', calves: 'Listovi', chest: 'Prsa', back: 'Leđa', shoulders: 'Ramena', biceps: 'Biceps', triceps: 'Triceps', core: 'Trup', hips: 'Kukovi', heart: 'Srce' },
    picker: { title: 'Odaberi vježbu', search: 'Traži vježbe', swaps: 'Lakše ili teže', all: 'Sve vježbe', custom: 'Koristi "{{name}}"', cues: 'Kako', none: 'Nema rezultata' },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
