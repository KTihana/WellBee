import i18n from '../../i18n';

/** Eating window strings (EN + HR informal "ti"): the Diary row, its Why? and the quiet line on Today's Eaten card. No fasting talk. */
const en = { mealWin: {
  label: 'Recommended eating window', yours: 'Your eating window', use: 'Use this', stop: 'Stop using it', follow: 'Back to recommended', from: 'From', until: 'Until',
  statusEating: 'Eating hours · {{left}} left', statusNot: 'Not eating hours · eating in {{left}}',
  dur: { hm: '{{h}} h {{min}} min', h: '{{h}} h', min: '{{min}} min' },
  why: 'Why?', lastBy: 'Recommended last meal by {{time}}',
  first: 'The first meal is planned about 1 to 2 hours after you wake up.',
  chrono: 'Your DNA nudges your sleep time a little, so the window moves with it.',
  last: 'The last meal is {{h}} h before lights out ({{time}}), the same time as on the Sleep page. In lab studies, a dinner close to sleep raised blood sugar.',
  lastDna: 'Your DNA suggests finishing dinner at least {{h}} h before lights out ({{time}}), the same time as on the Sleep page.',
  length: 'A steady window of about 10 to 12 hours is plenty. Strict fasting has no proven extra benefit, so this is a guide, not a rule.',
  pattern: { first: 'The start follows when you usually eat first (around {{time}}).', last: 'The end follows when you usually finish (around {{lastTime}}).', both: 'The window follows your real meals: first around {{time}}, last around {{lastTime}}.' },
  luteal: 'Hungrier before your period? A protein-rich snack is fine. The window stays the same.',
} };
const hr = { mealWin: {
  label: 'Preporučeni prozor za jelo', yours: 'Tvoj prozor za jelo', use: 'Koristi ovo', stop: 'Prestani koristiti', follow: 'Natrag na preporuku', from: 'Od', until: 'Do',
  statusEating: 'Vrijeme za jelo · još {{left}}', statusNot: 'Bez jela · jelo za {{left}}',
  dur: { hm: '{{h}} h {{min}} min', h: '{{h}} h', min: '{{min}} min' },
  why: 'Zašto?', lastBy: 'Preporučeni zadnji obrok do {{time}}',
  first: 'Prvi obrok je planiran oko 1 do 2 sata nakon buđenja.',
  chrono: 'Tvoja DNK malo pomiče vrijeme spavanja, pa se prozor pomiče s njim.',
  last: 'Zadnji obrok je {{h}} h prije gašenja svjetla ({{time}}), isto kao na stranici Spavanje. U laboratorijskim istraživanjima večera blizu spavanja povisila je šećer u krvi.',
  lastDna: 'Tvoja DNK sugerira da večeru završiš barem {{h}} h prije gašenja svjetla ({{time}}), isto kao na stranici Spavanje.',
  length: 'Ujednačen prozor od oko 10 do 12 sati sasvim je dovoljan. Strogo gladovanje nema dokazanu dodatnu korist, pa je ovo vodič, a ne pravilo.',
  pattern: { first: 'Početak prati kad obično prvi put jedeš (oko {{time}}).', last: 'Kraj prati kad obično završiš (oko {{lastTime}}).', both: 'Prozor prati tvoje stvarne obroke: prvi oko {{time}}, zadnji oko {{lastTime}}.' },
  luteal: 'Gladnija si prije menstruacije? Užina bogata bjelančevinama je u redu. Prozor ostaje isti.',
} };
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
