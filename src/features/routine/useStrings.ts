import i18n from '../../i18n';

/** "Use this routine" (Skin care and Hair care Plan): strings EN + HR. */
const en = { routine: { use: { go: 'Use this routine', on: 'On my Today', addedSkin: 'Morning and evening routines are on your Today', off: 'Taken off your Today' } } };
const hr = { routine: { use: { go: 'Koristi ovu rutinu', on: 'Prikaži na Danas', addedSkin: 'Jutarnja i večernja rutina sada su na tvom Danas', off: 'Uklonjeno s tvog Danas' } } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
