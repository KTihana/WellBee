import i18n from '../../i18n';

/** Just calories strings (EN + HR). */
const en = { food: {
  quick: {
    button: 'Just calories', title: 'Just calories', kcal: 'Calories', name: 'Name', namePh: 'Optional', fallback: 'Quick calories', row: 'Just calories', protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)',
    recent: 'Your quick adds', add: 'Add to {{meal}}',
  },
} };
const hr = { food: {
  quick: {
    button: 'Samo kalorije', title: 'Samo kalorije', kcal: 'Kalorije', name: 'Naziv', namePh: 'Neobavezno', fallback: 'Brzi unos kalorija', row: 'Samo kalorije', protein: 'Bjelančevine (g)', carbs: 'Ugljikohidrati (g)', fat: 'Masti (g)',
    recent: 'Tvoji brzi unosi', add: 'Dodaj u: {{meal}}',
  },
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
