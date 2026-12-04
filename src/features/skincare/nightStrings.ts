import i18n from '../../i18n';

/** Evening night chips and the day sheet's edit choices: EN + HR. */
const en = { skin: { night: { rest: 'Recovery', restLine: 'Rest night', show: 'Show {{day}}' }, legend: { done: 'Done', edited: 'Edited' },
  level: { title: 'Skin tolerance', gentle: 'Gentle', standard: 'Standard', experienced: 'Experienced', set: 'Skin tolerance: {{level}}', nightsWk_one: '{{count}} night a week', nightsWk_other: '{{count}} nights a week', daysWk_one: '{{count}} day a week', daysWk_other: '{{count}} days a week', why: 'Why?', whyText: 'With years of experience, many people tolerate azelaic acid daily and a retinoid most nights. Keep one recovery night, and wear SPF every day: it matters more with a frequent retinoid.', preg: 'Retinoids stay out while trying or pregnant.' } } };
const hr = { skin: { night: { rest: 'Odmor', restLine: 'Večer odmora', show: 'Prikaži: {{day}}' }, legend: { done: 'Gotovo', edited: 'Uređeno' },
  level: { title: 'Tolerancija kože', gentle: 'Nježno', standard: 'Standardno', experienced: 'Iskusna koža', set: 'Podnošljivost kože: {{level}}', nightsWk_one: '{{count}} večer tjedno', nightsWk_few: '{{count}} večeri tjedno', nightsWk_other: '{{count}} večeri tjedno', daysWk_one: '{{count}} dan tjedno', daysWk_few: '{{count}} dana tjedno', daysWk_other: '{{count}} dana tjedno', why: 'Zašto?', whyText: 'Uz višegodišnje iskustvo mnogi dobro podnose azelainsku kiselinu svaki dan i retinoid većinu večeri. Zadrži jednu večer odmora i svaki dan nanesi SPF: uz čest retinoid je još važniji.', preg: 'Retinoidi ostaju izostavljeni dok pokušavaš zatrudnjeti ili si trudna.' } } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
