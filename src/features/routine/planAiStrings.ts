import i18n from '../../i18n/index.ts';

const en = {
  planAi: {
    title: 'Plan helper',
    ph: {
      skin: 'e.g. Make tonight a rest night, or switch to Gentle…',
      hair: 'e.g. Move wash day to Friday, or wash every 4 days…',
      teeth: 'e.g. Keep evening simple, or log morning done…',
      fitness: 'e.g. Move strength to Thu, or log 4,000 steps…',
    },
    chips: {
      skin: ['Rest night tonight', 'Make this week gentler', 'Log morning done'],
      hair: ['Move wash to tomorrow', 'Less pressure (When I wash)', 'Log washed today'],
      teeth: ['Keep evening simple', 'Log morning done', 'Log evening done'],
      fitness: ['Make this week lighter', 'Log 3,000 steps', 'Reschedule my week'],
    },
    send: 'Ask',
    thinking: 'Adjusting your plan…',
    apply: 'Apply {{count}}',
    applyOne: 'Apply change',
    applied: 'Updated your plan',
    dismiss: 'Clear',
  },
};

const hr = {
  planAi: {
    title: 'AI pomoćnik plana',
    ph: {
      skin: 'npr. Večeras odmor od aktiva, ili nježniji plan…',
      hair: 'npr. Pomakni pranje na petak, ili peri svaka 4 dana…',
      teeth: 'npr. Pojednostavi večer, ili označi jutro odrađeno…',
      fitness: 'npr. Pomakni trening na čet, ili dodaj 4000 koraka…',
    },
    chips: {
      skin: ['Večeras odmor', 'Nježniji tjedan', 'Označi jutro gotovo'],
      hair: ['Pomakni pranje na sutra', 'Bez rasporeda (Kad operem)', 'Označi oprano danas'],
      teeth: ['Jednostavnija večer', 'Označi jutro gotovo', 'Označi večer gotovu'],
      fitness: ['Lakši tjedan', 'Dodaj 3000 koraka', 'Prilagodi dane treninga'],
    },
    send: 'Pitaj',
    thinking: 'Prilagođavam plan…',
    apply: 'Primijeni ({{count}})',
    applyOne: 'Primijeni promjenu',
    applied: 'Plan je ažuriran',
    dismiss: 'Očisti',
  },
};

i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
