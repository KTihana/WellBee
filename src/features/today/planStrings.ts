import i18n from '../../i18n';

/** Phase adjustments in Today's plan (today.phase.*), EN + HR (informal "ti"). */
const en = {
  today: {
    phase: {
      keep: 'Keep original', hide: 'Hide',
      lighter: {
        title: 'Easy walk or stretch', instead: 'Instead of {{title}}', tag: 'Lighter today',
        heavyFlow: 'A heavy flow day is a good day to take it easy. Studies find you can train hard in any phase, so go by how you feel: on days of low energy or pain, something gentler is fine.',
        lateLuteal: 'Studies find little difference in training by cycle phase, and the evidence is low quality. Just before a period many women feel flatter, so a gentler session is a kind option if that is you.',
      },
      windDown: { tag: '15 min earlier', shortSleep: 'Adults do best with 7 or more hours of sleep. After a shorter night, starting to wind down earlier helps you get closer to that tonight.' },
      ironMeal: { title: 'Iron-rich idea: lentils, tofu or pumpkin seeds with peppers or citrus.', tag: 'Idea for today', menstrual: 'Bleeding loses some iron, and vitamin C helps your body absorb iron from plants. Tea and coffee with the meal can lower it.' },
    },
  },
};
const hr = {
  today: {
    phase: {
      keep: 'Zadrži original', hide: 'Sakrij',
      lighter: {
        title: 'Lagana šetnja ili istezanje', instead: 'Umjesto: {{title}}', tag: 'Lakše danas',
        heavyFlow: 'Dan jakog krvarenja dobar je dan za opuštenije. Istraživanja pokazuju da se može trenirati snažno u bilo kojoj fazi, pa se vodi time kako se osjećaš: kad je energije malo ili boli, nešto nježnije posve je u redu.',
        lateLuteal: 'Istraživanja nalaze malu razliku u treningu po fazama ciklusa, a dokazi su slabe kvalitete. Neposredno prije menstruacije mnoge se žene osjećaju slabije, pa je nježniji trening ljubazna opcija ako si to ti.',
      },
      windDown: { tag: '15 min ranije', shortSleep: 'Odrasli se najbolje osjećaju uz 7 ili više sati sna. Nakon kraće noći raniji početak opuštanja pomaže ti da večeras budeš bliže tome.' },
      ironMeal: { title: 'Ideja s željezom: leća, tofu ili sjemenke bundeve uz papriku ili citrus.', tag: 'Ideja za danas', menstrual: 'Krvarenje odnosi dio željeza, a vitamin C pomaže tijelu da upije željezo iz biljaka. Čaj i kava uz obrok mogu to smanjiti.' },
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
