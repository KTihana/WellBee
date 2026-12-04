import i18n from '../../i18n';

const en = { search: {
  placeholder: 'Search anything', label: 'Search', close: 'Close search', clear: 'Clear',
  recent: 'Recent', quick: 'Try', empty: 'Nothing found for "{{q}}". Try a gene, a food or a page.', hint: 'Esc to close',
  results_one: '{{count}} result', results_other: '{{count}} results',
  group: { action: 'Quick actions', nav: 'Pages and settings', dna: 'DNA markers', foods: 'Foods', logs: 'Your logs', recipes: 'Recipes', routines: 'Routines' },
  try: { water: 'Log water', mood: 'Mood', sleep: 'Sleep', steps: 'Steps', supplements: 'Supplements', skinAm: 'Skincare AM', skinPm: 'Skincare PM', weight: 'Weight', breathe: 'Breathe', grounding: 'Grounding', lookAround: 'Look around' },
} };
const hr = { search: {
  placeholder: 'Traži bilo što', label: 'Traži', close: 'Zatvori pretragu', clear: 'Očisti',
  recent: 'Nedavno', quick: 'Probaj', empty: 'Ništa nije pronađeno za "{{q}}". Probaj gen, namirnicu ili stranicu.', hint: 'Esc za zatvaranje',
  results_one: '{{count}} rezultat', results_few: '{{count}} rezultata', results_other: '{{count}} rezultata',
  group: { action: 'Brze radnje', nav: 'Stranice i postavke', dna: 'DNK markeri', foods: 'Namirnice', logs: 'Tvoji zapisi', recipes: 'Recepti', routines: 'Rutine' },
  try: { water: 'Dodaj vodu', mood: 'Raspoloženje', sleep: 'San', steps: 'Koraci', supplements: 'Suplementi', skinAm: 'Njega kože AM', skinPm: 'Njega kože PM', weight: 'Težina', breathe: 'Diši', grounding: 'Uzemljenje', lookAround: 'Pogledaj oko sebe' },
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
