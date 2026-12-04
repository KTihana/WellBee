import i18n from '../../i18n';

/** Hair care, Microneedling tab (EN + HR): scalp microneedling for hair growth. The shared card labels come from skin.treat.*. */
const en = { hair: { needle: {
  logged: 'Scalp session logged', removed: 'Scalp session removed', calTitle: 'Scalp microneedling',
  calm: 'Scalp is calm.', settling: 'No minoxidil on {{date}}; it restarts 24 hours later.',
  note: 'Low-quality, short studies; no standard protocol yet.',
  title: 'Needle depth guide', stepsTitle: 'How the studies did it', minoxidilTitle: 'With minoxidil', goodTitle: 'Good to know',
} } };
const hr = { hair: { needle: {
  logged: 'Seansa vlasišta spremljena', removed: 'Seansa vlasišta uklonjena', calTitle: 'Mikroigličanje vlasišta',
  calm: 'Vlasište je mirno.', settling: 'Bez minoksidila {{date}}; nastavlja se 24 sata kasnije.',
  note: 'Studije niske kvalitete i kratke; standardni protokol još ne postoji.',
  title: 'Vodič za dubinu igle', stepsTitle: 'Kako su to radile studije', minoxidilTitle: 'Uz minoksidil', goodTitle: 'Dobro je znati',
} } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
