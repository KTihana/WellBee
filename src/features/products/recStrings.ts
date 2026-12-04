import i18n from '../../i18n';

/** `prod.rec` strings (EN/HR): the shared Suggestions card of Skin, Hair and Teeth. */
const en = { title: 'Suggestions', none: 'Your shelf covers the basics.', why: 'Why?', notForMe: 'Not for me', add: 'Add {{name}}', addShort: 'Add', toShelf: 'Add to my shelf', toBuy: 'Add to shopping list', own: 'Add your own', spf: 'SPF {{n}}' };
const hr: typeof en = { title: 'Prijedlozi', none: 'Tvoja polica pokriva osnove.', why: 'Zašto?', notForMe: 'Ne treba mi', add: 'Dodaj: {{name}}', addShort: 'Dodaj', toShelf: 'Dodaj na moju policu', toBuy: 'Dodaj na popis za kupnju', own: 'Dodaj svoj proizvod', spf: 'SPF {{n}}' };
i18n.addResourceBundle('en', 'translation', { prod: { rec: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { prod: { rec: hr } }, true, true);
