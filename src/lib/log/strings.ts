import i18n from '../../i18n';

/** Strings for the logging layer, water and the search entry points. Registered here (not in en.json/hr.json) to keep this feature self-contained. */
const en = {
  log: {
    saved: 'Saved', updated: 'Updated', removed: 'Item removed', undo: 'Undo', undone: 'Undone', dismiss: 'Dismiss',
    save: 'Save', cancel: 'Cancel', delete: 'Remove', edit: 'Edit',
    more: 'More', less: 'Less', history: 'What changed', noHistory: 'No earlier versions yet.',
    error: 'Could not save. Is the app unlocked?', versionAt: '{{when}}',
  },
  water: {
    title: 'Water', add: 'Add a glass', added: '{{ml}} ml added', total: '{{ml}} ml today', empty: 'No water yet today. Tap + for a glass.', totalDay: '{{ml}} ml this day', emptyDay: 'No water on this day. Tap + to add a glass.',
    amount: 'How much (ml)', time: 'Time', date: 'Day', newTitle: 'Add water', editTitle: 'Edit water', removed: 'Water removed', removedMl: '{{ml}} ml removed', removeLast: 'Remove last glass', showList: 'Show glasses', hideList: 'Hide glasses', unit: 'ml',
  },
  search: { open: 'Search', shortcut: 'Search (Ctrl K)' },
};
const hr = {
  log: {
    saved: 'Spremljeno', updated: 'Ažurirano', removed: 'Stavka uklonjena', undo: 'Poništi', undone: 'Poništeno', dismiss: 'Zatvori',
    save: 'Spremi', cancel: 'Odustani', delete: 'Ukloni', edit: 'Uredi',
    more: 'Više', less: 'Manje', history: 'Što se promijenilo', noHistory: 'Još nema ranijih verzija.',
    error: 'Spremanje nije uspjelo. Je li aplikacija otključana?', versionAt: '{{when}}',
  },
  water: {
    title: 'Voda', add: 'Dodaj čašu', added: '{{ml}} ml dodano', total: '{{ml}} ml danas', empty: 'Danas još nema vode. Dodirni + za čašu.', totalDay: '{{ml}} ml ovaj dan', emptyDay: 'Nema vode za ovaj dan. Dodirni + za čašu.',
    amount: 'Koliko (ml)', time: 'Vrijeme', date: 'Dan', newTitle: 'Dodaj vodu', editTitle: 'Uredi vodu', removed: 'Voda uklonjena', removedMl: '{{ml}} ml uklonjeno', removeLast: 'Ukloni zadnju čašu', showList: 'Prikaži čaše', hideList: 'Sakrij čaše', unit: 'ml',
  },
  search: { open: 'Traži', shortcut: 'Traži (Ctrl K)' },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
