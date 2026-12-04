import i18n from '../../i18n';

/** `hair.rec` strings (EN/HR): the Suggestions card on Hair care > Products. */
const en = {
  line: { noShampoo: 'Add a shampoo: you have none yet.', noConditioner: 'Add a conditioner: you have none yet.', noHeat: 'Add a heat protectant: you use heat tools and have none.' },
  because: {
    noShampoo: 'Shampoo the scalp rather than the whole length, and wash by how oily or dry your hair is.',
    noConditioner: 'Dermatologists recommend a conditioner after shampooing.',
    noHeat: 'Dermatologists advise a heat protectant with heat styling tools, on a low or medium setting.',
  },
};
const hr: typeof en = {
  line: { noShampoo: 'Dodaj šampon: još ga nemaš.', noConditioner: 'Dodaj regenerator: još ga nemaš.', noHeat: 'Dodaj zaštitu od topline: koristiš uređaje na toplinu, a nemaš je.' },
  because: {
    noShampoo: 'Šampon se nanosi na vlasište, a ne na cijelu dužinu kose; kosu peri prema tome koliko je masna ili suha.',
    noConditioner: 'Dermatolozi preporučuju regenerator nakon šampona.',
    noHeat: 'Dermatolozi savjetuju zaštitu od topline uz uređaje za oblikovanje, na niskoj ili srednjoj temperaturi.',
  },
};
i18n.addResourceBundle('en', 'translation', { hair: { rec: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { hair: { rec: hr } }, true, true);
