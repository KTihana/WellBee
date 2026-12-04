import i18n from '../../i18n';

/** `dna.import` strings (EN/HR): the in-app DNA import, its summary, and Settings > DNA. */
const en = {
  button: 'Add my DNA file', replace: 'Replace DNA file', remove: 'Remove my DNA', removeShort: 'Remove', keep: 'Keep it', confirmRemove: 'Remove',
  privacy: 'Your file never leaves this device. It is stored encrypted with your app PIN.',
  formats: 'MyHeritage, 23andMe, Ancestry, FamilyTreeDNA, Living DNA or VCF (.csv, .txt, .zip, .gz)',
  reading: 'Reading your file...', parsing: 'Finding your markers...', saving: 'Saving it securely...',
  openSecure: 'Open secure version', certNote: 'Safari will warn once: choose Show Details, then visit this website.',
  insecure: 'Open the secure address (https) to add your DNA.',
  unreadable: 'This file could not be read. Try the raw data file from your DNA test (.csv, .txt, .zip or .gz).',
  tooLarge: 'This file is too large to be a DNA data file.',
  failed: 'Something went wrong, and nothing was saved. Please try again.',
  doneTitle: 'Your DNA is added', done: 'Done',
  chip: 'chip {{chip}}', read: '{{n}} markers read', found: '{{n}} used by WellBee today', encrypted: 'Stored encrypted on this device.',
  fmt: { myheritage: 'MyHeritage', '23andme': '23andMe', ancestry: 'AncestryDNA', ftdna: 'FamilyTreeDNA', livingdna: 'Living DNA', vcf: 'VCF', unknown: 'DNA file' },
  title: 'DNA', none: 'No DNA file added yet.', added: 'DNA added', addedMeta: '{{format}} · {{n}} markers',
  removeTitle: 'Remove your DNA?',
  removeText: 'This deletes your DNA results from this device for good and cannot be undone. You can add your file again any time.',
  removed: 'DNA removed',
};
const hr = {
  button: 'Dodaj moju DNK datoteku', replace: 'Zamijeni DNK datoteku', remove: 'Ukloni moju DNK', removeShort: 'Ukloni', keep: 'Zadrži', confirmRemove: 'Ukloni',
  privacy: 'Datoteka nikad ne napušta ovaj uređaj. Sprema se šifrirana tvojim PIN-om.',
  formats: 'MyHeritage, 23andMe, Ancestry, FamilyTreeDNA, Living DNA ili VCF (.csv, .txt, .zip, .gz)',
  reading: 'Čitam datoteku...', parsing: 'Tražim tvoje markere...', saving: 'Sigurno spremam...',
  openSecure: 'Otvori sigurnu verziju', certNote: 'Safari će jednom upozoriti: odaberi Prikaži detalje, pa posjeti ovu web-stranicu.',
  insecure: 'Otvori sigurnu adresu (https) za dodavanje DNK.',
  unreadable: 'Datoteka se ne može pročitati. Probaj sirovu datoteku podataka iz DNK testa (.csv, .txt, .zip ili .gz).',
  tooLarge: 'Datoteka je prevelika za DNK datoteku.',
  failed: 'Nešto je pošlo po zlu i ništa nije spremljeno. Pokušaj ponovno.',
  doneTitle: 'DNK je dodana', done: 'Gotovo',
  chip: 'čip {{chip}}', read: '{{n}} markera pročitano', found: '{{n}} koristi WellBee danas', encrypted: 'Spremljeno šifrirano na ovom uređaju.',
  fmt: { myheritage: 'MyHeritage', '23andme': '23andMe', ancestry: 'AncestryDNA', ftdna: 'FamilyTreeDNA', livingdna: 'Living DNA', vcf: 'VCF', unknown: 'DNK datoteka' },
  title: 'DNK', none: 'Još nema DNK datoteke.', added: 'DNK je dodana', addedMeta: '{{format}} · {{n}} markera',
  removeTitle: 'Ukloniti tvoju DNK?',
  removeText: 'Ovo trajno briše tvoje DNK rezultate s ovog uređaja i ne može se poništiti. Datoteku možeš dodati ponovno bilo kada.',
  removed: 'DNK uklonjena',
};
i18n.addResourceBundle('en', 'translation', { dna: { import: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { dna: { import: hr } }, true, true);
