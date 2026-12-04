import i18n from '../../i18n';

/** `dna.reason` strings (EN/HR): the shared "why does my DNA say this" block (DnaReason.tsx). */
const en = { changes: 'Changes here', more: 'Show {{count}} more', less: 'Show less', early: 'Early evidence (not used to change anything)', source: 'Source' };
const hr = { changes: 'Što mijenja ovdje', more: 'Prikaži još {{count}}', less: 'Prikaži manje', early: 'Rani dokazi (ne mijenjaju ništa)', source: 'Izvor' };
i18n.addResourceBundle('en', 'translation', { dna: { reason: en } }, true, true);
i18n.addResourceBundle('hr', 'translation', { dna: { reason: hr } }, true, true);
