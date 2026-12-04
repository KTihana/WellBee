import i18n from '../../i18n';
import './strings.ts';

/** Masks tab of Skin care (EN + HR). Masks are occasional treats: gentle words, no streaks, no scores. */
const en = {
  skin: {
    mask: {
      title: 'Face masks', add: 'Add mask', empty: 'No face masks yet. They are a treat, not part of your routine.', edit: 'Edit {{name}}',
      used: 'Used', lastOne: 'Last one used: {{name}}', count: '×{{count}}', singleUse: 'Single use', fewer: 'One fewer', more1: 'One more', singleUseHint: 'A sheet or sachet is used up in one go. Off for a tube or jar.', usedFor: 'Used: {{name}}', logged: '{{name}} logged', leftNone: 'None left', left_one: '{{count}} left', left_other: '{{count}} left',
      sub: 'Just for treats', packLeft: 'How many are left', packPh: 'Not counted',
      historyTitle: 'Last used', none: 'No mask used yet.', agoToday: 'Today', agoYesterday: 'Yesterday', ago_one: '{{count}} day ago', ago_other: '{{count}} days ago',
      removeUse: 'Remove use of {{name}} on {{date}}', useRemoved: 'Removed', treat: 'Treat yourself? It has been a little while.',
      why: 'Why?', tipTitle: 'Masks are a treat, not a step',
      tip1: 'A mask is an extra for now and then. It is never part of your daily routine, so it will not show up in your Plan.',
      tip2: 'Pick a calm evening after cleansing. Keep it off a retinoid or an exfoliating acid night: two strong things on one evening can irritate.',
      tip3: 'Clay masks can dry the skin; follow any mask with your moisturiser. Rinse or pat in as the pack says.',
      onCal: 'Face mask: {{names}}',
    },
  },
};
const hr = {
  skin: {
    mask: {
      title: 'Maske za lice', add: 'Dodaj masku', empty: 'Još nemaš maski za lice. One su poslastica, ne dio rutine.', edit: 'Uredi {{name}}',
      used: 'Korišteno', lastOne: 'Zadnja iskorištena: {{name}}', count: '×{{count}}', singleUse: 'Za jednokratnu upotrebu', fewer: 'Jedna manje', more1: 'Jedna više', singleUseHint: 'Maska u maramici ili vrećica potroši se odjednom. Isključi za tubu ili staklenku.', usedFor: 'Korišteno: {{name}}', logged: '{{name}}: zabilježeno', left_one: 'Još {{count}}', left_few: 'Još {{count}}', left_other: 'Još {{count}}', leftNone: 'Nema više',
      sub: 'Samo za poslasticu', packLeft: 'Koliko ih je ostalo', packPh: 'Ne broji se',
      historyTitle: 'Zadnje korištenje', none: 'Još nisi koristila nijednu masku.', agoToday: 'Danas', agoYesterday: 'Jučer', ago_one: 'Prije {{count}} dan', ago_few: 'Prije {{count}} dana', ago_other: 'Prije {{count}} dana',
      removeUse: 'Ukloni korištenje: {{name}}, {{date}}', useRemoved: 'Uklonjeno', treat: 'Počasti se? Prošlo je malo vremena.',
      why: 'Zašto?', tipTitle: 'Maska je poslastica, ne korak rutine',
      tip1: 'Maska je dodatak za sada i onda. Nikad nije dio dnevne rutine, pa se ne pojavljuje u tvom planu.',
      tip2: 'Odaberi mirnu večer nakon čišćenja. Ne stavljaj je na večer s retinoidom ili kiselinom za pilinge: dvije jake stvari u jednoj večeri mogu iritirati.',
      tip3: 'Glinene maske mogu isušiti kožu; nakon svake maske nanesi hidratantnu kremu. Ispiri ili utapkaj prema uputama na pakiranju.',
      onCal: 'Maska za lice: {{names}}',
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
