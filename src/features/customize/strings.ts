import i18n from '../../i18n';

const en = {
  nav: { customize: 'Customize' },
  customize: {
    sections: 'What shows on the nav bar', todayCards: 'What shows on Today', always: 'Always on',
    cards: {
      summary: "Today's summary", checkin: 'How are you feeling?', lastnight: 'Last night (Sleep)', period: 'Period',
      actions: 'Quick actions', plan: 'Your plan', care: 'Care routines', supplements: 'Supplements',
      staples: 'Daily foods', eaten: 'Eaten today', water: 'Water', habits: 'Habits',
      experiments: 'Experiments', peptides: 'Peptides',
    },
    goals: 'My goals', pregnancy: 'Pregnancy', water: 'Water', sleep: 'Sleep', useShort: 'Use {{value}}',
    hidden: 'This section is hidden.', show: 'Show it',
  },
};
const hr = {
  nav: { customize: 'Prilagodi' },
  customize: {
    sections: 'Što se prikazuje na izborniku', todayCards: 'Što se prikazuje na Danas', always: 'Uvijek uključeno',
    cards: {
      summary: 'Sažetak dana', checkin: 'Kako se osjećaš?', lastnight: 'Prošla noć (San)', period: 'Menstruacija',
      actions: 'Brzi unos', plan: 'Tvoj plan', care: 'Rutine njege', supplements: 'Dodaci prehrani',
      staples: 'Svakodnevna hrana', eaten: 'Pojedeno danas', water: 'Voda', habits: 'Navike',
      experiments: 'Eksperimenti', peptides: 'Peptidi',
    },
    goals: 'Moji ciljevi', pregnancy: 'Trudnoća', water: 'Voda', sleep: 'Spavanje', useShort: 'Koristi {{value}}',
    hidden: 'Ovaj je odjeljak skriven.', show: 'Prikaži',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
