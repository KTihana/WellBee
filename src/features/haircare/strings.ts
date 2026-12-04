import i18n from '../../i18n';
import '../live/strings.ts';
import '../nutrition/scanStrings.ts';
import '../inventory/strings.ts';
import '../today/strings.ts';

/** `hair` strings (EN/HR): the Hair care page, the guided routine and the Calendar kind. */
const en = {
  calendar: { kind: { haircare: 'Hair care' } },
  hair: {
    hero: { heat: 'Heat styling with no protectant on your shelf. A heat protectant helps.', mask: 'Mask day', mins: 'About {{n}} min' },
    kind: { wash: 'Wash day', light: 'Light day', rest: 'Rest day' },
    scalp: { title: 'Scalp today', fresh: 'Fresh', bit: 'A bit oily', oily: 'Oily', massage: 'Scalp massage', massageSub: 'Fingertips or brush', adjusted_one: 'Washing every {{count}} day now', adjusted_other: 'Washing every {{count}} days now' },
    heatNote: { text: '{{count}} heat days this week. A mask can help.', add: 'Add a mask day' },
    shed: { title: 'Shedding this month', none: 'None', little: 'A little', usual: 'Usual', more: 'More', lot: 'A lot', trend: 'Last 6 months', note: 'Heavier shedding for two months can have everyday causes, such as low iron, thyroid changes or the months after pregnancy. A GP can check; your Labs can hold the results.', source: 'NHS: Hair loss', labs: 'Open Labs' },
    photos: { title: 'Length and growth', length: 'Length', add: 'Add photo', before: 'Before', latest: 'Latest', month: 'A photo this month shows growth best.' },
    plan: { wash: 'Wash', mask: 'Mask', oil: 'Oil', heat: 'Heat', light: 'Light care', rest: 'Rest', scalp: 'Scalp care' },
    sched: { monthOpen: '{{day}}', done: 'done', wash: 'Wash day' },
    more: { plan: 'Month plan', products: 'My products' },
    shelf: { title: 'My shelf', add: 'Add product', empty: 'No products yet.', edit: 'Edit {{name}}', buy: 'Add a spare to list', good: 'Good until {{date}}', soon: 'Use by {{date}}', expired: 'Past its date' },
    type: { shampoo: 'Shampoo', conditioner: 'Conditioner', mask: 'Hair mask', leaveIn: 'Leave-in', oil: 'Hair oil', scalp: 'Scalp serum', heat: 'Heat protectant', styling: 'Styling', dry: 'Dry shampoo' },
    sheet: { new: 'New product', edit: 'Edit product', name: 'Name', brand: 'Brand', namePh: 'Argan oil', type: 'Type', scan: 'Scan', more: 'More', less: 'Less', openedOn: 'Opened on', today: 'Today', pao: 'Months after opening', save: 'Save', remove: 'Remove' },
    added: '{{name}} added', saved: 'Saved', removed: '{{name}} removed',
    edit: {
      backDone: 'Back to suggested',
      skip: 'Skip {{name}} today', skipped: '{{name}}, skipped today', wash: 'Wash day', light: 'Light day', 
      every: 'Wash every', days_one: '{{count}} day', days_other: '{{count}} days', less1: 'Wash less often', more1: 'Wash more often', hairType: 'Hair type', heatTools: 'I use heat tools', washHere: 'Wash on this day',
    },
    wash: { title: 'Wash days', plan: 'Set days', log: 'When I wash', suggest_one: 'Your scalp suggests every {{count}} day.', suggest_other: 'Your scalp suggests every {{count}} days.', use: 'Use this' },
    free: { title: 'Hair wash', today: 'Washed today', todayWord: 'today', other: 'Other day', last: 'Last wash: {{when}}', calTitle: 'Hair wash', logged: 'Wash logged', removed: 'Wash removed', pickDay: 'Which day?', none: 'No wash logged yet' },
    hairType: { straight: 'Straight', wavy: 'Wavy', curly: 'Curly', coily: 'Coily' },
    check: { title: 'How\'s your hair?' },
    routines: { title: 'Hair care', ticked: 'Hair care done', unticked: 'Hair care unticked', calTitle: 'Hair care' },
    guided: { close: 'Close', stepOf: 'Step {{n}} of {{total}}', next: 'Done, next step', finish: 'Done', skip: 'Skip this step', nextUp: 'Next: {{name}}', leaveOn: 'Leave it on', startTimer: 'Start {{time}} timer', again: 'Again', up: 'Time is up', allDone: '{{routine}} done', allDoneSub: 'Ticked for today.', back: 'Back to Hair care', lazy: 'Lazy version' },
    step: {
      oil: { name: 'Pre-wash oil', amount: 'A few drops on the scalp and lengths', tip: 'Massage it in gently on dry hair, then wash as usual.' },
      shampoo: { name: 'Shampoo', amount: 'A coin-sized amount', tip: 'Shampoo the scalp, not the lengths: the foam rinses through them. Lukewarm water.' },
      conditioner: { name: 'Conditioner', amount: 'A palm-sized amount', tip: 'Mid-lengths to ends, not the scalp. Comb it through with a wide-tooth comb.' },
      mask: { name: 'Mask', amount: 'A palm-sized amount', tip: 'Squeeze out water first so the mask isn\'t diluted. It takes the place of conditioner.' },
      scalp: { name: 'Scalp serum', amount: '2\u20133 pumps or a few drops', tip: 'Part the hair and apply to the scalp, then massage it in.' },
      massage: { name: 'Scalp massage', amount: 'About 2 minutes', tip: 'Fingertips, small slow circles over the whole scalp.' },
      leaveIn: { name: 'Leave-in', amount: 'A small amount', tip: 'Comb through damp lengths, ends first.' },
      heat: { name: 'Heat protectant', amount: 'A few sprays', tip: 'Heat protectant before every blow-dry or hot tool.' },
      heatTool: { name: 'Heat styling', amount: 'The lowest heat that works', tip: 'Keep the tool moving and do one pass per section.' },
      styling: { name: 'Styling', amount: 'A small amount', tip: 'Work it through from the mid-lengths to the ends.' },
      protect: { name: 'Protective style', amount: 'A braid, bun or twist', tip: 'Keep it loose, with no tight pulling at the roots.' },
      dry: { name: 'Dry shampoo', amount: 'A few short bursts', tip: 'Hold it at arm\'s length, work it into the roots, then brush out.' },
    },
  },
};
const hr = {
  calendar: { kind: { haircare: 'Njega kose' } },
  hair: {
    hero: { heat: 'Oblikuješ toplinom, a na polici nemaš zaštitu od topline. Pomogla bi ti.', mask: 'Dan maske', mins: 'Oko {{n}} min' },
    kind: { wash: 'Dan pranja', light: 'Lagani dan', rest: 'Dan odmora' },
    scalp: { title: 'Vlasište danas', fresh: 'Svježe', bit: 'Malo masno', oily: 'Masno', massage: 'Masaža vlasišta', massageSub: 'Prstima ili četkom', adjusted_one: 'Sada pereš kosu svaki {{count}} dan', adjusted_few: 'Sada pereš kosu svaka {{count}} dana', adjusted_other: 'Sada pereš kosu svakih {{count}} dana' },
    heatNote: { text: '{{count}} dana toplinskog oblikovanja ovaj tjedan. Maska može pomoći.', add: 'Dodaj dan maske' },
    shed: { title: 'Gubitak kose ovaj mjesec', none: 'Nema', little: 'Malo', usual: 'Uobičajeno', more: 'Više', lot: 'Puno', trend: 'Zadnjih 6 mjeseci', note: 'Pojačan gubitak kose dva mjeseca može imati svakodnevne uzroke, poput niskog željeza, promjena štitnjače ili mjeseci nakon trudnoće. Liječnik može provjeriti; u Nalazima možeš čuvati rezultate.', source: 'NHS: Gubitak kose', labs: 'Otvori Nalaze' },
    photos: { title: 'Duljina i rast', length: 'Duljina', add: 'Dodaj fotografiju', before: 'Prije', latest: 'Zadnja', month: 'Fotografija ovaj mjesec najbolje pokazuje rast.' },
    plan: { wash: 'Pranje', mask: 'Maska', oil: 'Ulje', heat: 'Toplina', light: 'Lagana njega', rest: 'Odmor', scalp: 'Njega vlasišta' },
    sched: { monthOpen: '{{day}}', done: 'gotovo', wash: 'Dan pranja' },
    more: { plan: 'Plan za mjesec', products: 'Moji proizvodi' },
    shelf: { title: 'Moja polica', add: 'Dodaj proizvod', empty: 'Još nema proizvoda.', edit: 'Uredi {{name}}', buy: 'Dodaj rezervu na popis', good: 'Dobro do {{date}}', soon: 'Potroši do {{date}}', expired: 'Prošao rok' },
    type: { shampoo: 'Šampon', conditioner: 'Regenerator', mask: 'Maska za kosu', leaveIn: 'Bez ispiranja', oil: 'Ulje za kosu', scalp: 'Serum za vlasište', heat: 'Zaštita od topline', styling: 'Oblikovanje', dry: 'Suhi šampon' },
    sheet: { new: 'Novi proizvod', edit: 'Uredi proizvod', name: 'Naziv', brand: 'Marka', namePh: 'Arganovo ulje', type: 'Vrsta', scan: 'Skeniraj', more: 'Više', less: 'Manje', openedOn: 'Otvoreno', today: 'Danas', pao: 'Mjeseci nakon otvaranja', save: 'Spremi', remove: 'Ukloni' },
    added: '{{name}} dodano', saved: 'Spremljeno', removed: '{{name}} uklonjeno',
    edit: {
      backDone: 'Natrag na predloženo',
      skip: 'Preskoči {{name}} danas', skipped: '{{name}}, preskočeno danas', wash: 'Dan pranja', light: 'Lagani dan', 
      every: 'Pranje svakih', days_one: '{{count}} dan', days_few: '{{count}} dana', days_other: '{{count}} dana', less1: 'Rjeđe pranje', more1: 'Češće pranje', hairType: 'Vrsta kose', heatTools: 'Koristim uređaje na toplinu', washHere: 'Pranje na ovaj dan',
    },
    wash: { title: 'Dani pranja', plan: 'Raspored', log: 'Kad operem', suggest_one: 'Tvoje vlasište predlaže svaki {{count}} dan.', suggest_few: 'Tvoje vlasište predlaže svaka {{count}} dana.', suggest_other: 'Tvoje vlasište predlaže svakih {{count}} dana.', use: 'Koristi ovo' },
    free: { title: 'Pranje kose', today: 'Oprala sam danas', todayWord: 'danas', other: 'Drugi dan', last: 'Zadnje pranje: {{when}}', calTitle: 'Pranje kose', logged: 'Pranje zabilježeno', removed: 'Pranje uklonjeno', pickDay: 'Koji dan?', none: 'Još nema zabilježenog pranja' },
    hairType: { straight: 'Ravna', wavy: 'Valovita', curly: 'Kovrčava', coily: 'Jako kovrčava' },
    check: { title: 'Kakva ti je kosa?' },
    routines: { title: 'Njega kose', ticked: 'Njega kose gotova', unticked: 'Njega kose poništena', calTitle: 'Njega kose' },
    guided: { close: 'Zatvori', stepOf: 'Korak {{n}} od {{total}}', next: 'Gotovo, idući korak', finish: 'Gotovo', skip: 'Preskoči ovaj korak', nextUp: 'Sljedeće: {{name}}', leaveOn: 'Ostavi da djeluje', startTimer: 'Pokreni mjerač {{time}}', again: 'Ponovo', up: 'Vrijeme je isteklo', allDone: '{{routine}} gotovo', allDoneSub: 'Označeno za danas.', back: 'Natrag na njegu kose', lazy: 'Lijena verzija' },
    step: {
      oil: { name: 'Ulje prije pranja', amount: 'Nekoliko kapi na vlasište i duljine', tip: 'Nježno utrljaj u suhu kosu, zatim operi kao i inače.' },
      shampoo: { name: 'Šampon', amount: 'Količina veličine kovanice', tip: 'Šampon na vlasište, ne na duljine: pjena ih opere dok ispireš. Mlaka voda.' },
      conditioner: { name: 'Regenerator', amount: 'Količina veličine dlana', tip: 'Od sredine duljina do vrhova, ne na vlasište. Prođi češljem širokih zubaca.' },
      mask: { name: 'Maska', amount: 'Količina veličine dlana', tip: 'Prvo iscijedi vodu da se maska ne razrijedi. Dolazi umjesto regeneratora.' },
      scalp: { name: 'Serum za vlasište', amount: '2\u20133 potiska ili nekoliko kapi', tip: 'Razdvoji kosu, nanesi na vlasište i uspi masažom.' },
      massage: { name: 'Masaža vlasišta', amount: 'Oko 2 minute', tip: 'Vrhovima prstiju, malim sporim krugovima po cijelom vlasištu.' },
      leaveIn: { name: 'Bez ispiranja', amount: 'Mala količina', tip: 'Provuci češljem kroz vlažne duljine, počni od vrhova.' },
      heat: { name: 'Zaštita od topline', amount: 'Nekoliko prskanja', tip: 'Zaštita od topline prije svakog sušenja ili uređaja na toplinu.' },
      heatTool: { name: 'Oblikovanje toplinom', amount: 'Najniža temperatura koja radi', tip: 'Drži uređaj u pokretu i prođi samo jednom po pramenu.' },
      styling: { name: 'Oblikovanje', amount: 'Mala količina', tip: 'Provuci od sredine duljina do vrhova.' },
      protect: { name: 'Zaštitna frizura', amount: 'Pletenica, punđa ili uvijeni pramenovi', tip: 'Neka bude opuštena, bez jakog povlačenja kod korijena.' },
      dry: { name: 'Suhi šampon', amount: 'Nekoliko kratkih prskanja', tip: 'Drži na dužini ruke, uvuci u korijene pa iščetkaj.' },
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
