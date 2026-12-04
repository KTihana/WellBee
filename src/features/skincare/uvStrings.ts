import i18n from '../../i18n';

/** `uv` strings (EN/HR): the Today UV chip, its sheet and the Live UV setting. */
const en = {
  cat: { low: 'Low', moderate: 'Moderate', high: 'High', veryHigh: 'Very high', extreme: 'Extreme' },
  chip: 'UV {{n}} · {{cat}}', chipSpf: 'UV {{n}} · SPF {{spf}}+', aria: 'UV {{n}}, {{cat}}. Open details', ariaSpf: 'UV {{n}}, wear SPF {{spf}} or higher. Open details',
  title: 'UV today', now: 'Now', peak: 'Peak', peakAt: '{{n}} at {{time}}', hourly: 'UV by hour',
  who: 'WHO advises sun protection from UV 3.', clouds: 'Clouds block some UV, not all.',
  routine: 'Skincare routine', updated: 'Updated {{time}}', credit: 'Weather data by Open-Meteo.com',
  locate: 'Show UV where I am', noData: 'No UV data right now.', denied: 'Location is blocked in your browser settings.', unsupported: 'Location is not available here.', error: 'Could not get your location.',
  setting: 'Live UV', forget: 'Forget location',
  skippedSpf: 'UV {{n}} today, clouds let most UV through. (WHO)',
};
const hr: typeof en = {
  cat: { low: 'Nizak', moderate: 'Umjeren', high: 'Visok', veryHigh: 'Vrlo visok', extreme: 'Ekstreman' },
  chip: 'UV {{n}} · {{cat}}', chipSpf: 'UV {{n}} · SPF {{spf}}+', aria: 'UV {{n}}, {{cat}}. Otvori detalje', ariaSpf: 'UV {{n}}, nosi SPF {{spf}} ili viši. Otvori detalje',
  title: 'UV danas', now: 'Sada', peak: 'Vrhunac', peakAt: '{{n}} u {{time}}', hourly: 'UV po satima',
  who: 'SZO preporučuje zaštitu od sunca od UV-a 3.', clouds: 'Oblaci zaustavljaju dio UV zračenja, ali ne sve.',
  routine: 'Rutina njege kože', updated: 'Ažurirano {{time}}', credit: 'Vremenski podaci: Open-Meteo.com',
  locate: 'Prikaži UV gdje sam', noData: 'Trenutno nema UV podataka.', denied: 'Lokacija je blokirana u postavkama preglednika.', unsupported: 'Lokacija nije dostupna.', error: 'Lokaciju nije moguće dobiti.',
  setting: 'UV uživo', forget: 'Zaboravi lokaciju',
  skippedSpf: 'UV danas {{n}}, oblaci propuštaju većinu UV zraka. (SZO)',
};
i18n.addResourceBundle('en', 'translation', { uv: en }, true, true);
i18n.addResourceBundle('hr', 'translation', { uv: hr }, true, true);
