import i18n from '../../i18n';

/** `pending` strings (EN/HR): the "N products ready to add" card (a photo batch bundled with the app). */
const en = {
  pending: {
    title_one: '{{count}} product ready to add', title_other: '{{count}} products ready to add',
    ready_one: '{{count}} product ready', ready_other: '{{count}} products ready', review: 'Review',
    addAll: 'Add all', addSome: 'Add {{count}}', add: 'Add',
    later: 'Not now', dismiss: 'Dismiss',
    tick: 'Add {{name}}',
    shelf: { hair: 'Hair care', skin: 'Skin care', masks: 'Face masks', teeth: 'Teeth', supplements: 'Supplements' },
    slot: { morning: 'morning', food: 'with food', evening: 'evening' },
    noPregnancy: 'Not for pregnancy or breastfeeding',
    added_one: '{{count}} product added', added_other: '{{count}} products added',
  },
};
const hr = {
  pending: {
    title_one: '{{count}} proizvod spreman za dodavanje', title_few: '{{count}} proizvoda spremna za dodavanje', title_other: '{{count}} proizvoda spremno za dodavanje',
    ready_one: '{{count}} proizvod', ready_few: '{{count}} proizvoda', ready_other: '{{count}} proizvoda', review: 'Pregled',
    addAll: 'Dodaj sve', addSome: 'Dodaj ({{count}})', add: 'Dodaj',
    later: 'Ne sad', dismiss: 'Odbaci',
    tick: 'Dodaj: {{name}}',
    shelf: { hair: 'Njega kose', skin: 'Njega kože', masks: 'Maske za lice', teeth: 'Zubi', supplements: 'Dodaci' },
    slot: { morning: 'ujutro', food: 'uz obrok', evening: 'navečer' },
    noPregnancy: 'Nije za trudnoću i dojenje',
    added_one: 'Dodan je {{count}} proizvod', added_few: 'Dodana su {{count}} proizvoda', added_other: 'Dodano je {{count}} proizvoda',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
