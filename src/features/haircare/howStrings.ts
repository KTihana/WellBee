import i18n from '../../i18n';

/** `hair.how` strings (EN/HR): the one-line how-to of a step row, the how-to block of the step sheet and the guided screen, and "Why this order?". */
const en = {
  hair: {
    how: {
      phase: { preDry: 'Before the shower · dry hair', wet: 'In the shower · wet hair', damp: 'After the towel · damp hair', dry: 'On dry hair' },
      tag: { dry: 'Dry', wet: 'Wet', damp: 'Damp', dampDry: 'Damp or dry' },
      stateLong: { dry: 'Dry hair', wet: 'Wet hair', damp: 'Damp hair (towel-dried)', dampDry: 'Damp (towel-dried) or dry scalp, not dripping wet' },
      where: { scalp: 'scalp', lengths: 'lengths', all: 'all over' },
      whereLong: { scalp: 'Scalp and roots', lengths: 'Mid-lengths to ends', all: 'All over' },
      min: '{{n}} min', thenRinse: '{{time}}, then rinse', noRinseAfter: '{{time}}, no rinse', rinse: 'rinse', noRinse: 'no rinse',
      label: { state: 'Hair', where: 'Where', amount: 'Amount', time: 'How long', rinse: 'Rinse', tip: 'Tip', own: 'Your product says' },
      massage: 'Massage for {{n}} min', leave: 'Leave on for {{n}} min', noWait: 'No waiting',
      rinseYes: 'Yes, with lukewarm water', rinseNo: 'No, leave it in',
      checkLabel: 'Check the label for exact time', method: 'Method', unit: 'min',
      why: 'Why this order?',
      rule: {
        order: 'Wash day goes from oil and cleansing, through conditioning and leave-ins, to heat protection and styling.',
        prewash: 'Pre-wash products go on dry hair, before it gets wet.',
        scalpShampoo: 'Shampoo goes on the scalp, not the lengths: the foam rinses through them, so hair is not dried out.',
        condition: 'Conditioner follows shampoo, on the lengths. Comb it through with a wide-tooth comb.',
        maskSqueeze: 'A mask takes the place of conditioner. Squeeze out the water first so it is not diluted.',
        leaveIn: 'Leave-ins go on damp, towel-dried hair, after you rinse.',
        heat: 'Heat protectant goes on before every blow-dry or hot tool, with low or medium heat.',
        scalpSerum: 'A leave-on scalp serum goes on a towel-dried (damp) or dry scalp, not dripping wet: part the hair, apply to the scalp, massage, no rinse.',
      },
    },
    sheet: { goesOn: 'Hair: {{state}}', directions: 'Directions', directionsPh: 'Daily, on the scalp' },
  },
};
const hr = {
  hair: {
    how: {
      phase: { preDry: 'Prije tuširanja · suha kosa', wet: 'Pod tušem · mokra kosa', damp: 'Nakon ručnika · vlažna kosa', dry: 'Na suhu kosu' },
      tag: { dry: 'Suha', wet: 'Mokra', damp: 'Vlažna', dampDry: 'Vlažna ili suha' },
      stateLong: { dry: 'Suha kosa', wet: 'Mokra kosa', damp: 'Vlažna kosa (osušena ručnikom)', dampDry: 'Vlažno (osušeno ručnikom) ili suho vlasište, ne mokro' },
      where: { scalp: 'vlasište', lengths: 'duljine', all: 'cijela kosa' },
      whereLong: { scalp: 'Vlasište i korijeni', lengths: 'Od sredine duljina do vrhova', all: 'Cijela kosa' },
      min: '{{n}} min', thenRinse: '{{time}}, zatim isperi', noRinseAfter: '{{time}}, bez ispiranja', rinse: 'isperi', noRinse: 'bez ispiranja',
      label: { state: 'Kosa', where: 'Gdje', amount: 'Količina', time: 'Koliko dugo', rinse: 'Ispiranje', tip: 'Savjet', own: 'Proizvod kaže' },
      massage: 'Masiraj {{n}} min', leave: 'Ostavi {{n}} min', noWait: 'Bez čekanja',
      rinseYes: 'Da, mlakom vodom', rinseNo: 'Ne, ostavi u kosi',
      checkLabel: 'Točno vrijeme provjeri na pakiranju', method: 'Način', unit: 'min',
      why: 'Zašto ovaj redoslijed?',
      rule: {
        order: 'Dan pranja ide od ulja i čišćenja, preko njege i proizvoda bez ispiranja, do zaštite od topline i oblikovanja.',
        prewash: 'Proizvodi prije pranja idu na suhu kosu, prije nego se smoči.',
        scalpShampoo: 'Šampon ide na vlasište, ne na duljine: pjena ih opere dok ispireš pa se kosa ne isuši.',
        condition: 'Regenerator dolazi nakon šampona, na duljine. Prođi ga češljem širokih zubaca.',
        maskSqueeze: 'Maska dolazi umjesto regeneratora. Prvo iscijedi vodu da se ne razrijedi.',
        leaveIn: 'Proizvodi bez ispiranja idu na vlažnu kosu, osušenu ručnikom, nakon ispiranja.',
        heat: 'Zaštita od topline ide prije svakog sušenja ili uređaja na toplinu, uz nisku ili srednju temperaturu.',
        scalpSerum: 'Serum za vlasište bez ispiranja ide na vlasište osušeno ručnikom (vlažno) ili suho, ne mokro: razdvoji kosu, nanesi na vlasište, masiraj, ne ispiri.',
      },
    },
    sheet: { goesOn: 'Kosa: {{state}}', directions: 'Upute', directionsPh: 'Svaki dan, na vlasište' },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
