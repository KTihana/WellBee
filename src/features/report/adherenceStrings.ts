import i18n from '../../i18n';

/** Words for "how often she did something", shared by every section of the doctor report (src/lib/adherence.ts). */
const en = { report: { adh: {
  every: 'every day since {{date}}', partial: '{{n}} of {{days}} days (since {{date}})', twice: 'twice a day on {{n}} of {{days}} days',
  skipped_one: '{{count}} day left out on purpose, not counted', skipped_other: '{{count}} days left out on purpose, not counted',
  tracked_one: 'tracked for {{count}} day', tracked_other: 'tracked for {{count}} days',
} } };
const hr = { report: { adh: {
  every: 'svaki dan od {{date}}', partial: '{{n}} od {{days}} dana (od {{date}})', twice: 'dvaput dnevno u {{n}} od {{days}} dana',
  skipped_one: '{{count}} dan namjerno izostavljen, ne računa se', skipped_few: '{{count}} dana namjerno izostavljena, ne računaju se', skipped_other: '{{count}} dana namjerno izostavljeno, ne računa se',
  tracked_one: 'praćeno {{count}} dan', tracked_few: 'praćeno {{count}} dana', tracked_other: 'praćeno {{count}} dana',
} } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
