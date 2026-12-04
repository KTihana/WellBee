import i18n from '../../i18n';

/** `dnaBadge` strings (EN/HR): the small DNA badge and its popover. */
const en = {
  label: 'Changed by your DNA', change: 'Default {{from}} → {{to}} with your DNA', see: 'See in DNA', note: 'A gentle nudge from research, not a diagnosis.',
};
const hr = {
  label: 'Promijenjeno zbog tvoje DNK', change: 'Zadano {{from}} → {{to}} s tvojom DNK', see: 'Vidi u DNK', note: 'Blagi poticaj iz istraživanja, ne dijagnoza.',
};
i18n.addResourceBundle('en', 'translation', { dnaBadge: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { dnaBadge: hr }, true, true);
