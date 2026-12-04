import i18n from '../../i18n';

/** Editing one day of the skin routine (the day sheet): EN + HR. */
const en = { skin: { day: {
  only: 'Only this day', everyWd: ['Every Monday', 'Every Tuesday', 'Every Wednesday', 'Every Thursday', 'Every Friday', 'Every Saturday', 'Every Sunday'], saved: 'Day saved', backDone: 'Back to plan', back: 'Back to plan', edited: 'Changed for this day', add: 'Add step', pick: 'Add to this day', night: 'Evening', scope: 'Apply to',
  weekSaved: 'Weekly plan changed', pastNote: 'Past days can be ticked, not planned.',
} } };
const hr = { skin: { day: {
  only: 'Samo ovaj dan', everyWd: ['Svaki ponedjeljak', 'Svaki utorak', 'Svaku srijedu', 'Svaki četvrtak', 'Svaki petak', 'Svaku subotu', 'Svaku nedjelju'], saved: 'Dan spremljen', backDone: 'Vraćeno na plan', back: 'Natrag na plan', edited: 'Promijenjeno za ovaj dan', add: 'Dodaj korak', pick: 'Dodaj za ovaj dan', night: 'Večer', scope: 'Primijeni na',
  weekSaved: 'Tjedni plan promijenjen', pastNote: 'Prošle dane možeš označiti, ali ne planirati.',
} } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
