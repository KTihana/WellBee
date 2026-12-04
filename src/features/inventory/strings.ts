import i18n from '../../i18n';

/** `inv` strings (EN/HR): Nutrition > Inventory, the shopping list and the Today use-soon line. */
const en = {
  inv: {
    useSoon: 'Use soon', use: 'Used', useName: 'Used {{name}}', used: '{{name}} used', fresh: 'Fresh', soon: 'Use soon', today: 'Use today',
    fridge: 'Fridge', freezer: 'Freezer', pantry: 'Pantry', empty: 'Nothing here yet.',
    last: 'Last day', tomorrow: 'Tomorrow', past: 'Past date', noDate: 'No date',
    days_one: '{{count}} day left', days_other: '{{count}} days left', weeks_one: '{{count}} week left', weeks_other: '{{count}} weeks left', months_one: '{{count}} month left', months_other: '{{count}} months left',
    addTo: 'Add to fridge or pantry', addPh: 'Add something', add: 'Add', added: '{{name}} added to {{place}}', scan: 'Scan', scanTitle: 'Scan a product',
    usualsFor: 'Your usuals', shopping: 'Shopping list', shoppingN: 'Shopping list ({{count}})', listPh: 'Add to the list', listAdded: '{{name}} added to the list', listEmpty: 'Nothing to buy.', listAddedN_one: '{{count}} item added to the list', listAddedN_other: '{{count}} items added to the list',
    anyStore: 'Any store', bought: 'Bought {{name}}', moved: '{{name}} moved to {{place}}', removeFromList: 'Remove {{name}} from the list',
    edit: 'Edit', where: 'Where', day: 'Use by', quantity: 'How many', save: 'Save', removeItem: 'Remove', removed: '{{name}} removed', saved: 'Saved',
    soonLine: 'Use {{names}} {{when}}', whenToday: 'today', whenTomorrow: 'tomorrow', whenBoth: 'soon',
    nudgeTo: 'Open Inventory', pcs: '×{{count}}',
  },
};
const hr = {
  inv: {
    useSoon: 'Iskoristi uskoro', use: 'Iskorišteno', useName: 'Iskorišteno: {{name}}', used: '{{name}} iskorišteno', fresh: 'Svježe', soon: 'Uskoro', today: 'Danas',
    fridge: 'Hladnjak', freezer: 'Zamrzivač', pantry: 'Smočnica', empty: 'Ovdje još nema ničega.',
    last: 'Zadnji dan', tomorrow: 'Sutra', past: 'Isteklo', noDate: 'Bez datuma',
    days_one: 'još {{count}} dan', days_few: 'još {{count}} dana', days_other: 'još {{count}} dana', weeks_one: 'još {{count}} tjedan', weeks_few: 'još {{count}} tjedna', weeks_other: 'još {{count}} tjedana', months_one: 'još {{count}} mjesec', months_few: 'još {{count}} mjeseca', months_other: 'još {{count}} mjeseci',
    addTo: 'Dodaj u hladnjak ili smočnicu', addPh: 'Dodaj nešto', add: 'Dodaj', added: '{{name}} dodano: {{place}}', scan: 'Skeniraj', scanTitle: 'Skeniraj proizvod',
    usualsFor: 'Tvoje uobičajeno', shopping: 'Popis za kupnju', shoppingN: 'Popis za kupnju ({{count}})', listPh: 'Dodaj na popis', listAdded: '{{name}} dodano na popis', listEmpty: 'Ništa za kupiti.', listAddedN_one: '{{count}} stavka dodana na popis', listAddedN_few: '{{count}} stavke dodane na popis', listAddedN_other: '{{count}} stavki dodano na popis',
    anyStore: 'Bilo koja trgovina', bought: 'Kupljeno: {{name}}', moved: '{{name}} premješteno: {{place}}', removeFromList: 'Ukloni {{name}} s popisa',
    edit: 'Uredi', where: 'Gdje', day: 'Iskoristiti do', quantity: 'Koliko', save: 'Spremi', removeItem: 'Ukloni', removed: '{{name}} uklonjeno', saved: 'Spremljeno',
    soonLine: 'Iskoristi {{names}} {{when}}', whenToday: 'danas', whenTomorrow: 'sutra', whenBoth: 'uskoro',
    nudgeTo: 'Otvori zalihe', pcs: '×{{count}}',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
