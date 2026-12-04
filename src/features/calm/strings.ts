import i18n from '../../i18n';

const en = {
  quickAdd: { breathe: 'Breathe' },
  calm: {
    title: 'Calm', start: 'Start', end: 'End', done: 'Done', back: 'Back', next: 'Next', pause: 'Pause', resume: 'Resume', more: 'More', why: 'Why?',
    better: { q: 'Feel better?', yes: 'Yes', no: 'Not really' },
    saved: 'Calm moment saved', doneTitle: 'Nicely done', doneText: 'Take that calm with you.',
    kind: {
      breathing: 'Guided breathing', lookAround: 'Look around', grounding: '5-4-3-2-1 grounding', bodyScan: 'Mini body scan',
    },
    kindHint: {
      breathing: 'A circle to follow', lookAround: '5 seconds, 3 things', grounding: 'Your five senses', bodyScan: 'About a minute, head to toes',
    },
    pattern: { label: 'Pattern', calm: 'Calm', box: 'Box', sigh: 'Sigh reset' },
    patternHint: { calm: '5 s in, 5 s out', box: '4 in, 4 hold, 4 out, 4 hold', sigh: 'Two quick sips in, one long breath out' },
    length: 'Length', minutes_one: '{{count}} min', minutes_other: '{{count}} min',
    vibrate: 'Vibrate on each breath', vibrateOn: 'On', vibrateOff: 'Off',
    whyText: 'Slow breathing, around 6 breaths a minute, is linked in studies with feeling calmer and less wound up (Zaccaro et al., 2018, Frontiers in Human Neuroscience). In a small trial, 5 minutes a day of the sigh pattern (a double inhale, then a long exhale) lifted mood a little more than quiet meditation did (Balban et al., 2023, Cell Reports Medicine). It is a way to relax, not a treatment.',
    breath: { in: 'In', in2: 'A little more', hold: 'Hold', out: 'Out' },
    breathAria: 'Breathing guide', secondsLeft: '{{n}} seconds',
    look: { title: 'Look around', text: 'Notice 3 things you see.', hint: 'No rush. Let your eyes wander.' },
    ground: {
      step: 'Step {{n}} of 5',
      see: 'Notice 5 things you can see', hear: 'Notice 4 things you can hear', touch: 'Notice 3 things you can feel', smell: 'Notice 2 things you can smell', taste: 'Notice 1 thing you can taste',
      addNote: 'Add a note', noteLabel: 'A few words (optional)', notePlaceholder: 'e.g. blue mug, the fridge hum',
    },
    scan: {
      s1: 'Settle in. Let your eyes go soft.', s2: 'Relax your forehead and your jaw.', s3: 'Let your shoulders drop, away from your ears.',
      s4: 'Let your arms get heavy.', s5: 'Unclench your hands.', s6: 'Feel your chest rise and fall.', s7: 'Soften your belly.',
      s8: 'Let your hips sink into the seat.', s9: 'Relax your legs and knees.', s10: 'Feel your feet. That is it.',
      progress: '{{n}} of {{total}}',
    },
    nudge: {
      title: 'Take a minute to breathe?', mood: 'Today felt heavy. A short pause can help.', bedtime: 'Bedtime is close. Slow down with one calm minute.', busy: 'Busy day ahead. One calm minute first?',
      stress: 'Feeling tense? A short pause can help.', luteal: 'Heavier days happen before a period. One calm minute?', helped: 'This helped before: {{name}}',
      start: 'Start', dismiss: 'Not now',
    },
    search: { breathe: 'Breathe', grounding: 'Grounding', lookAround: 'Look around' },
  },
};
const hr = {
  quickAdd: { breathe: 'Diši' },
  calm: {
    title: 'Smirenje', start: 'Kreni', end: 'Završi', done: 'Gotovo', back: 'Natrag', next: 'Dalje', pause: 'Pauza', resume: 'Nastavi', more: 'Više', why: 'Zašto?',
    better: { q: 'Je li ti bolje?', yes: 'Da', no: 'Ne baš' },
    saved: 'Trenutak mira spremljen', doneTitle: 'Bravo', doneText: 'Ponesi taj mir sa sobom.',
    kind: {
      breathing: 'Vođeno disanje', lookAround: 'Pogledaj oko sebe', grounding: 'Uzemljenje 5-4-3-2-1', bodyScan: 'Kratki pregled tijela',
    },
    kindHint: {
      breathing: 'Krug koji pratiš', lookAround: '5 sekundi, 3 stvari', grounding: 'Tvojih pet osjetila', bodyScan: 'Oko minutu, od glave do stopala',
    },
    pattern: { label: 'Uzorak', calm: 'Mirno', box: 'Kvadrat', sigh: 'Uzdah' },
    patternHint: { calm: '5 s udah, 5 s izdah', box: '4 udah, 4 zadrži, 4 izdah, 4 zadrži', sigh: 'Dva kratka udaha, jedan dug izdah' },
    length: 'Trajanje', minutes_one: '{{count}} min', minutes_few: '{{count}} min', minutes_other: '{{count}} min',
    vibrate: 'Vibriraj uz svaki dah', vibrateOn: 'Uključeno', vibrateOff: 'Isključeno',
    whyText: 'Sporo disanje, oko 6 udaha u minuti, u istraživanjima se povezuje s osjećajem veće smirenosti i manje napetosti (Zaccaro i sur., 2018., Frontiers in Human Neuroscience). U maloj studiji 5 minuta dnevno uzorka uzdaha (dvostruki udah, pa dug izdah) malo je više popravilo raspoloženje nego tiha meditacija (Balban i sur., 2023., Cell Reports Medicine). To je način opuštanja, a ne liječenje.',
    breath: { in: 'Udah', in2: 'Još malo', hold: 'Zadrži', out: 'Izdah' },
    breathAria: 'Vodič za disanje', secondsLeft: '{{n}} sekundi',
    look: { title: 'Pogledaj oko sebe', text: 'Primijeti 3 stvari koje vidiš.', hint: 'Bez žurbe. Pusti pogled da luta.' },
    ground: {
      step: 'Korak {{n}} od 5',
      see: 'Primijeti 5 stvari koje vidiš', hear: 'Primijeti 4 stvari koje čuješ', touch: 'Primijeti 3 stvari koje osjetiš dodirom', smell: 'Primijeti 2 stvari koje namirišeš', taste: 'Primijeti 1 stvar koju okusiš',
      addNote: 'Dodaj bilješku', noteLabel: 'Nekoliko riječi (neobavezno)', notePlaceholder: 'npr. plava šalica, zujanje hladnjaka',
    },
    scan: {
      s1: 'Smjesti se. Pusti da ti se oči smekšaju.', s2: 'Opusti čelo i vilicu.', s3: 'Spusti ramena, daleko od ušiju.',
      s4: 'Pusti da ti ruke postanu teške.', s5: 'Otpusti šake.', s6: 'Osjeti kako se prsa dižu i spuštaju.', s7: 'Opusti trbuh.',
      s8: 'Pusti da ti se kukovi utonu u sjedalo.', s9: 'Opusti noge i koljena.', s10: 'Osjeti stopala. To je to.',
      progress: '{{n}} od {{total}}',
    },
    nudge: {
      title: 'Uzmi minutu za disanje?', mood: 'Danas je bilo teško. Kratka pauza može pomoći.', bedtime: 'Uskoro je vrijeme za spavanje. Uspori uz jednu mirnu minutu.', busy: 'Pred tobom je užurban dan. Prvo jedna mirna minuta?',
      stress: 'Osjećaš napetost? Kratka pauza može pomoći.', luteal: 'Prije menstruacije znaju biti teži dani. Jedna mirna minuta?', helped: 'Prije ti je pomoglo: {{name}}',
      start: 'Kreni', dismiss: 'Ne sada',
    },
    search: { breathe: 'Diši', grounding: 'Uzemljenje', lookAround: 'Pogledaj oko sebe' },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
