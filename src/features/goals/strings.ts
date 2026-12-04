import i18n from '../../i18n';

/** Goals with milestones (Me > Customize > My goals). */
const en = {
  goals: {
    add: 'Add a goal', newTitle: 'New goal', editTitle: 'Goal', type: 'Goal', target: 'Target', now: 'Now', name: 'Name', namePh: 'For example, run 10 km',
    milestones: 'Milestones', addMilestone: 'Add a milestone', milestone: 'Milestone', milestoneLabelPh: 'For example, run 5 km', remove: 'Remove', removeMilestone: 'Remove milestone',
    save: 'Save', saved: 'Goal saved', removed: 'Goal removed', reached: 'Milestone reached: {{what}}', of: '{{done}} of {{total}}', tickBy: 'Mark {{what}} as done',
    kind: { weight: 'Weight', steps: 'Steps', workouts: 'Workouts', sleep: 'Sleep', custom: 'Other' },
    named: { weight: 'Weight {{v}}', steps: 'Steps {{v}}', workouts: 'Workouts {{v}}', sleep: 'Sleep {{v}}' },
    unit: { weight: '{{n}} kg', steps: '{{n}} a day', workouts: '{{n}} a week' },
    nowIs: 'Now {{v}}',
  },
};
const hr = {
  goals: {
    add: 'Dodaj cilj', newTitle: 'Novi cilj', editTitle: 'Cilj', type: 'Cilj', target: 'Cilj', now: 'Sada', name: 'Naziv', namePh: 'Na primjer, trčati 10 km',
    milestones: 'Etape', addMilestone: 'Dodaj etapu', milestone: 'Etapa', milestoneLabelPh: 'Na primjer, trčati 5 km', remove: 'Ukloni', removeMilestone: 'Ukloni etapu',
    save: 'Spremi', saved: 'Cilj spremljen', removed: 'Cilj uklonjen', reached: 'Etapa postignuta: {{what}}', of: '{{done}} od {{total}}', tickBy: 'Označi {{what}} kao gotovo',
    kind: { weight: 'Težina', steps: 'Koraci', workouts: 'Treninzi', sleep: 'Spavanje', custom: 'Drugo' },
    named: { weight: 'Težina {{v}}', steps: 'Koraci {{v}}', workouts: 'Treninzi {{v}}', sleep: 'Spavanje {{v}}' },
    unit: { weight: '{{n}} kg', steps: '{{n}} dnevno', workouts: '{{n}} tjedno' },
    nowIs: 'Sada {{v}}',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
