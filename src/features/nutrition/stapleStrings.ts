import i18n from '../../i18n';

/** Daily staples (Brazil nut): the card on Today and Nutrition, the Why?, the Settings rows. */
const en = { staples: {
  title: 'Every day', perDay: '{{name}} · {{count}} a day', countDay: '{{count}} a day', tick: 'Ate {{name}}', why: 'Why?',
  added: '{{name}} added', removed: '{{name}} removed', off: '{{name}} removed from daily', amountSaved: 'Saved',
  lot: "That's a lot of selenium for one day.",
  whySe: 'One Brazil nut has roughly 50 to 90 µg of selenium, and it varies a lot from nut to nut. The adult reference intake is about 70 µg a day (EFSA). The upper limit is 255 µg a day (EFSA, 2023). One a day is a common way to cover it; more than 2 to 3 a day, regularly, can push you over the limit.',
  suppSe: 'Your {{name}} also has selenium; one nut may be enough on its own.',
  sources: 'Sources', efsa: 'EFSA 2023 opinion', nih: 'NIH ODS',
  settingsTitle: 'Daily foods', sheetTitle: 'Daily food', amount: 'How many a day', n: '{{count}}', remove: 'Remove from daily', done: 'Done',
  none: 'Nothing here. Add one below.', addOne: 'Add {{name}}', removeRow: 'Remove {{name}}',
} };
const hr = { staples: {
  title: 'Svaki dan', perDay: '{{name}} · {{count}} dnevno', countDay: '{{count}} dnevno', tick: 'Pojedeno: {{name}}', why: 'Zašto?',
  added: 'Dodano: {{name}}', removed: 'Uklonjeno: {{name}}', off: '{{name}}: uklonjeno iz dnevnih', amountSaved: 'Spremljeno',
  lot: 'To je puno selena za jedan dan.',
  whySe: 'Jedan brazilski orah ima otprilike 50 do 90 µg selena, a jako se razlikuje od oraha do oraha. Preporučeni dnevni unos za odrasle je oko 70 µg (EFSA). Gornja granica je 255 µg na dan (EFSA, 2023.). Jedan dnevno uobičajen je način da ga pokriješ; više od 2 do 3 dnevno, redovito, može te odvesti preko granice.',
  suppSe: 'Tvoj dodatak {{name}} također sadrži selen; jedan orah možda je dovoljan sam za sebe.',
  sources: 'Izvori', efsa: 'EFSA mišljenje 2023.', nih: 'NIH ODS',
  settingsTitle: 'Dnevna hrana', sheetTitle: 'Dnevna hrana', amount: 'Koliko dnevno', n: '{{count}}', remove: 'Ukloni iz dnevnih', done: 'Gotovo',
  none: 'Ovdje nema ničega. Dodaj ispod.', addOne: 'Dodaj: {{name}}', removeRow: 'Ukloni: {{name}}',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
