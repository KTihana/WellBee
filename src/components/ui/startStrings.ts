import i18n from '../../i18n';

/** StartedField strings (EN + HR). */
const en = { startWhen: { label: 'Started', today: 'Today', date: 'Pick date', month: 'Month', year: 'Year', ago: 'Years ago', long: 'For years', years: 'years ago', monthOf: 'Month', yearOf: 'Year', day: 'Day' } };
const hr = { startWhen: { label: 'Početak', today: 'Danas', date: 'Odaberi datum', month: 'Mjesec', year: 'Godina', ago: 'Prije godina', long: 'Godinama', years: 'god. unatrag', monthOf: 'Mjesec', yearOf: 'Godina', day: 'Dan' } };
i18n.addResourceBundle('en', 'translation', en, true, false);
i18n.addResourceBundle('hr', 'translation', hr, true, false);
