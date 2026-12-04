import i18n from '../../i18n';

/** Phase B strings: voice dictation, dream diary and detail, sleep insights (EN + HR, informal register). */
const en = {
  sleep: {
    dreamFields: { saveEdit: 'Save' },
    nap: { open: 'Edit nap from {{time}}', editTitle: 'Your nap', updated: 'Nap updated' },
    voice: {
      mic: 'Record a dream', stop: 'Stop recording', lang: 'Speech language',
      preparing: 'Getting voice ready… {{pct}}%', once: 'It downloads once and stays on this device.',
      ready: 'Voice is ready. Tap the mic to speak.', listening: 'Listening. Tap the mic to stop.', writing: 'Writing it down…',
      denied: 'The microphone is off for WellBee. You can type, or allow it in your browser settings.',
      unsupported: 'Voice is not available here. You can type instead.', missing: 'Voice is not set up on this server yet. You can type instead.', failed: 'Voice did not start. You can type instead.',
      privacy: 'Audio never leaves this device and is not saved.',
    },
    diary: {
      title: 'Dream diary', tags: 'Tags', seeAll: 'See all', search: 'Search dreams', all: 'All', lucid: 'Lucid',
      empty: 'No dreams yet. Add one from last night, or just tap the mic.', none: 'No dreams match.', add: 'Add dream', count_one: '{{count}} dream', count_other: '{{count}} dreams',
      untitled: 'A dream without words', titlePh: 'Title', rowLabel: 'Open dream from {{date}}', more: 'Anything else you remember…', feel: 'Vividness', allPages: 'All pages', earlier: 'Earlier', later: 'Later', notes: { recallTitle: 'Dream recall this week', recallN: '{{n}} of 7 nights', recurTitle: 'Recurring', recur_one: '#{{tag}} showed up in {{count}} dream this month.', recur_other: '#{{tag}} showed up in {{count}} dreams this month.', patTitle: 'Pattern' }, older: 'Older dream', newer: 'Newer dream', another: 'Another dream from this night\u2026', pageOf: 'Page {{n}} of {{total}}', dayTab: 'Dreams from {{date}}',
      interpretBtn: 'Reflect',
      interpretTitle: 'Dream reflection',
      interpretPlaceholder: 'Write your own reflection, symbols, or interpretation…',
      interpretDone: 'Done',
      copyLabel: 'Copy dream',
      copied: 'Dream copied',
      pasteBtn: 'Paste',
    },
    dreamDetail: {
      title: 'Your dream', night: 'That night', saved: 'Dream saved', tags: 'Tags', tagPh: 'Add a tag', tagAdd: 'Add tag', suggested: 'Used before', noContext: 'Nothing else was logged around that night.',
      lateMeal: 'Late meal, {{time}}', mood: 'Mood that evening: {{mood}}', cycle: 'Cycle day {{day}}, {{phase}} (estimate)', slept: 'Slept {{len}}', sleptQ: 'Slept {{len}}, {{q}}', quality: 'Sleep felt {{q}}',
      phase: { period: 'period', follicular: 'first half', luteal: 'second half' },
    },
    dreamLinks: {
      title: 'Dreams', more: 'More dreams noted', less: 'Fewer dreams noted', counts: '{{a}} of {{b}} nights with it, {{c}} of {{d}} without',
      factor: { lateMeal: 'A late meal', lowMood: 'A low mood in the evening', shortNight: 'A night under your goal', luteal: 'The second half of your cycle' },
      note: { lateMeal: 'After a late meal', lowMood: 'After a low mood in the evening', shortNight: 'On nights under your goal', luteal: 'In the second half of your cycle', more: '{{when}} you note more dreams: {{a}} of {{b}} nights, against {{c}} of {{d}} otherwise.', less: '{{when}} you note fewer dreams: {{a}} of {{b}} nights, against {{c}} of {{d}} otherwise.' },
    },
    insights: {
      title: 'What seems to help or hurt', sub: 'Patterns in your own nights, so far.', helps: 'Seems to help', hurts: 'Seems to hurt', why: 'Why?',
      strength: { weak: 'Weak pattern', moderate: 'Moderate pattern', clear: 'Clear pattern' },
      factor: { alcohol: 'Alcohol', caffeine: 'Late caffeine', lateMeal: 'A late meal', screens: 'Screens before bed', noise: 'Noise', heat: 'Heat', lowMood: 'A low mood in the evening', workout: 'A workout that day', luteal: 'The second half of your cycle' },
      longer: '{{len}} longer sleep', shorter: '{{len}} shorter sleep', better: '{{pts}} better rating', worse: '{{pts}} lower rating', counts: '{{nYes}} nights with it, {{nNo}} without',
      whyText: 'This compares your nights with and without each thing, using only what you logged. It is a pattern in your own data, not proof that one thing causes the other. Something only shows up once there are at least {{n}} nights on both sides, and a small difference stays hidden. "Weak", "moderate" and "clear" describe how big the difference is compared with how much your nights vary anyway.',
      whyUnknown: 'Nights where a thing was not logged are left out of that comparison.',
    },
  },
};
const hr = {
  sleep: {
    dreamFields: { saveEdit: 'Spremi' },
    nap: { open: 'Uredi drijemanje od {{time}}', editTitle: 'Tvoje drijemanje', updated: 'Drijemanje promijenjeno' },
    voice: {
      mic: 'Snimi san', stop: 'Zaustavi snimanje', lang: 'Jezik govora',
      preparing: 'Pripremam glas… {{pct}}%', once: 'Preuzima se jednom i ostaje na ovom uređaju.',
      ready: 'Glas je spreman. Dodirni mikrofon i govori.', listening: 'Slušam. Dodirni mikrofon da stanem.', writing: 'Zapisujem…',
      denied: 'Mikrofon je za WellBee isključen. Možeš tipkati ili ga dopustiti u postavkama preglednika.',
      unsupported: 'Glas ovdje nije dostupan. Možeš tipkati.', missing: 'Glas još nije postavljen na ovom poslužitelju. Možeš tipkati.', failed: 'Glas se nije pokrenuo. Možeš tipkati.',
      privacy: 'Zvuk nikad ne napušta ovaj uređaj i ne sprema se.',
    },
    diary: {
      title: 'Dnevnik snova', tags: 'Oznake', seeAll: 'Vidi sve', search: 'Traži snove', all: 'Svi', lucid: 'Lucidni',
      empty: 'Još nema snova. Dodaj jedan od sinoć, ili samo dodirni mikrofon.', none: 'Nijedan san ne odgovara.', add: 'Dodaj san', count_one: '{{count}} san', count_few: '{{count}} sna', count_other: '{{count}} snova',
      untitled: 'San bez riječi', titlePh: 'Naslov', rowLabel: 'Otvori san od {{date}}', more: 'Sjećaš li se još nečega…', feel: 'Živost sna', allPages: 'Sve stranice', earlier: 'Ranije', later: 'Kasnije', notes: { recallTitle: 'Prisjećanje snova ovaj tjedan', recallN: '{{n}} od 7 noći', recurTitle: 'Ponavlja se', recur_one: '#{{tag}} se pojavio u {{count}} snu ovaj mjesec.', recur_few: '#{{tag}} se pojavio u {{count}} sna ovaj mjesec.', recur_other: '#{{tag}} se pojavio u {{count}} snova ovaj mjesec.', patTitle: 'Obrazac' }, older: 'Stariji san', newer: 'Noviji san', another: 'Još jedan san iz ove noći\u2026', pageOf: 'Stranica {{n}} od {{total}}', dayTab: 'Snovi od {{date}}',
      interpretBtn: 'Osvrt',
      interpretTitle: 'Osvrt na san',
      interpretPlaceholder: 'Napiši vlastita zapažanja, simbole ili tumačenje…',
      interpretDone: 'Gotovo',
      copyLabel: 'Kopiraj san',
      copied: 'San kopiran',
      pasteBtn: 'Zalijepi',
    },
    dreamDetail: {
      title: 'Tvoj san', night: 'Ta noć', saved: 'San spremljen', tags: 'Oznake', tagPh: 'Dodaj oznaku', tagAdd: 'Dodaj oznaku', suggested: 'Već korišteno', noContext: 'Za tu noć nema drugih unosa.',
      lateMeal: 'Kasni obrok, {{time}}', mood: 'Raspoloženje navečer: {{mood}}', cycle: 'Dan ciklusa {{day}}, {{phase}} (procjena)', slept: 'Spavala {{len}}', sleptQ: 'Spavala {{len}}, {{q}}', quality: 'San je bio {{q}}',
      phase: { period: 'menstruacija', follicular: 'prva polovica', luteal: 'druga polovica' },
    },
    dreamLinks: {
      title: 'Snovi', more: 'Više zabilježenih snova', less: 'Manje zabilježenih snova', counts: '{{a}} od {{b}} noći s time, {{c}} od {{d}} bez',
      factor: { lateMeal: 'Kasni obrok', lowMood: 'Loše raspoloženje navečer', shortNight: 'Noć ispod cilja', luteal: 'Druga polovica ciklusa' },
      note: { lateMeal: 'Nakon kasnog obroka', lowMood: 'Nakon lošeg raspoloženja navečer', shortNight: 'U noćima ispod cilja', luteal: 'U drugoj polovici ciklusa', more: '{{when}} bilježiš više snova: {{a}} od {{b}} noći, naspram {{c}} od {{d}} inače.', less: '{{when}} bilježiš manje snova: {{a}} od {{b}} noći, naspram {{c}} od {{d}} inače.' },
    },
    insights: {
      title: 'Što ti pomaže ili smeta', sub: 'Obrasci u tvojim noćima, zasad.', helps: 'Čini se da pomaže', hurts: 'Čini se da smeta', why: 'Zašto?',
      strength: { weak: 'Slab obrazac', moderate: 'Umjeren obrazac', clear: 'Jasan obrazac' },
      factor: { alcohol: 'Alkohol', caffeine: 'Kasni kofein', lateMeal: 'Kasni obrok', screens: 'Ekrani prije spavanja', noise: 'Buka', heat: 'Vrućina', lowMood: 'Loše raspoloženje navečer', workout: 'Trening tog dana', luteal: 'Druga polovica ciklusa' },
      longer: '{{len}} dulji san', shorter: '{{len}} kraći san', better: '{{pts}} bolja ocjena', worse: '{{pts}} niža ocjena', counts: '{{nYes}} noći s time, {{nNo}} bez',
      whyText: 'Ovo uspoređuje tvoje noći s tim i bez toga, samo prema onome što si unijela. To je obrazac u tvojim podacima, a ne dokaz da jedno uzrokuje drugo. Nešto se pokazuje tek kad ima barem {{n}} noći s obje strane, a mala razlika ostaje skrivena. "Slab", "umjeren" i "jasan" opisuju koliko je razlika velika u odnosu na to koliko se tvoje noći inače razlikuju.',
      whyUnknown: 'Noći u kojima nešto nije uneseno izostavljene su iz te usporedbe.',
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
