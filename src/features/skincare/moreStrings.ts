import i18n from '../../i18n';
import '../cycle/strings.ts';
import './strings.ts';

/** Skincare More screens (EN + HR): treatments, body / lips / hands, face massage, progress photos. */
const en = {
  skin: {
    hero: {
      settling: 'Gentle routine while your skin settles after your treatment.',
      settlingUntil: 'Be gentle until {{date}} — actives paused.',
    },
    treat: {
      nextTitle: 'Next session', recovery: 'Recovery', calm: 'Skin is calm.', moreTitle: 'More', depthGuide: 'Needle depth guide', keepOff: 'Keep off the eyelids. At 0.5 mm and shallower, keep off the lips too.', yours: 'Your last session', guideMore: 'How to and safety',
      badge: { suggested: 'Suggested', planned: 'Planned', none: 'Not planned' },
      nothingYet: 'Nothing planned yet', nothingSub: 'Log a session and we’ll suggest your next date.',
      inToday: 'Today', inTomorrow: 'Tomorrow', inDays_one: 'In {{count}} day', inDays_other: 'In {{count}} days', overdue_one: '{{count}} day overdue', overdue_other: '{{count}} days overdue',
      title: 'Microneedling', log: 'Log session', logged: 'Session logged', removed: 'Session removed', remove: 'Remove session from {{date}}', last: 'Last session', none: 'No sessions yet.',
      loggedCount_one: '{{count}} logged', loggedCount_other: '{{count}} logged',
      agoToday: 'Today', agoYesterday: 'Yesterday', agoDays_one: '{{count}} day ago', agoDays_other: '{{count}} days ago', agoWeeks_one: '{{count}} week ago', agoWeeks_other: '{{count}} weeks ago', agoMonths_one: '{{count}} month ago', agoMonths_other: '{{count}} months ago',
      lblDepth: 'Depth', lblNeedle: 'Needle', lblWhere: 'Where', lblTreated: 'Treated', lblRedness: 'Redness', dayShort: 'Day {{n}}',
      depth: 'Needle depth', mm: '{{n}} mm', setting: 'Where', home: 'At home', clinic: 'Clinic', date: 'Date', history: 'Sessions',
      next: 'Next session around {{date}}', every: 'Gap between sessions', weeks_one: '{{count}} week', weeks_other: '{{count}} weeks', fewer: 'Fewer weeks', more: 'More weeks',
      settling: 'Be gentle until {{date}} — actives paused.', aftercare: 'Keep it gentle for now: no retinol or exfoliating acids. Cleanser, moisturiser and SPF in the morning.',
      otherDay: 'Other day', editSession: 'Edit session', save: 'Save', redTitle: 'Redness', redDay_zero: 'Session day', redDay_one: 'Day {{count}} after', redDay_other: 'Day {{count}} after', rd: { none: 'None', mild: 'Mild', red: 'Red', veryRed: 'Very red' },
      hold: 'Skip the next session until your skin has settled.', trail: 'Redness', trailLine: 'Redness · {{list}}', dayN: 'day {{n}}', photos: 'Photos to compare', area: { wrinkles: 'Wrinkles', eyebags: 'Eye bags' }, addArea: 'Add area', areaPh: 'Area name', addPhoto: 'Add photo', before: 'Before', latest: 'Latest',
      aftercareTitle: 'Aftercare', needleDepths: 'Needle depths', colDepth: 'Depth', colWhy: 'Why', colWhere: 'Where', colOften: 'How often', who: { home: 'Home', careful: 'Careful', clinic: 'Clinic' }, howHome: 'How to do it at home', safeTo: 'Not if', seeDoctor: 'See a doctor if',
      addCal: 'Add to calendar', onCal: 'On your calendar', calTitle: 'Microneedling session', calAdded: 'Added to your calendar', due: 'Microneedling', moreOpts: 'Different date', lessOpts: 'Less',
      needleType: 'Needles', needleTypes: { '12-pin': '12-pin', '36-pin': '36-pin', nano: 'Nano', roller: 'Roller', stamp: 'Stamp' },
      product: 'Product used', productPh: 'e.g. Hyaluronic acid serum',
      spots: 'Spots', spotNames: { forehead: 'Forehead', cheeks: 'Cheeks', underEye: 'Under-eye', nose: 'Nose', chin: 'Chin', jawline: 'Jawline', neck: 'Neck', scalp: 'Scalp / hair' },
      addCalOnSave: 'Add next session to calendar',
    },
    addon: {
      title: 'Body, lips and hands', body: 'Body', lips: 'Lips', hands: 'Hands',
      name: { body: 'Body lotion', lips: 'Lip balm', hands: 'Hand cream' },
      when: { body: 'Evening', lips: 'Morning and evening', hands: 'Morning and evening' },
    },
    massage: {
      loggedMin: 'Massage {{n}} min', howTo: 'How to', safe: 'Not if', tips: 'Tips',
      title: 'Face massage', start: 'Start', min: '{{n}} min', length: 'Length', settling: 'Your skin is settling after a treatment. Better to skip this for now.',
      prep: 'A little oil or moisturiser helps your fingers or gua sha glide. Light pressure, always upward and outward.',
      why: 'Massage and gua sha are for relaxation: lasting skin benefits are not proven. Skip over breakouts or sore skin.',
      pause: 'Pause', resume: 'Resume', next: 'Next area', nextStep: 'Next', done: 'Done', allDone: 'Massage done', allDoneSub: 'Well done.', back: 'Back to Skincare', up: 'left',
      routines: 'Guided massages', stepCount_one: '{{count}} step', stepCount_other: '{{count}} steps',
      zone: {
        neck: { name: 'Neck', tip: 'Stroke upward from the collarbone to the jaw. Five times each side.' },
        jaw: { name: 'Jawline', tip: 'Slide from the chin toward the ears. Five times each side.' },
        cheeks: { name: 'Cheeks', tip: 'From the nose outward toward the ears, with light pressure.' },
        eyes: { name: 'Around the eyes', tip: 'Very light, from the inner corner outward. Skip it if the skin is irritated.' },
        forehead: { name: 'Forehead', tip: 'From the brows up to the hairline, then out to the temples.' },
      },
    },
    photos: {
      title: 'Progress photos', add: 'Add photo', compare: 'Compare', before: 'Before', after: 'After',
      slider: 'Move to compare', open: 'Photo from {{date}}', added: 'Photo saved', removed: 'Photo deleted', close: 'Close',
    },
  },
};
const hr = {
  skin: {
    hero: {
      settling: 'Nježna rutina dok se koža smiruje nakon tretmana.',
      settlingUntil: 'Nježno do {{date}} — bez aktivnih sastojaka.',
    },
    treat: {
      nextTitle: 'Sljedeća seansa', recovery: 'Oporavak', calm: 'Koža je mirna.', moreTitle: 'Više', depthGuide: 'Vodič za dubinu igle', keepOff: 'Izbjegavaj kapke. Kod 0,5 mm i pliće izbjegavaj i usne.', yours: 'Tvoja zadnja seansa', guideMore: 'Kako i sigurnost',
      badge: { suggested: 'Predloženo', planned: 'Planirano', none: 'Nije planirano' },
      nothingYet: 'Još ništa nije planirano', nothingSub: 'Zabilježi seansu i predložit ćemo sljedeći datum.',
      inToday: 'Danas', inTomorrow: 'Sutra', inDays_one: 'Za {{count}} dan', inDays_few: 'Za {{count}} dana', inDays_other: 'Za {{count}} dana', overdue_one: 'Kasni {{count}} dan', overdue_few: 'Kasni {{count}} dana', overdue_other: 'Kasni {{count}} dana',
      title: 'Mikroigličanje', log: 'Zabilježi seansu', logged: 'Seansa spremljena', removed: 'Seansa uklonjena', remove: 'Ukloni seansu od {{date}}', last: 'Zadnja seansa', none: 'Još nema seansi.',
      loggedCount_one: '{{count}} zabilježena', loggedCount_few: '{{count}} zabilježene', loggedCount_other: '{{count}} zabilježenih',
      agoToday: 'Danas', agoYesterday: 'Jučer', agoDays_one: 'Prije {{count}} dan', agoDays_few: 'Prije {{count}} dana', agoDays_other: 'Prije {{count}} dana', agoWeeks_one: 'Prije {{count}} tjedan', agoWeeks_few: 'Prije {{count}} tjedna', agoWeeks_other: 'Prije {{count}} tjedana', agoMonths_one: 'Prije {{count}} mjesec', agoMonths_few: 'Prije {{count}} mjeseca', agoMonths_other: 'Prije {{count}} mjeseci',
      lblDepth: 'Dubina', lblNeedle: 'Iglice', lblWhere: 'Gdje', lblTreated: 'Tretirano', lblRedness: 'Crvenilo', dayShort: 'Dan {{n}}',
      depth: 'Dubina igle', mm: '{{n}} mm', setting: 'Gdje', home: 'Kod kuće', clinic: 'Klinika', date: 'Datum', history: 'Seanse',
      next: 'Sljedeća seansa oko {{date}}', every: 'Razmak između seansi', weeks_one: '{{count}} tjedan', weeks_few: '{{count}} tjedna', weeks_other: '{{count}} tjedana', fewer: 'Manje tjedana', more: 'Više tjedana',
      settling: 'Nježno do {{date}} — bez aktivnih sastojaka.', aftercare: 'Za sada nježno: bez retinola i kiselina za pilinge. Čistač, hidratantna krema i SPF ujutro.',
      otherDay: 'Drugi dan', editSession: 'Uredi seansu', save: 'Spremi', redTitle: 'Crvenilo', redDay_zero: 'Dan seanse', redDay_one: '{{count}}. dan nakon', redDay_other: '{{count}}. dan nakon', rd: { none: 'Nema', mild: 'Blago', red: 'Crveno', veryRed: 'Jako crveno' },
      hold: 'Preskoči sljedeću seansu dok se koža ne smiri.', trail: 'Crvenilo', trailLine: 'Crvenilo · {{list}}', dayN: 'dan {{n}}', photos: 'Fotografije za usporedbu', area: { wrinkles: 'Bore', eyebags: 'Podočnjaci' }, addArea: 'Dodaj područje', areaPh: 'Naziv područja', addPhoto: 'Dodaj fotografiju', before: 'Prije', latest: 'Zadnja',
      aftercareTitle: 'Njega nakon', needleDepths: 'Dubine igle', colDepth: 'Dubina', colWhy: 'Zašto', colWhere: 'Gdje', colOften: 'Koliko često', who: { home: 'Kod kuće', careful: 'Oprezno', clinic: 'Klinika' }, howHome: 'Kako kod kuće', safeTo: 'Ne ako', seeDoctor: 'Posjeti liječnika ako',
      addCal: 'Dodaj u kalendar', onCal: 'U tvom kalendaru', calTitle: 'Seansa mikroigličanja', calAdded: 'Dodano u kalendar', due: 'Mikroigličanje', moreOpts: 'Drugi datum', lessOpts: 'Manje',
      needleType: 'Iglice', needleTypes: { '12-pin': '12-pin', '36-pin': '36-pin', nano: 'Nano', roller: 'Valjak', stamp: 'Pečat' },
      product: 'Korišteni proizvod', productPh: 'npr. Hijaluronski serum',
      spots: 'Područja', spotNames: { forehead: 'Čelo', cheeks: 'Obrazi', underEye: 'Područje oko očiju', nose: 'Nos', chin: 'Brada', jawline: 'Linija čeljusti', neck: 'Vrat', scalp: 'Vlasište / kosa' },
      addCalOnSave: 'Dodaj sljedeću seansu u kalendar',
    },
    addon: {
      title: 'Tijelo, usne i ruke', body: 'Tijelo', lips: 'Usne', hands: 'Ruke',
      name: { body: 'Losion za tijelo', lips: 'Balzam za usne', hands: 'Krema za ruke' },
      when: { body: 'Večer', lips: 'Jutro i večer', hands: 'Jutro i večer' },
    },
    massage: {
      loggedMin: 'Masaža {{n}} min', howTo: 'Kako', safe: 'Ne ako', tips: 'Savjeti',
      title: 'Masaža lica', start: 'Kreni', min: '{{n}} min', length: 'Trajanje', settling: 'Koža se smiruje nakon tretmana. Bolje ovo za sada preskoči.',
      prep: 'Malo ulja ili hidratantne kreme pomaže da prsti ili gua sha lakše kližu. Lagan pritisak, uvijek prema gore i van.',
      why: 'Masaža i gua sha služe opuštanju: trajne koristi za kožu nisu dokazane. Preskoči preko prištića ili bolne kože.',
      pause: 'Pauza', resume: 'Nastavi', next: 'Sljedeće područje', nextStep: 'Dalje', done: 'Gotovo', allDone: 'Masaža gotova', allDoneSub: 'Bravo.', back: 'Natrag na njegu kože', up: 'preostalo',
      routines: 'Vođene masaže', stepCount_one: '{{count}} korak', stepCount_few: '{{count}} koraka', stepCount_other: '{{count}} koraka',
      zone: {
        neck: { name: 'Vrat', tip: 'Povlači prema gore, od ključne kosti do čeljusti. Pet puta sa svake strane.' },
        jaw: { name: 'Linija čeljusti', tip: 'Klizi od brade prema ušima. Pet puta sa svake strane.' },
        cheeks: { name: 'Obrazi', tip: 'Od nosa prema van, prema ušima, s lakim pritiskom.' },
        eyes: { name: 'Oko očiju', tip: 'Vrlo lagano, od unutarnjeg kuta prema van. Preskoči ako je koža nadražena.' },
        forehead: { name: 'Čelo', tip: 'Od obrva prema liniji kose, a zatim prema sljepoočnicama.' },
      },
    },
    photos: {
      title: 'Fotografije napretka', add: 'Dodaj fotografiju', compare: 'Usporedi', before: 'Prije', after: 'Poslije',
      slider: 'Povuci za usporedbu', open: 'Fotografija od {{date}}', added: 'Fotografija spremljena', removed: 'Fotografija obrisana', close: 'Zatvori',
    },
  },
};
const stepEn = {
  skin: { step: {
    body: { name: 'Body', amount: 'Enough for arms and legs', tip: 'Smooth it in after the shower, while skin is still a little damp.' },
    lips: { name: 'Lips', amount: 'A thin layer', tip: 'Reapply through the day when lips feel dry.' },
    hands: { name: 'Hands', amount: 'A pea-sized amount', tip: 'Work it in between the fingers and around the nails.' },
  } },
};
const stepHr = {
  skin: { step: {
    body: { name: 'Tijelo', amount: 'Dovoljno za ruke i noge', tip: 'Utrljaj nakon tuširanja, dok je koža još malo vlažna.' },
    lips: { name: 'Usne', amount: 'Tanak sloj', tip: 'Nanesi ponovno tijekom dana kad usne budu suhe.' },
    hands: { name: 'Ruke', amount: 'Količina veličine graška', tip: 'Utrljaj među prste i oko noktiju.' },
  } },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
i18n.addResourceBundle('en', 'translation', stepEn, true, true);
i18n.addResourceBundle('hr', 'translation', stepHr, true, true);
