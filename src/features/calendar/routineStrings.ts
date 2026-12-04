import i18n from '../../i18n';

/** The routine sheet opened from the Calendar (EN + HR). */
const en = { calendar: { routine: {
  editDay: 'Edit this day',
  open: { skin: 'Open in Skincare', hair: 'Open in Hair care', teeth: 'Open in Teeth', fitness: 'Open in Fitness' },
  showSteps: 'Show steps',
  hideSteps: 'Hide steps',
  whatIncluded: 'What’s included',
} } };
const hr = { calendar: { routine: {
  editDay: 'Uredi ovaj dan',
  open: { skin: 'Otvori u Njezi kože', hair: 'Otvori u Njezi kose', teeth: 'Otvori u Zubima', fitness: 'Otvori u Fitnessu' },
  showSteps: 'Prikaži korake',
  hideSteps: 'Sakrij korake',
  whatIncluded: 'Što uključuje',
} } };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
