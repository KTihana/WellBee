/** Mind phase 2 strings (pure data; registered by careStrings.ts). Croatian is informal "ti", feminine forms. */
export const careEn = {
  care: {
    energy: { title: 'Energy and drive', full: 'Full of energy', good: 'Good', okay: 'Okay', low: 'Low', drained: 'Drained', seg: { low: 'Low', medium: 'Medium', high: 'High' }, saved: 'Energy: {{level}}' },
    focus: { title: 'Focus', sharp: 'Sharp', good: 'Good', okay: 'Okay', foggy: 'Foggy', scattered: 'Scattered', seg: { low: 'Low', medium: 'Medium', high: 'High' }, saved: 'Focus: {{level}}', trend: 'Focus' },
    social: { title: 'Saw or talked to someone?', none: 'None', bit: 'A bit', lot: 'A lot', saved: 'Company: {{level}}', levelNone: 'none', levelBit: 'a bit', levelLot: 'a lot' },
    pms: { title: 'Cycle mood', sub: 'Second half of your cycle', swings: 'Mood swings', irritable: 'Irritable', anxious: 'Anxious', low: 'Low mood', fine: 'None of these', saved: 'Saved' },
    hard: {
      button: 'Having a hard moment', title: 'A hard moment', how: 'How strong?', a1: 'A bit', a2: 'Strong', a3: 'Very strong', what: 'What is behind it?', go: 'Calm me now', saved: 'Hard moment saved',
      t: { work: 'Work', people: 'People', health: 'Health', money: 'Money', tired: 'Tired', alone: 'Alone', unknown: 'Not sure' },
      pTitle: 'Hard moments', last: 'Last 3 months', count_one: '{{count}} hard moment', count_other: '{{count}} hard moments', often: 'Most often in the {{part}}', common: 'Often behind it: {{list}}', none: 'None logged.', removed: 'Hard moment removed', remove: 'Remove',
      part: { morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night' },
    },
    helped: { q: 'Did it help?', yes: 'Yes', bit: 'A bit', no: 'No', saved: 'Thanks, noted', ph: 'Saved. Did it help?' },
    helps: {
      title: 'What helps me', usually: 'Usually helps', sometimes: 'Sometimes helps', vent: 'Writing it down', cold: 'Cold shower', meditation: 'Meditation', calmBreathing: 'Breathing', calmLookAround: 'Look around', calmGrounding: 'Grounding', calmBodyScan: 'Body scan',
    },
    good: { title: 'Good things today', add: 'Add another', ph1: 'One good thing', ph2: 'Another one', ph3: 'And another', save: 'Save', saved: 'Saved', toast: 'Good things saved', listTitle: 'Good things', removed: 'Removed', remove: 'Remove' },
    burn: {
      title: 'Monthly check', stem: 'Lately', next: 'Next one around {{day}}', note: 'Based on the Copenhagen Burnout Inventory (personal burnout). Not a clinical test.', saved: 'Check saved', removed: 'Check removed', remove: 'Remove check',
      s: { b1: 'How often do you feel tired?', b2: 'How often are you physically exhausted?', b3: 'How often are you emotionally exhausted?', b4: 'How often do you think: "I can\'t take it anymore"?', b5: 'How often do you feel worn out?', b6: 'How often do you feel weak and susceptible to illness?' },
      o0: 'Never or almost never', o1: 'Seldom', o2: 'Sometimes', o3: 'Often', o4: 'Always',
      band: { light: 'You sound fairly fresh.', some: 'You sound a little worn at times.', heavy: 'You sound quite worn out lately.', veryHeavy: 'You sound very worn out lately.' },
      line: { light: 'Keep doing what works for you.', some: 'A bit of rest in the day can go a long way.', heavy: 'Be gentle with yourself. Rest counts as something useful.', veryHeavy: 'This is a lot to carry. Talking to someone you trust, or your doctor, can help.' },
    },
    phase: { title: 'Mood by cycle phase', focus: 'Focus mostly {{x}}', mood: 'Mostly {{mood}}', moodLabel: 'Mood', days: '{{n}} of {{total}} days', none: 'Not enough days yet.' },
    sunday: {
      focus: 'Focus', title: 'Your week', vent: 'Journal entries', meditation: 'Meditation', cold: 'Cold showers', calm: 'Calm moments', hard: 'Hard moments', helped: 'What helped', social: 'Company', energy: 'Energy', good: 'Good things',
      times_one: '{{count}} time', times_other: '{{count}} times', entries_one: '{{count}} entry', entries_other: '{{count}} entries', socialV: 'Someone on {{n}} of {{total}} days', goodV_one: 'On {{count}} day: "{{line}}"', goodV_other: 'On {{count}} days: "{{line}}"', goodN_one: 'On {{count}} day', goodN_other: 'On {{count}} days', empty: 'Nothing logged this week.',
    },
  },
  patterns: {
    when: { shortSleep: 'After a night under 6.5 hours', caffeine: 'On days with caffeine', workout: 'On workout days', luteal: 'In the second half of your cycle' },
    lowFocus: '{{when}} your focus was foggy or scattered {{ha}} of {{na}} days, compared with {{hb}} of {{nb}}.',
  },
  report: {
    area: { mindCycle: 'Cycle mood and focus', mindHard: 'Hard moments', mindGood: 'Good things' },
    d: {
      extra: { mindCycle: 'Cycle mood and focus by phase', mindHard: 'Hard moments', mindGood: 'Good things' },
      mind: { note: 'A short daily check in the second half of the cycle, inspired by the symptom groups of the DRSP. It is not the DRSP form.', phaseDays_one: '{{count}} day checked', phaseDays_other: '{{count}} days checked', quiet: 'None of the four noted', moodMostly_one: 'Mood mostly {{mood}} ({{count}} day)', moodMostly_other: 'Mood mostly {{mood}} ({{count}} days)', hardCount_one: '{{count}} hard moment on {{days}}', hardCount_other: '{{count}} hard moments on {{days}}', daysN_one: '{{count}} day', daysN_other: '{{count}} days', hardStrong: 'Strong or very strong', hardCommon: 'Often behind it', hardPart: 'Most often', hardNone: 'No hard moments logged.', goodNote: 'Her own words.', focusLine_one: 'Focus mostly {{x}} ({{count}} day)', focusLine_other: 'Focus mostly {{x}} ({{count}} days)', focusLabel: 'Focus' },
    },
  },
};
export const careHr = {
  care: {
    energy: { title: 'Energija i volja', full: 'Puna energije', good: 'Dobro', okay: 'Umjereno', low: 'Slabo', drained: 'Iscrpljena', seg: { low: 'Niska', medium: 'Srednja', high: 'Visoka' }, saved: 'Energija: {{level}}' },
    focus: { title: 'Fokus', sharp: 'Oštar fokus', good: 'Dobro', okay: 'Umjereno', foggy: 'Maglovito', scattered: 'Raspršeno', seg: { low: 'Slab', medium: 'Srednji', high: 'Jak' }, saved: 'Fokus: {{level}}', trend: 'Fokus' },
    social: { title: 'Jesi li vidjela ili čula nekoga?', none: 'Nikoga', bit: 'Malo', lot: 'Puno', saved: 'Društvo: {{level}}', levelNone: 'nikoga', levelBit: 'malo', levelLot: 'puno' },
    pms: { title: 'Raspoloženje u ciklusu', sub: 'Druga polovica ciklusa', swings: 'Promjene raspoloženja', irritable: 'Razdražljivost', anxious: 'Tjeskoba', low: 'Loše raspoloženje', fine: 'Ništa od toga', saved: 'Spremljeno' },
    hard: {
      button: 'Teško mi je', title: 'Težak trenutak', how: 'Koliko jako?', a1: 'Malo', a2: 'Jako', a3: 'Vrlo jako', what: 'Što stoji iza toga?', go: 'Smiri me', saved: 'Težak trenutak je spremljen',
      t: { work: 'Posao', people: 'Ljudi', health: 'Zdravlje', money: 'Novac', tired: 'Umor', alone: 'Samoća', unknown: 'Ne znam' },
      pTitle: 'Teški trenuci', last: 'Zadnja 3 mjeseca', count_one: '{{count}} težak trenutak', count_few: '{{count}} teška trenutka', count_other: '{{count}} teških trenutaka', often: 'Najčešće {{part}}', common: 'Često iza toga: {{list}}', none: 'Ništa nije zabilježeno.', removed: 'Težak trenutak je uklonjen', remove: 'Ukloni',
      part: { morning: 'ujutro', afternoon: 'poslijepodne', evening: 'navečer', night: 'noću' },
    },
    helped: { q: 'Je li ti pomoglo?', yes: 'Da', bit: 'Malo', no: 'Ne', saved: 'Hvala, zabilježeno', ph: 'Spremljeno. Je li ti pomoglo?' },
    helps: {
      title: 'Što mi pomaže', usually: 'Obično pomaže', sometimes: 'Ponekad pomaže', vent: 'Zapisivanje', cold: 'Hladni tuš', meditation: 'Meditacija', calmBreathing: 'Disanje', calmLookAround: 'Pogledaj oko sebe', calmGrounding: 'Uzemljenje', calmBodyScan: 'Skeniranje tijela',
    },
    good: { title: 'Dobre stvari danas', add: 'Dodaj još jednu', ph1: 'Jedna dobra stvar', ph2: 'Još jedna', ph3: 'I još jedna', save: 'Spremi', saved: 'Spremljeno', toast: 'Dobre stvari su spremljene', listTitle: 'Dobre stvari', removed: 'Uklonjeno', remove: 'Ukloni' },
    burn: {
      title: 'Mjesečna provjera', stem: 'U posljednje vrijeme', next: 'Sljedeća oko {{day}}', note: 'Temelji se na Kopenhagenskom inventaru sagorijevanja (osobno sagorijevanje). Nije klinički test.', saved: 'Provjera je spremljena', removed: 'Provjera je uklonjena', remove: 'Ukloni provjeru',
      s: { b1: 'Koliko često se osjećaš umorno?', b2: 'Koliko često si tjelesno iscrpljena?', b3: 'Koliko često si emocionalno iscrpljena?', b4: 'Koliko često pomisliš: „Ne mogu više“?', b5: 'Koliko često se osjećaš istrošeno?', b6: 'Koliko često se osjećaš slabo i podložno bolestima?' },
      o0: 'Nikad ili skoro nikad', o1: 'Rijetko', o2: 'Ponekad', o3: 'Često', o4: 'Uvijek',
      band: { light: 'Zvuči kao da si prilično svježa.', some: 'Zvuči kao da si ponekad malo istrošena.', heavy: 'Zvuči kao da si u posljednje vrijeme prilično istrošena.', veryHeavy: 'Zvuči kao da si u posljednje vrijeme jako istrošena.' },
      line: { light: 'Nastavi s onim što ti odgovara.', some: 'Malo odmora tijekom dana može puno pomoći.', heavy: 'Budi blaga prema sebi. I odmor je dio brige o sebi.', veryHeavy: 'To je puno za nositi. Razgovor s nekim kome vjeruješ ili s liječnikom može pomoći.' },
    },
    phase: { title: 'Raspoloženje po fazi ciklusa', focus: 'Fokus većinom: {{x}}', mood: 'Većinom {{mood}}', moodLabel: 'Raspoloženje', days: '{{n}} od {{total}} dana', none: 'Još nema dovoljno dana.' },
    sunday: {
      focus: 'Fokus', title: 'Tvoj tjedan', vent: 'Zapisi u dnevniku', meditation: 'Meditacija', cold: 'Hladni tuševi', calm: 'Trenuci smirivanja', hard: 'Teški trenuci', helped: 'Što je pomoglo', social: 'Društvo', energy: 'Energija', good: 'Dobre stvari',
      times_one: '{{count}} put', times_few: '{{count}} puta', times_other: '{{count}} puta', entries_one: '{{count}} zapis', entries_few: '{{count}} zapisa', entries_other: '{{count}} zapisa', socialV: '{{n}} od {{total}} dana', goodV_one: 'Na {{count}} dan: „{{line}}“', goodV_few: 'Na {{count}} dana: „{{line}}“', goodV_other: 'Na {{count}} dana: „{{line}}“', goodN_one: 'Na {{count}} dan', goodN_few: 'Na {{count}} dana', goodN_other: 'Na {{count}} dana', empty: 'Ovaj tjedan ništa nije zabilježeno.',
    },
  },
  patterns: {
    when: { shortSleep: 'Nakon noći kraće od 6,5 sati', caffeine: 'Dana s kofeinom', workout: 'Dana s treningom', luteal: 'U drugoj polovici ciklusa' },
    lowFocus: '{{when}} fokus ti je bio maglovit ili raspršen {{ha}} od {{na}} dana, a inače {{hb}} od {{nb}}.',
  },
  report: {
    area: { mindCycle: 'Raspoloženje i fokus u ciklusu', mindHard: 'Teški trenuci', mindGood: 'Dobre stvari' },
    d: {
      extra: { mindCycle: 'Raspoloženje i fokus po fazama ciklusa', mindHard: 'Teški trenuci', mindGood: 'Dobre stvari' },
      mind: { note: 'Kratka dnevna provjera u drugoj polovici ciklusa, nadahnuta skupinama simptoma iz upitnika DRSP. Nije obrazac DRSP.', phaseDays_one: '{{count}} provjeren dan', phaseDays_few: '{{count}} provjerena dana', phaseDays_other: '{{count}} provjerenih dana', quiet: 'Nijedno od četiri nije zabilježeno', moodMostly_one: 'Raspoloženje većinom {{mood}} ({{count}} dan)', moodMostly_few: 'Raspoloženje većinom {{mood}} ({{count}} dana)', moodMostly_other: 'Raspoloženje većinom {{mood}} ({{count}} dana)', hardCount_one: '{{count}} težak trenutak u {{days}}', hardCount_few: '{{count}} teška trenutka u {{days}}', hardCount_other: '{{count}} teških trenutaka u {{days}}', daysN_one: '{{count}} dan', daysN_few: '{{count}} dana', daysN_other: '{{count}} dana', hardStrong: 'Jaki ili vrlo jaki', hardCommon: 'Često iza toga', hardPart: 'Najčešće', hardNone: 'Nema zabilježenih teških trenutaka.', goodNote: 'Njezinim riječima.', focusLine_one: 'Fokus većinom: {{x}} ({{count}} dan)', focusLine_few: 'Fokus većinom: {{x}} ({{count}} dana)', focusLine_other: 'Fokus većinom: {{x}} ({{count}} dana)', focusLabel: 'Fokus' },
    },
  },
};
