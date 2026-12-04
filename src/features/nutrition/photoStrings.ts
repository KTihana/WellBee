import i18n from '../../i18n';

/** `food.photo` strings (EN/HR): photo food suggestions in the Add food sheet. */
const en = {
  food: {
    photo: {
      button: 'Suggest from a photo', looks: 'Looks like', none: 'None of these', preparing: 'Getting photo ready… {{pct}}%', looking: 'Looking…',
      unsupported: 'Photos are not available here. You can type instead.', missing: 'Photos are not set up on this server yet. You can type instead.', failed: 'The photo did not work. You can type instead.',
    },
  },
};
const hr = {
  food: {
    photo: {
      button: 'Prijedlog iz fotografije', looks: 'Izgleda kao', none: 'Ništa od ovoga', preparing: 'Pripremam fotografiju… {{pct}}%', looking: 'Gledam…',
      unsupported: 'Fotografije ovdje nisu dostupne. Možeš tipkati.', missing: 'Fotografije još nisu postavljene na ovom poslužitelju. Možeš tipkati.', failed: 'Fotografija nije uspjela. Možeš tipkati.',
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
