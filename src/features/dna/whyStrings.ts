import i18n from '../../i18n';

/** `dna.why` strings (EN/HR): the "Why?" panel under a DNA-driven number. */
const en = {
  label: 'Why?', intro: 'Your DNA moves this from {{from}} to {{to}} {{unit}}.', see: 'See in DNA', evidence: '{{level}} evidence',
  note: 'A gentle nudge from research, not a diagnosis. The usual amount is {{from}} {{unit}}.',
};
const hr = {
  label: 'Zašto?', intro: 'Tvoja DNK pomiče ovo s {{from}} na {{to}} {{unit}}.', see: 'Vidi u DNK', evidence: 'Dokaz: {{level}}',
  note: 'Blagi poticaj iz istraživanja, ne dijagnoza. Uobičajena količina je {{from}} {{unit}}.',
};
i18n.addResourceBundle('en', 'translation', { dna: { why: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { dna: { why: hr } }, true, true);
