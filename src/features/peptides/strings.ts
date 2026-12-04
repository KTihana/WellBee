import i18n from '../../i18n';

/** `pept` strings (EN/HR): the Peptides section (dose log, supplies). The Guide texts are in guideStrings.ts. */
const en = {
  pept: {
    retatrutide: 'Retatrutide', other: 'Other peptide', unnamed: 'Peptide',
    site: { abdomenL: 'Left abdomen', abdomenR: 'Right abdomen', thighL: 'Left thigh', thighR: 'Right thigh', armL: 'Left upper arm', armR: 'Right upper arm' },
    effect: { nausea: 'Nausea', appetite: 'Low appetite', reflux: 'Reflux', constipation: 'Constipation', diarrhoea: 'Diarrhoea', fatigue: 'Fatigue', siteReaction: 'Injection-site reaction', heartRacing: 'Heart racing' },
    level: { none: 'None', mild: 'Mild', strong: 'Strong' },
    warn: { title: 'Pause before you continue', body: 'Retatrutide is not studied in pregnancy, and GLP-1 medicines are stopped before trying to conceive. Please talk to a doctor first.' },
    today: {
      next: 'Next dose', add: 'Add a peptide', addFirst: 'Add a peptide', logDose: 'Log dose', out: 'Out of doses', bought: 'Bought more', due: 'Due today', overdue: 'Overdue by {{count}} days', overdue_one: 'Overdue by 1 day', in: 'In {{count}} days', in_one: 'Tomorrow', none: 'No dose yet', lastDose: 'Last dose',
      check: 'How did it go?', checkSub: '{{day}}', nothing: 'Nothing to report', saved: 'Saved', supplies: 'Supplies', more: 'Open supplies',
      dueRow: '{{name}} dose', dueRowToday: 'due today', dueRowLate: 'overdue',
    },
    note: { low: '{{name}}: {{count}} doses left', low_one: '{{name}}: 1 dose left', empty: '{{name}}: no doses left', expiring: '{{name}} expires in {{count}} days', expiring_one: '{{name}} expires tomorrow', expired: '{{name}} has expired', fridge: 'Keep your vials in the fridge' },
    sheet: {
      dose: 'Dose', editDose: 'Edit dose', peptide: 'Peptide', day: 'Day', time: 'Time', mg: 'Dose (mg)', site: 'Where', suggested: 'Suggested', save: 'Save', saved: 'Dose saved', removed: 'Dose removed',
      peptideTitle: 'Peptide', name: 'Name', namePh: 'Peptide name', preset: 'Which one', savedPeptide: 'Peptide saved', removedPeptide: 'Peptide removed', stop: 'Stopped',
    },
    sched: { added: 'Added to calendar', off: 'Taken off the calendar', title: '{{name}} dose', every: 'Every {{day}}' },
    log: { doses: 'Doses', empty: 'Your doses show here.', since: 'Since the first dose', weight: 'Weight', pulse: 'Resting pulse', bp: 'Blood pressure', change: '{{from}} to {{to}}', earlier: 'Earlier', less: 'Less', effects: 'Felt' },
    sup: {
      title: 'Vials', add: 'Add vial', empty: 'Your vials show here.', sheet: 'Vial', edit: 'Edit vial', strength: 'Strength (mg)', water: 'Water added (ml)', notes: 'Mixing notes', opened: 'Opened', expires: 'Expires', fridge: 'Remind me to keep it in the fridge',
      conc: '{{value}} mg/ml', left: '{{count}} doses left', left_one: '1 dose left', leftUnknown: 'Doses left shows after the first dose', finished: 'Used up', finishedOn: 'Used up {{day}}', open: 'Open', openedOn: 'Opened {{day}}', expiresOn: 'Expires {{day}}',
      saved: 'Vial saved', removed: 'Vial removed', more: 'More', less: 'Less', unfinish: 'In use', mark: 'Mark as used up',
    },
    plan: { follow: 'Follow trial step-up', target: 'Target dose', weeks: 'Weeks {{from}}–{{to}}', weeksFrom: 'From week {{from}}', note: 'This is what the phase 3 trials used, not advice. A prescriber adjusts it. Every step can be changed.', planned: 'Planned (trial step-up): {{mg}} mg' },
    vol: { line: '{{mg}} mg at {{conc}} mg/ml is {{ml}} ml, or {{units}} units on a U-100 syringe (100 units = 1 ml).', short: '{{ml}} ml', check: 'Check the volume with your pharmacist or prescriber.', fda: 'FDA alert on dosing errors', noWater: 'Add the water volume to the vial to see the volume to draw.', overVial: 'This dose is more than the whole vial. Check the numbers.', tiny: 'Under 0.05 ml is too small to measure. Check the numbers.', large: 'More than 1 ml is unusual. Check the numbers.' },
    tab: { guide: 'Guide' },
    r: {
      sum_one: '{{count}} dose ({{mg}}), last {{last}}, currently {{now}} weekly', sum_other: '{{count}} doses ({{mg}}), last {{last}}, currently {{now}} weekly', started: 'First dose', count: 'Doses in this period', last: 'Last dose', date: 'Date', time: 'Time', site: 'Site', latest: 'Latest {{n}} of {{total}} doses', checks: 'After-dose checks: {{count}}', noEffects: 'No side effects reported.',
    },
    v: { weight: 'Weight', pulse: 'Resting pulse', bp: 'Blood pressure' },
  },
  report: { area: { peptides: 'Peptides' }, d: { extra: { peptides: 'Peptides' } } },
};
const hr = {
  pept: {
    retatrutide: 'Retatrutid', other: 'Drugi peptid', unnamed: 'Peptid',
    site: { abdomenL: 'Lijeva strana trbuha', abdomenR: 'Desna strana trbuha', thighL: 'Lijevo bedro', thighR: 'Desno bedro', armL: 'Lijeva nadlaktica', armR: 'Desna nadlaktica' },
    effect: { nausea: 'Mučnina', appetite: 'Slab apetit', reflux: 'Refluks', constipation: 'Zatvor', diarrhoea: 'Proljev', fatigue: 'Umor', siteReaction: 'Reakcija na mjestu uboda', heartRacing: 'Ubrzan rad srca' },
    level: { none: 'Ništa', mild: 'Blago', strong: 'Jako' },
    warn: { title: 'Zastani prije nastavka', body: 'Retatrutid nije ispitan u trudnoći, a GLP-1 lijekovi se prekidaju prije pokušaja začeća. Prvo razgovaraj s liječnikom.' },
    today: {
      next: 'Sljedeća doza', add: 'Dodaj peptid', addFirst: 'Dodaj peptid', logDose: 'Upiši dozu', out: 'Nema više doza', bought: 'Kupila sam još', due: 'Na redu danas', overdue: 'Kasni {{count}} dana', overdue_one: 'Kasni 1 dan', overdue_few: 'Kasni {{count}} dana', overdue_other: 'Kasni {{count}} dana', in: 'Za {{count}} dana', in_one: 'Sutra', in_few: 'Za {{count}} dana', in_other: 'Za {{count}} dana', none: 'Još nema doze', lastDose: 'Zadnja doza',
      check: 'Kako je prošlo?', checkSub: '{{day}}', nothing: 'Ništa posebno', saved: 'Spremljeno', supplies: 'Zalihe', more: 'Otvori zalihe',
      dueRow: 'Doza: {{name}}', dueRowToday: 'na redu danas', dueRowLate: 'kasni',
    },
    note: { low: '{{name}}: preostale doze: {{count}}', low_one: '{{name}}: preostala 1 doza', low_few: '{{name}}: preostale doze: {{count}}', low_other: '{{name}}: preostale doze: {{count}}', empty: '{{name}}: nema više doza', expiring: '{{name}} ističe za {{count}} dana', expiring_one: '{{name}} ističe sutra', expiring_few: '{{name}} ističe za {{count}} dana', expiring_other: '{{name}} ističe za {{count}} dana', expired: '{{name}} je istekao', fridge: 'Bočice čuvaj u hladnjaku' },
    sheet: {
      dose: 'Doza', editDose: 'Uredi dozu', peptide: 'Peptid', day: 'Dan', time: 'Vrijeme', mg: 'Doza (mg)', site: 'Mjesto uboda', suggested: 'Predloženo', save: 'Spremi', saved: 'Doza spremljena', removed: 'Doza uklonjena',
      peptideTitle: 'Peptid', name: 'Naziv', namePh: 'Naziv peptida', preset: 'Koji', savedPeptide: 'Peptid spremljen', removedPeptide: 'Peptid uklonjen', stop: 'Prekinuto',
    },
    sched: { added: 'Dodano u kalendar', off: 'Uklonjeno iz kalendara', title: 'Doza: {{name}}', every: 'Svaki {{day}}' },
    log: { doses: 'Doze', empty: 'Ovdje će se vidjeti tvoje doze.', since: 'Od prve doze', weight: 'Težina', pulse: 'Puls u mirovanju', bp: 'Krvni tlak', change: 'od {{from}} do {{to}}', earlier: 'Ranije', less: 'Manje', effects: 'Osjećaj' },
    sup: {
      title: 'Bočice', add: 'Dodaj bočicu', empty: 'Ovdje će se vidjeti tvoje bočice.', sheet: 'Bočica', edit: 'Uredi bočicu', strength: 'Jačina (mg)', water: 'Dodana voda (ml)', notes: 'Bilješke o otapanju', opened: 'Otvorena', expires: 'Ističe', fridge: 'Podsjeti me da je čuvam u hladnjaku',
      conc: '{{value}} mg/ml', left: 'Preostalo doza: {{count}}', left_one: 'Preostala 1 doza', left_few: 'Preostale doze: {{count}}', left_other: 'Preostalo doza: {{count}}', leftUnknown: 'Preostale doze vide se nakon prve doze', finished: 'Potrošena', finishedOn: 'Potrošena {{day}}', open: 'Otvorena', openedOn: 'Otvorena {{day}}', expiresOn: 'Ističe {{day}}',
      saved: 'Bočica spremljena', removed: 'Bočica uklonjena', more: 'Više', less: 'Manje', unfinish: 'U upotrebi', mark: 'Označi kao potrošenu',
    },
    plan: { follow: 'Prati stepenasto povećanje iz ispitivanja', target: 'Ciljna doza', weeks: 'Tjedni {{from}}–{{to}}', weeksFrom: 'Od {{from}}. tjedna', note: 'Ovo je ono što su koristila ispitivanja faze 3, a ne savjet. Liječnik ga prilagođava. Svaki se korak može promijeniti.', planned: 'Planirano (stepenasto povećanje iz ispitivanja): {{mg}} mg' },
    vol: { line: '{{mg}} mg uz {{conc}} mg/ml iznosi {{ml}} ml, odnosno {{units}} jedinica na U-100 štrcaljki (100 jedinica = 1 ml).', short: '{{ml}} ml', check: 'Provjeri volumen s ljekarnikom ili liječnikom koji propisuje lijek.', fda: 'Upozorenje FDA-e o pogreškama u doziranju', noWater: 'Upiši volumen vode u bočici da vidiš koliki volumen izvući.', overVial: 'Ova je doza veća od cijele bočice. Provjeri brojeve.', tiny: 'Manje od 0,05 ml premalo je za odmjeravanje. Provjeri brojeve.', large: 'Više od 1 ml neobično je. Provjeri brojeve.' },
    tab: { guide: 'Vodič' },
    r: {
      sum_one: '{{count}} doza ({{mg}}), zadnja {{last}}, trenutno {{now}} tjedno', sum_few: '{{count}} doze ({{mg}}), zadnja {{last}}, trenutno {{now}} tjedno', sum_other: '{{count}} doza ({{mg}}), zadnja {{last}}, trenutno {{now}} tjedno', started: 'Prva doza', count: 'Doza u razdoblju', last: 'Zadnja doza', date: 'Datum', time: 'Vrijeme', site: 'Mjesto', latest: 'Zadnjih {{n}} od {{total}} doza', checks: 'Provjere nakon doze: {{count}}', noEffects: 'Nuspojave nisu zabilježene.',
    },
    v: { weight: 'Težina', pulse: 'Puls u mirovanju', bp: 'Krvni tlak' },
  },
  report: { area: { peptides: 'Peptidi' }, d: { extra: { peptides: 'Peptidi' } } },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
