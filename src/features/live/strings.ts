import i18n from '../../i18n';

/** Live routine mode strings (EN + HR). */
const en = {
  live: {
    start: 'Start', continue: 'Continue', startFor: 'Start {{title}}', elapsed: '{{time}} elapsed',
    notFound: 'This routine has no steps yet. Add a few and it can guide you.', back: 'Back',
    leaveTitle: 'Leave for now?', keepGoing: 'Keep going', leave: 'Leave', discard: 'Discard workout',
    exerciseOf: 'Exercise {{n}} of {{total}}', setsDone: '{{done}} of {{total}} sets done',
    lastTime: 'Now · last time {{text}}', firstTime: 'Now · first time', sameAsLast: 'Same as last time', filledFromLast: 'Sets filled from last time', filledDefault: 'Sets filled in for you', set: 'Set {{n}}', reps: 'reps', sec: 's', kg: 'kg',
    hold: 'Hold', holdCancel: 'Cancel the hold', secOf: 'Seconds, set {{n}}', startHold: 'Start {{time}} hold',
    tickSet: 'Mark set {{n}} done', untickSet: 'Set {{n}} done, tap to undo', repsOf: 'Reps, set {{n}}', kgOf: 'Weight in kg, set {{n}}',
    addSet: 'Add set', addExercise: 'Add exercise', exerciseName: 'Exercise name', add: 'Add', cancel: 'Cancel',
    swap: 'Swap', swapTitle: 'Swap exercise', justToday: 'Just today', alsoRoutine: 'Also in routine', rest: 'Rest', restLonger: '15 seconds more rest', restShorter: '15 seconds less rest',
    restLeft: 'Rest timer', restDone: 'Ready when you are', skip: 'Skip', ok: 'OK', upNext: 'Up next: {{name}}', finish: 'Finish workout', open: 'Open {{name}}',
    sets_one: '{{count}} set', sets_other: '{{count}} sets',
    summaryTitle: 'Nice work', summaryPart: 'Nice work, {{done}} of {{total}} done', summaryNone: 'That is okay. Rest counts too.',
    statSets: 'Sets', statVolume: 'Volume', statTime: 'Time', min: '{{n}} min', done: 'Done',
    stepOf: 'Step {{n}} of {{total}}', stepsDone: '{{done}} of {{total}} steps', nextStep: 'Done, next step', finishSteps: 'Finish', skipStep: 'Skip this step', nextUp: 'Next: {{name}}',
    timer: 'Timer', startTimer: 'Start {{time}} timer', timeUp: 'Time is up', resetTimer: 'Again',
    savedToast: 'Workout saved',
  },
  routines: { timerOn: 'Timer {{sec}} s', timerOff: 'Add a timer', setsLbl: 'Sets', repsLbl: 'Reps', secLbl: 'Hold (s)', kgLbl: 'Weight (kg)', restLbl: 'Rest (s)', timerLbl: 'Timer (seconds)' },
  calendar: { detail: { lifts: 'Your lifts' } },
};
const hr = {
  live: {
    start: 'Kreni', continue: 'Nastavi', startFor: 'Kreni: {{title}}', elapsed: '{{time}} proteklo',
    notFound: 'Ova rutina još nema korake. Dodaj nekoliko pa će te voditi.', back: 'Natrag',
    leaveTitle: 'Izaći za sada?', keepGoing: 'Nastavi', leave: 'Izađi', discard: 'Odbaci trening',
    exerciseOf: 'Vježba {{n}} od {{total}}', setsDone: '{{done}} od {{total}} serija gotovo',
    lastTime: 'Sada · zadnji put {{text}}', firstTime: 'Sada · prvi put', sameAsLast: 'Kao zadnji put', filledFromLast: 'Serije su popunjene prema zadnjem putu', filledDefault: 'Serije su popunjene za tebe', set: 'Serija {{n}}', reps: 'pon.', sec: 's', kg: 'kg',
    hold: 'Drži', holdCancel: 'Odustani od držanja', secOf: 'Sekunde, serija {{n}}', startHold: 'Pokreni držanje {{time}}',
    tickSet: 'Označi seriju {{n}} gotovom', untickSet: 'Serija {{n}} gotova, dodirni za poništavanje', repsOf: 'Ponavljanja, serija {{n}}', kgOf: 'Težina u kg, serija {{n}}',
    addSet: 'Dodaj seriju', addExercise: 'Dodaj vježbu', exerciseName: 'Naziv vježbe', add: 'Dodaj', cancel: 'Odustani',
    swap: 'Zamijeni', swapTitle: 'Zamijeni vježbu', justToday: 'Samo danas', alsoRoutine: 'I u rutini', rest: 'Odmor', restLonger: '15 sekundi više odmora', restShorter: '15 sekundi manje odmora',
    restLeft: 'Mjerač odmora', restDone: 'Spremna kad si ti', skip: 'Preskoči', ok: 'U redu', upNext: 'Sljedeće: {{name}}', finish: 'Završi trening', open: 'Otvori {{name}}',
    sets_one: '{{count}} serija', sets_few: '{{count}} serije', sets_other: '{{count}} serija',
    summaryTitle: 'Bravo', summaryPart: 'Bravo, {{done}} od {{total}} gotovo', summaryNone: 'U redu je. I odmor se računa.',
    statSets: 'Serije', statVolume: 'Volumen', statTime: 'Vrijeme', min: '{{n}} min', done: 'Gotovo',
    stepOf: 'Korak {{n}} od {{total}}', stepsDone: '{{done}} od {{total}} koraka', nextStep: 'Gotovo, idući korak', finishSteps: 'Završi', skipStep: 'Preskoči ovaj korak', nextUp: 'Sljedeće: {{name}}',
    timer: 'Mjerač', startTimer: 'Pokreni mjerač {{time}}', timeUp: 'Vrijeme je isteklo', resetTimer: 'Ponovo',
    savedToast: 'Trening spremljen',
  },
  routines: { timerOn: 'Mjerač {{sec}} s', timerOff: 'Dodaj mjerač', setsLbl: 'Serije', repsLbl: 'Ponavljanja', secLbl: 'Držanje (s)', kgLbl: 'Težina (kg)', restLbl: 'Odmor (s)', timerLbl: 'Mjerač (sekunde)' },
  calendar: { detail: { lifts: 'Tvoja opterećenja' } },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
