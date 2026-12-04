import i18n from '../../i18n';

const en = { sample: { banner: 'Sample data', exit: 'Back to my data', on: 'You are looking at made-up sample data. Your own data is safe and untouched.', title: 'Try with sample data', sub: 'Six months of made-up entries in a separate space. Your own data is not touched.', open: 'Open', note: 'Sample data. Nothing is saved, synced or backed up.' } };
const hr = { sample: { banner: 'Primjer podataka', exit: 'Natrag na moje podatke', on: 'Gledaš izmišljene primjere podataka. Tvoji podaci su sigurni i netaknuti.', title: 'Isprobaj s primjerom podataka', sub: 'Šest mjeseci izmišljenih zapisa u odvojenom prostoru. Tvoji podaci ostaju netaknuti.', open: 'Otvori', note: 'Probni podaci. Ništa se ne sprema, ne sinkronizira i ne arhivira.' } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
