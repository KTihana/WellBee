import i18n from '../../i18n';
import valuesEn from './values.en.json';
import valuesHr from './values.hr.json';
import storyEn from './story.en.json';
import storyHr from './story.hr.json';
import chgEn from './changes.en.json';
import chgHr from './changes.hr.json';

/**
 * Full-sentence texts for every rule value (slug) the marker DB can emit: `dna.val.<slug>`. They live in the lazy DNA chunk, not in the
 * main bundle. A test (dna.test.ts) fails when a slug used in src/data/dna/markers.json has no entry in both files.
 * `dna.story.items.<key>` holds the "In short" texts (story.ts picks the keys).
 */
i18n.addResourceBundle('en', 'translation', { dna: { val: valuesEn, story: { items: storyEn }, chg: chgEn } }, true, true);
i18n.addResourceBundle('hr', 'translation', { dna: { val: valuesHr, story: { items: storyHr }, chg: chgHr } }, true, true);
