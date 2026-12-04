import i18n from '../../i18n';

/** `dnarec` strings (EN/HR): the "Your DNA: ..." lines inside a Why? (Nutrition and Supplements). */
const en = {
  your: 'Your DNA', early: 'Early evidence (not used to change anything)',
  evidence: { strong: 'strong evidence', moderate: 'moderate evidence', preliminary: 'early evidence' },
  caffeine: 'Caffeine: aim for at most {{amount}} mg a day (usual {{baseline}} mg).',
  sugar: 'Free sugars: aim for under {{amount}} g a day (usual {{baseline}} g).',
  omega: 'Omega-3 (EPA and DHA): aim for about {{amount}} mg a day (usual {{baseline}} mg).',
  note: 'A gentle nudge from research, not a diagnosis. Blood tests come first.',
  suppSuggest: '{{name}}: suggested for you.', suppAvoid: '{{name}}: check before taking.',
};
const hr = {
  your: 'Tvoja DNK', early: 'Rani dokazi (ne mijenjaju ništa)',
  evidence: { strong: 'jak dokaz', moderate: 'umjeren dokaz', preliminary: 'rani dokaz' },
  caffeine: 'Kofein: do najviše {{amount}} mg dnevno (uobičajeno {{baseline}} mg).',
  sugar: 'Slobodni šećeri: ispod {{amount}} g dnevno (uobičajeno {{baseline}} g).',
  omega: 'Omega-3 (EPA i DHA): oko {{amount}} mg dnevno (uobičajeno {{baseline}} mg).',
  note: 'Blagi poticaj iz istraživanja, ne dijagnoza. Krvne pretrage imaju prednost.',
  suppSuggest: '{{name}}: preporuka za tebe.', suppAvoid: '{{name}}: provjeri prije uzimanja.',
};
i18n.addResourceBundle('en', 'translation', { dnarec: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { dnarec: hr }, true, true);
