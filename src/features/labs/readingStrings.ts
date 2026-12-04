import i18n from '../../i18n';

/** Home readings (blood pressure, blood sugar) strings, EN + HR. */
const en = { readings: {
  kind: { bp: 'Blood pressure', glucose: 'Blood sugar', pulse: 'Pulse', temp: 'Temperature' }, type: 'Type', value: 'Value',
  bp: 'Blood pressure', sugar: 'Blood sugar', add: 'Add reading', editTitle: 'Edit reading', empty: 'No readings yet.',
  sys: 'Top number (systolic, mmHg)', dia: 'Bottom number (diastolic, mmHg)', pulse: 'Pulse (bpm, optional)', mmol: 'Blood sugar (mmol/L)', when: 'When', date: 'Date', time: 'Time', more: 'Date and time', less: 'Less',
  context: { label: 'When was it?', fasting: 'Fasting', before: 'Before a meal', after: 'After a meal (2 h)', random: 'Random' },
  cat: { normal: 'In the usual range', elevated: 'A little raised', stage1: 'Raised', stage2: 'High', crisis: 'Very high', low: 'Low', raised: 'A little raised', high: 'High' },
  doctor: 'Contact a doctor about this reading.',
  avg7: '7 days', avg30: '30 days', avgOf: 'Average, {{n}} readings', recent: 'Recent', trend: 'Last 30 days',
  save: 'Save', saved: '{{name}} saved: {{value}}', removed: '{{name}} removed', why: 'Why?',
  whyBp: 'Ranges from the 2017 ACC/AHA guideline: under 120/80 is usual, 130/80 and over is raised, 140/90 and over is high. A home average counts more than one reading.',
  whySugar: 'Fasting or before a meal: under 5.6 is usual, 5.6 to 6.9 is a little raised, 7.0 and over is high. Two hours after eating or at a random time: under 7.8 is usual, 7.8 to 11.0 is a little raised, 11.1 and over is high.',
  note: 'These are general ranges for adults, not a diagnosis. Your doctor\'s advice comes first.', sources: 'Sources',
} };
const hr = { readings: {
  kind: { bp: 'Krvni tlak', glucose: 'Šećer u krvi', pulse: 'Puls', temp: 'Temperatura' }, type: 'Vrsta', value: 'Vrijednost',
  bp: 'Krvni tlak', sugar: 'Šećer u krvi', add: 'Dodaj mjerenje', editTitle: 'Uredi mjerenje', empty: 'Još nema mjerenja.',
  sys: 'Gornji broj (sistolički, mmHg)', dia: 'Donji broj (dijastolički, mmHg)', pulse: 'Puls (bpm, neobavezno)', mmol: 'Šećer u krvi (mmol/L)', when: 'Kada', date: 'Datum', time: 'Vrijeme', more: 'Datum i vrijeme', less: 'Manje',
  context: { label: 'Kada je izmjereno?', fasting: 'Natašte', before: 'Prije obroka', after: 'Nakon obroka (2 h)', random: 'Bilo kada' },
  cat: { normal: 'U uobičajenom rasponu', elevated: 'Malo povišen', stage1: 'Povišen', stage2: 'Visok', crisis: 'Vrlo visok', low: 'Nizak', raised: 'Malo povišen', high: 'Visok' },
  doctor: 'Javi se liječniku zbog ovog mjerenja.',
  avg7: '7 dana', avg30: '30 dana', avgOf: 'Prosjek, {{n}} mjerenja', recent: 'Nedavno', trend: 'Zadnjih 30 dana',
  save: 'Spremi', saved: '{{name}} spremljen: {{value}}', removed: '{{name}} uklonjen', why: 'Zašto?',
  whyBp: 'Rasponi prema smjernicama ACC/AHA iz 2017.: ispod 120/80 je uobičajeno, 130/80 i više je povišeno, 140/90 i više je visoko. Kućni prosjek vrijedi više od jednog mjerenja.',
  whySugar: 'Natašte ili prije obroka: ispod 5,6 je uobičajeno, 5,6 do 6,9 malo povišeno, 7,0 i više visoko. Dva sata nakon jela ili bilo kada: ispod 7,8 je uobičajeno, 7,8 do 11,0 malo povišeno, 11,1 i više visoko.',
  note: 'To su opći rasponi za odrasle, a ne dijagnoza. Savjet liječnika je na prvom mjestu.', sources: 'Izvori',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
