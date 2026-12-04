import i18n from '../../i18n';

/** Reminder strings (EN + HR): the "Remind me" field in the sheets, the Settings card and the notification text. */
const en = {
  reminders: {
    title: 'Reminders', remindMe: 'Remind me', when: 'When', pickTime: 'Pick a time to get a reminder',
    off0: 'At time', off10: '10 min before', off30: '30 min before', inMin: 'In {{n}} min',
    allow: 'Allow reminders', allowNote: 'Gentle nudges for the things you set a reminder on.',
    unsupported: 'This browser can’t show reminders here. Your choice is saved and will work in the app.',
    denied: 'Notifications are blocked for this site. Your choice is saved; allow them in the browser settings to get reminders.',
    openNote: 'Reminders show while WellBee is open.',
  },
};
const hr = {
  reminders: {
    title: 'Podsjetnici', remindMe: 'Podsjeti me', when: 'Kada', pickTime: 'Odaberi vrijeme za podsjetnik',
    off0: 'U vrijeme', off10: '10 min prije', off30: '30 min prije', inMin: 'Za {{n}} min',
    allow: 'Dopusti podsjetnike', allowNote: 'Nježni podsjetnici za ono za što ih uključiš.',
    unsupported: 'Ovaj preglednik ovdje ne može prikazati podsjetnike. Tvoj izbor je spremljen i radit će u aplikaciji.',
    denied: 'Obavijesti su blokirane za ovu stranicu. Tvoj izbor je spremljen; dopusti ih u postavkama preglednika.',
    openNote: 'Podsjetnici se prikazuju dok je WellBee otvoren.',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
