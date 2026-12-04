import i18n from '../../i18n';

const en = { photoRem: { title: 'Progress photos: {{area}}', skin: 'skin', hair: 'hair', body: 'body', every: 'Monthly', dayToday: 'Photo day today', open: 'Open photos', added: 'Photo reminder on', off: 'Photo reminder off' } };
const hr = { photoRem: { title: 'Slike napretka: {{area}}', skin: 'koža', hair: 'kosa', body: 'tijelo', every: 'Mjesečno', dayToday: 'Danas je dan za slike', open: 'Otvori slike', added: 'Podsjetnik za slike uključen', off: 'Podsjetnik za slike isključen' } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
