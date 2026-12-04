import i18n from '../../i18n';

/** `skin.rec` strings (EN/HR): the Suggestions card on Skincare > Products. Every Why? names its source. */
const en = {
  title: 'Suggestions', none: 'Your shelf covers the basics.', why: 'Why?', notForMe: 'Not for me', toList: 'List', toShelf: 'Add {{name}} to my shelf', toBuy: 'Add {{name}} to the shopping list',
  line: {
    noSpf: 'Add an SPF 50 sunscreen: you have none for mornings.',
    lowSpf: 'Add an SPF 30+ sunscreen: your SPF is under 30.',
    noCleanser: 'Add a gentle cleanser: you have none yet.',
    noMoisturiser: 'Add a moisturiser: you have none yet.',
    noMoisturiserDry: 'Add a moisturiser: your skin is dry and you have none yet.',
  },
  because: {
    noSpf: 'The NHS says a sunscreen should be SPF 30 or higher with at least 4-star UVA protection.',
    lowSpf: 'The NHS says a sunscreen should be SPF 30 or higher with at least 4-star UVA protection.',
    noCleanser: 'A routine starts with washing your face, then moisturiser and sunscreen.',
    noMoisturiser: 'A routine goes cleanser, moisturiser, then sunscreen; moisturiser also helps dry skin.',
  },
  src: { nhs: 'NHS: sunscreen and sun safety', order: 'AAD: product order', dry: 'AAD: dry skin tips' },
  spf: 'SPF {{n}}',
};
const hr: typeof en = {
  title: 'Prijedlozi', none: 'Tvoja polica pokriva osnove.', why: 'Zašto?', notForMe: 'Ne treba mi', toList: 'Popis', toShelf: 'Dodaj {{name}} na policu', toBuy: 'Dodaj {{name}} na popis za kupnju',
  line: {
    noSpf: 'Dodaj kremu za sunce SPF 50: nemaš ništa za jutro.',
    lowSpf: 'Dodaj kremu za sunce SPF 30+: tvoj SPF je ispod 30.',
    noCleanser: 'Dodaj blagi čistač: još ga nemaš.',
    noMoisturiser: 'Dodaj hidratantnu kremu: još je nemaš.',
    noMoisturiserDry: 'Dodaj hidratantnu kremu: koža ti je suha, a još je nemaš.',
  },
  because: {
    noSpf: 'NHS navodi da krema za sunce treba imati SPF 30 ili viši i barem 4 zvjezdice UVA zaštite.',
    lowSpf: 'NHS navodi da krema za sunce treba imati SPF 30 ili viši i barem 4 zvjezdice UVA zaštite.',
    noCleanser: 'Rutina počinje pranjem lica, zatim hidratantna krema i krema za sunce.',
    noMoisturiser: 'Rutina ide ovim redom: čistač, hidratantna krema, krema za sunce; hidratantna krema pomaže i suhoj koži.',
  },
  src: { nhs: 'NHS: krema za sunce i sigurnost na suncu', order: 'AAD: redoslijed proizvoda', dry: 'AAD: savjeti za suhu kožu' },
  spf: 'SPF {{n}}',
};
i18n.addResourceBundle('en', 'translation', { skin: { rec: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { skin: { rec: hr } }, true, true);
