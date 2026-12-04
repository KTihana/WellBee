import i18n from '../../i18n';

const en = {
  today: {
    stress: {
      title: 'Stress',
      level: { none: 'None', low: 'Low', some: 'Some', high: 'High', veryHigh: 'Very high' },
      seg: { low: 'Low', medium: 'Medium', high: 'High' },
      saveMsg: 'Stress saved: {{level}}', clearMsg: 'Stress cleared',
    },
  },
  moodPatterns: {
    title: 'Mood patterns', link: 'Patterns', why: 'Why?',
    outcome: {
      lowMood: { more: 'Low mood more often', less: 'Low mood less often' },
      stressed: { more: 'Stress more often', less: 'Stress less often' },
    },
    when: {
      shortSleep: 'after nights under 6 h', poorSleep: 'after poor sleep', luteal: 'in the days before your period', workout: 'on workout days',
      active: 'on active days (8,000+ steps)', caffeineLate: 'on days with late caffeine', busy: 'on busy calendar days',
    },
    strength: { weak: 'Weak', moderate: 'Moderate', clear: 'Clear' },
    whyText: 'This compares your days with and without each thing, using only what you logged: your mood at the end of the day, your stress, your sleep, cycle, workouts, steps, caffeine and calendar. It is a pattern in your own data, not proof that one thing causes the other. A pattern only shows up once there are at least {{n}} days on both sides and a clear difference. "Weak", "moderate" and "clear" describe how big the difference is.',
    whyUnknown: 'Days where a thing was not logged are left out of that comparison.',
  },
};
const hr = {
  today: {
    stress: {
      title: 'Stres',
      level: { none: 'Nema', low: 'Blago', some: 'Umjereno', high: 'Visoko', veryHigh: 'Jako visoko' },
      seg: { low: 'Blago', medium: 'Umjereno', high: 'Visoko' },
      saveMsg: 'Stres spremljen: {{level}}', clearMsg: 'Stres uklonjen',
    },
  },
  moodPatterns: {
    title: 'Obrasci raspoloženja', link: 'Obrasci', why: 'Zašto?',
    outcome: {
      lowMood: { more: 'Slabije raspoloženje češće', less: 'Slabije raspoloženje rjeđe' },
      stressed: { more: 'Stres češće', less: 'Stres rjeđe' },
    },
    when: {
      shortSleep: 'nakon noći kraćih od 6 h', poorSleep: 'nakon lošeg sna', luteal: 'u danima prije menstruacije', workout: 'na dane treninga',
      active: 'na aktivne dane (8.000+ koraka)', caffeineLate: 'na dane s kasnom kavom', busy: 'na užurbane dane u kalendaru',
    },
    strength: { weak: 'Slab', moderate: 'Umjeren', clear: 'Jasan' },
    whyText: 'Ovo uspoređuje tvoje dane s tim i bez toga, samo prema onome što si unijela: raspoloženje na kraju dana, stres, spavanje, ciklus, treninge, korake, kofein i kalendar. To je obrazac u tvojim podacima, a ne dokaz da jedno uzrokuje drugo. Obrazac se pokazuje tek kad ima barem {{n}} dana s obje strane i jasne razlike. "Slab", "umjeren" i "jasan" opisuju koliko je razlika velika.',
    whyUnknown: 'Dani u kojima nešto nije uneseno izostavljeni su iz te usporedbe.',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
