import i18n from '../../i18n';

/** Diary meal sections + Today "Eaten today" card strings (EN + HR). */
const en = { food: { mealSplit: 'Protein, carbs and fat of this meal, {{kcal}} kcal',mealNone: 'Nothing yet', addTo: 'Add to {{meal}}', eatenToday: 'Eaten today', eatenNone: 'Nothing logged yet today.', logFood: 'Log food', seeAll: 'See all', total: '{{kcal}} kcal',
  moved: 'Moved to {{meal}}', remove: 'Remove', removeItem: 'Remove {{name}}',
  pickedUp: 'Picked up {{name}}', overMeal: 'Over {{meal}}', dropped: '{{name}} dropped', dragCancel: 'Move cancelled', saveBtn: 'Save', moveTo: 'Move to', optional: 'optional' } };
const hr = { food: { mealSplit: 'Bjelančevine, ugljikohidrati i masti ovog obroka, {{kcal}} kcal',mealNone: 'Još ništa', addTo: 'Dodaj u: {{meal}}', eatenToday: 'Pojedeno danas', eatenNone: 'Danas još ništa nije zapisano.', logFood: 'Zapiši hranu', seeAll: 'Prikaži sve', total: '{{kcal}} kcal',
  moved: 'Premješteno u {{meal}}', remove: 'Ukloni', removeItem: 'Ukloni {{name}}',
  pickedUp: 'Podignuto: {{name}}', overMeal: 'Iznad: {{meal}}', dropped: 'Spušteno: {{name}}', dragCancel: 'Premještanje otkazano', saveBtn: 'Spremi', moveTo: 'Premjesti u', optional: 'neobavezno' } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
