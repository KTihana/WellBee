import i18n from '../../i18n';

/** `food.scan` strings (EN/HR): barcode scan in the Add food sheet. */
const en = {
  food: {
    scan: {
      button: 'Scan', title: 'Scan a barcode', looking: 'Looking for a barcode', lookingUp: 'Looking it up...',
      typeIt: 'Type the number', number: 'Barcode number', find: 'Find', invalid: 'That number does not look right.',
      askTitle: 'Look up products online?', askText: 'Only the barcode is sent.', askYes: 'Yes', askDevice: 'Only on this device',
      denied: 'The camera is off for WellBee. Type the number instead.', noCamera: 'No camera found. Type the number instead.', failed: 'The camera did not start. Type the number instead.',
      insecure: 'The camera needs the secure address (https).',
      newTitle: 'New product', newName: 'Name', per100: 'Per 100 g', kcal: 'kcal', save: 'Save and continue', offline: 'Could not look it up right now.',
      veg: 'May not be vegetarian', why: 'Why?',
      vegWhy: {
        gelatin: 'The ingredients list gelatin, which comes from animals.',
        carmine: 'The ingredients list carmine (E120), a red colour made from insects.',
        rennet: 'The ingredients list animal rennet, used to make some cheeses.',
        animal: 'Open Food Facts marks an ingredient as not vegetarian. Check the pack.',
      },
    },
  },
};
const hr = {
  food: {
    scan: {
      button: 'Skeniraj', title: 'Skeniraj barkod', looking: 'Tražim barkod', lookingUp: 'Tražim proizvod...',
      typeIt: 'Upiši broj', number: 'Broj barkoda', find: 'Traži', invalid: 'Taj broj ne izgleda ispravno.',
      askTitle: 'Tražiti proizvode online?', askText: 'Šalje se samo barkod.', askYes: 'Da', askDevice: 'Samo na ovom uređaju',
      denied: 'Kamera je isključena za WellBee. Upiši broj.', noCamera: 'Kamera nije pronađena. Upiši broj.', failed: 'Kamera se nije pokrenula. Upiši broj.',
      insecure: 'Kamera treba sigurnu adresu (https).',
      newTitle: 'Novi proizvod', newName: 'Naziv', per100: 'Na 100 g', kcal: 'kcal', save: 'Spremi i nastavi', offline: 'Trenutno ne mogu pronaći proizvod.',
      veg: 'Možda nije vegetarijansko', why: 'Zašto?',
      vegWhy: {
        gelatin: 'U sastojcima je želatina, koja potječe od životinja.',
        carmine: 'U sastojcima je karmin (E120), crvena boja od kukaca.',
        rennet: 'U sastojcima je životinjsko sirilo, koje se koristi za neke sireve.',
        animal: 'Open Food Facts označava jedan sastojak kao nevegetarijanski. Provjeri pakiranje.',
      },
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
