import i18n from '../../i18n';

/** Extra `water` strings (EN/HR) for the glasses visual and the daily goal. Merged into the existing `water` group. */
const en = {
  glassesOf_one: '{{n}} of {{count}} glass · {{l}} L', glassesOf_other: '{{n}} of {{count}} glasses · {{l}} L',
  glassesMore_one: '{{count}} glass · {{l}} L', glassesMore_other: '{{count}} glasses · {{l}} L',
  glassesLabel: 'Glasses of water', setGlasses_one: 'Set water to {{count}} glass', setGlasses_other: 'Set water to {{count}} glasses',
  why: 'Why?',
  whyText: 'EFSA suggests about 2.0 L of water a day for women, about 80% of it from drinks. That is 1.6 L, roughly 7 glasses of 250 ml. Food covers the rest.',
  goal: 'Daily water goal', goalValue_one: '{{count}} glass', goalValue_other: '{{count}} glasses', goalLess: 'Fewer glasses', goalMore: 'More glasses',
};
const hr = {
  glassesOf_one: '{{n}} od {{count}} čaše · {{l}} L', glassesOf_few: '{{n}} od {{count}} čaše · {{l}} L', glassesOf_other: '{{n}} od {{count}} čaša · {{l}} L',
  glassesMore_one: '{{count}} čaša · {{l}} L', glassesMore_few: '{{count}} čaše · {{l}} L', glassesMore_other: '{{count}} čaša · {{l}} L',
  glassesLabel: 'Čaše vode', setGlasses_one: 'Postavi vodu na {{count}} čašu', setGlasses_few: 'Postavi vodu na {{count}} čaše', setGlasses_other: 'Postavi vodu na {{count}} čaša',
  why: 'Zašto?',
  whyText: 'EFSA preporučuje oko 2,0 L vode dnevno za žene, oko 80% iz pića. To je 1,6 L, otprilike 7 čaša od 250 ml. Ostatak dolazi iz hrane.',
  goal: 'Dnevni cilj vode', goalValue_one: '{{count}} čaša', goalValue_few: '{{count}} čaše', goalValue_other: '{{count}} čaša', goalLess: 'Manje čaša', goalMore: 'Više čaša',
};
i18n.addResourceBundle('en', 'translation', { water: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { water: hr }, true, true);
