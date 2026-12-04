import i18n from '../../i18n';

/** `teeth.rec` strings (EN/HR): the Suggestions card on Teeth > Products. Every claim is on the Guide's sources (docs/teeth-sources.md). */
const en = {
  line: { noPaste: 'Add a fluoride toothpaste: you have none yet.', noBrush: 'Add a toothbrush: you have none yet.', noBetween: 'Add interdental brushes or floss: nothing for between the teeth yet.', noScraper: 'Add a tongue scraper: you have none yet.' },
  because: {
    noPaste: 'Adults should use a toothpaste with at least 1,350 ppm fluoride, and spit rather than rinse.',
    noBrush: 'Brush twice a day for about 2 minutes, with a medium or soft brush.',
    noBetween: 'Clean between the teeth every day; interdental brushes can replace floss.',
    noScraper: 'Gently cleaning the tongue once a day can help bad breath; the effect is small and the evidence very low certainty.',
  },
};
const hr: typeof en = {
  line: { noPaste: 'Dodaj pastu s fluorom: još je nemaš.', noBrush: 'Dodaj četkicu za zube: još je nemaš.', noBetween: 'Dodaj interdentalne četkice ili konac: još nemaš ništa za prostore među zubima.', noScraper: 'Dodaj čistač za jezik: još ga nemaš.' },
  because: {
    noBrush: 'Zube četkaj dvaput dnevno oko 2 minute, četkicom srednje tvrdoće ili meke.',
    noPaste: 'Odrasli trebaju pastu s najmanje 1.350 ppm fluora, i ispljunuti je umjesto ispiranja.',
    noBetween: 'Prostore među zubima čisti svaki dan; interdentalne četkice mogu zamijeniti konac.',
    noScraper: 'Nježno čišćenje jezika jednom dnevno može pomoći kod lošeg zadaha; učinak je mali, a dokazi vrlo niske pouzdanosti.',
  },
};
i18n.addResourceBundle('en', 'translation', { teeth: { rec: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { teeth: { rec: hr } }, true, true);
