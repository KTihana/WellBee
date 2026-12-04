import i18n from '../../i18n';

/** `prod` strings (EN/HR): the shared add-product flow, product view, ingredient popover and shopping list of Skin care and Hair care. */
const en = {
  ranOut: { button: 'Ran out', addToList: 'Add to list', noThanks: 'Okay', ask: '{{name}} ran out', listed: '{{name}} ran out, added to your list', ignored: '{{name}} ran out' },
  prod: {
    add: 'Add product', addTitle: 'Add a product', search: 'Search brand or product', popular: 'Popular brands', products: '{{count}} products', back: 'Back',
    scan: 'Scan barcode', photo: 'Ingredients photo', addToList: 'Add to the shopping list', cameraNeedsHttps: 'The camera needs a secure connection (https).',
    newOne: 'Add “{{name}}”', noMatch: 'Nothing found.', noList: 'No ingredient list yet', hasList: '{{count}} ingredients',
    to: 'Add to', shelf: 'My shelf', buy: 'Shopping list', note: 'Note (optional)', link: 'Link (optional)',
    onShelf: '{{name}} added to your shelf', onList: '{{name}} added to the shopping list', moved: '{{name}} moved to your shelf', gotIt: 'Bought {{name}}',
    ingredients: 'Ingredients', ingFrom: 'Ingredients from {{source}}', ingPhoto: 'Ingredients read from a photo', ingObf: 'Open Beauty Facts', ingBrand: 'the brand', ingMore: 'Check the pack for the latest list.',
    addIng: 'Add ingredients from a photo', reading: 'Reading the photo…', readFail: 'Could not read the photo. Try again with more light.', loadFail: 'Could not load the reader. Try again.', empty: 'No ingredients found in the photo.',
    scanTitle: 'Scan barcode', found: 'Found {{name}}', notFound: 'Not found. Pick a brand or take a photo of the ingredients.', offline: 'Can’t reach the product database.', allow: 'Look up online', unknown: 'No ingredients yet',
    nameIt: 'What is it called?', namePh: 'Product name', save: 'Add', ingredientsN: 'Ingredients ({{count}})',
    good: 'Good for', caution: 'Heads-up', source: 'Source', closePop: 'Close', known: '{{name}}: tap for what it does',
    open: 'Open {{name}}', shoppingN: 'Shopping list ({{count}})', empty2: 'Nothing to buy.', bought: 'Bought {{name}}', removeFromList: 'Remove {{name}} from the list',
    ownRow: 'Add your own', ownFor: 'Add “{{name}}” as your own', ownTitle: 'Your own product', brandOpt: 'Brand (optional)', typeOpt: 'Type (optional)', ingSearch: 'Add an ingredient', ingAddOwn: 'Add “{{name}}”', removeIng: 'Remove {{name}}', addIngredients: 'Add ingredients',
    function: 'Role:', box: { shelf: 'Shelf', fridge: 'Fridge', where: 'Keep it in', fridgeLine: 'Store in the fridge after opening.', source: 'Source: {{source}}' },
    from: 'From', type: 'Type', edit: 'Edit', remove: 'Remove', boughtBtn: 'Bought', notFor: 'Not while trying or pregnant', clashWith: 'Clashes with your {{with}}', howToUse: 'How to use', directionsPh: 'e.g. Apply 2–3 drops at night before moisturiser',
  },
};
const hr = {
  ranOut: { button: 'Potrošeno', addToList: 'Dodaj na popis', noThanks: 'U redu', ask: 'Potrošeno: {{name}}', listed: 'Potrošeno: {{name}}, dodano na popis', ignored: 'Potrošeno: {{name}}' },
  prod: {
    add: 'Dodaj proizvod', addTitle: 'Dodaj proizvod', search: 'Traži marku ili proizvod', popular: 'Popularne marke', products: '{{count}} proizvoda', back: 'Natrag',
    scan: 'Skeniraj barkod', photo: 'Slika sastojaka', addToList: 'Dodaj na popis za kupnju', cameraNeedsHttps: 'Kamera treba sigurnu vezu (https).',
    newOne: 'Dodaj “{{name}}”', noMatch: 'Ništa nije pronađeno.', noList: 'Još nema popisa sastojaka', hasList: '{{count}} sastojaka',
    to: 'Dodaj u', shelf: 'Moja polica', buy: 'Popis za kupnju', note: 'Bilješka (neobavezno)', link: 'Poveznica (neobavezno)',
    onShelf: '{{name}} dodano na policu', onList: '{{name}} dodano na popis za kupnju', moved: '{{name}} premješteno na policu', gotIt: 'Kupljeno: {{name}}',
    ingredients: 'Sastojci', ingFrom: 'Sastojci: {{source}}', ingPhoto: 'Sastojci pročitani s fotografije', ingObf: 'Open Beauty Facts', ingBrand: 'stranica marke', ingMore: 'Najnoviji popis provjeri na pakiranju.',
    addIng: 'Dodaj sastojke s fotografije', reading: 'Čitam fotografiju…', readFail: 'Nisam uspjela pročitati fotografiju. Pokušaj opet uz više svjetla.', loadFail: 'Čitač se nije učitao. Pokušaj opet.', empty: 'Na fotografiji nema sastojaka.',
    scanTitle: 'Skeniraj barkod', found: 'Pronađeno: {{name}}', notFound: 'Nije pronađeno. Odaberi marku ili slikaj sastojke.', offline: 'Baza proizvoda nije dostupna.', allow: 'Potraži na internetu', unknown: 'Još nema sastojaka',
    nameIt: 'Kako se zove?', namePh: 'Naziv proizvoda', save: 'Dodaj', ingredientsN: 'Sastojci ({{count}})',
    good: 'Dobro za', caution: 'Oprez', source: 'Izvor', closePop: 'Zatvori', known: '{{name}}: dodirni za objašnjenje',
    open: 'Otvori {{name}}', shoppingN: 'Popis za kupnju ({{count}})', empty2: 'Ništa za kupiti.', bought: 'Kupljeno: {{name}}', removeFromList: 'Ukloni {{name}} s popisa',
    ownRow: 'Dodaj svoj proizvod', ownFor: 'Dodaj “{{name}}” kao svoj proizvod', ownTitle: 'Tvoj proizvod', brandOpt: 'Marka (neobavezno)', typeOpt: 'Vrsta (neobavezno)', ingSearch: 'Dodaj sastojak', ingAddOwn: 'Dodaj “{{name}}”', removeIng: 'Ukloni {{name}}', addIngredients: 'Dodaj sastojke',
    function: 'Uloga:',
    box: { shelf: 'Polica', fridge: 'Hladnjak', where: 'Čuvaj u', fridgeLine: 'Nakon otvaranja čuvaj u hladnjaku.', source: 'Izvor: {{source}}' },
    from: 'Iz', type: 'Vrsta', edit: 'Uredi', remove: 'Ukloni', boughtBtn: 'Kupljeno', notFor: 'Ne dok pokušavaš zatrudnjeti ili si trudna', clashWith: 'Ne slaže se s tvojim proizvodom: {{with}}', howToUse: 'Kako koristiti', directionsPh: 'npr. Nanesi 2–3 kapi navečer prije kreme',
  },
};
i18n.addResourceBundle('en', 'translation', en, true, true);
i18n.addResourceBundle('hr', 'translation', hr, true, true);
