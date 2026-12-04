import i18n from '../../i18n';

/** `skin.layer` strings (EN/HR): the damp / dry note on a step and the "Why this order?" block (one sentence per sourced rule). */
const en = {
  skin: {
    layer: {
      damp: 'On damp skin', dry: 'On dry skin', notWith: 'Not with {{x}} · alternate nights', other: { retinoid: 'retinol', acid: 'acids', bpo: 'benzoyl peroxide' }, why: 'Why this order?', source: 'Sources',
      rule: {
        order: 'Cleanse first, then treatments, then moisturiser and sunscreen.',
        amVitc: 'Vitamin C is for the morning.',
        amSpf: 'Sunscreen is the morning finish, because retinoids and acids make skin more sun-sensitive.',
        pmRetinoid: 'Retinoids are for the evening.',
        dryRetinoid: 'Retinoids go on dry skin, about 20 to 30 minutes after washing.',
        pmAcid: 'Exfoliating acids are for the evening and make skin more sun-sensitive, so wear sunscreen the next day.',
        dampHydrator: 'Hydrating products go on while skin is still damp.',
      },
    },
  },
};
const hr = {
  skin: {
    layer: {
      damp: 'Na vlažnu kožu', dry: 'Na suhu kožu', notWith: 'Ne uz {{x}} · izmjenjuj večeri', other: { retinoid: 'retinol', acid: 'kiseline', bpo: 'benzoil peroksid' }, why: 'Zašto ovaj redoslijed?', source: 'Izvori',
      rule: {
        order: 'Prvo čišćenje, zatim tretmani, pa hidratantna krema i zaštita od sunca.',
        amVitc: 'Vitamin C je za jutro.',
        amSpf: 'Zaštita od sunca je jutarnji završetak jer retinoidi i kiseline čine kožu osjetljivijom na sunce.',
        pmRetinoid: 'Retinoidi su za večer.',
        dryRetinoid: 'Retinoidi idu na suhu kožu, oko 20 do 30 minuta nakon pranja.',
        pmAcid: 'Eksfolijacijske kiseline su za večer i čine kožu osjetljivijom na sunce pa sutradan koristi zaštitu od sunca.',
        dampHydrator: 'Hidratantni proizvodi idu dok je koža još vlažna.',
      },
    },
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
