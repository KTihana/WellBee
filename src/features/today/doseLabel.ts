import type { SupplementStackItem } from '../../lib/db/entities.ts';
import { scoopLabel } from '../../lib/supplements/dose.ts';

/** "1 capsule" / HR "1 kapsula" (with Croatian plurals); other units stay as stored ("2000 IU", "300 mg"). Empty when no dose is set. */
const FORMS: { re: RegExp; en: [string, string]; hr: [string, string, string] }[] = [
  { re: /^(capsules?|caps?|kapsul\w*)$/i, en: ['capsule', 'capsules'], hr: ['kapsula', 'kapsule', 'kapsula'] },
  { re: /^(tablets?|tabs?|tablet\w*)$/i, en: ['tablet', 'tablets'], hr: ['tableta', 'tablete', 'tableta'] },
  { re: /^(pills?|pilul\w*)$/i, en: ['pill', 'pills'], hr: ['pilula', 'pilule', 'pilula'] },
  { re: /^(softgels?|gel\s*caps?)$/i, en: ['softgel', 'softgels'], hr: ['meka kapsula', 'meke kapsule', 'mekih kapsula'] },
  { re: /^(gumm(y|ies)|gumen\w*)$/i, en: ['gummy', 'gummies'], hr: ['gumeni bombon', 'gumena bombona', 'gumenih bombona'] },
  { re: /^(drops?|kap\w*)$/i, en: ['drop', 'drops'], hr: ['kap', 'kapi', 'kapi'] },
];
export function hrForm(n: number): 0 | 1 | 2 { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 0 : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 1 : 2; }
export function doseLabel(s: Pick<SupplementStackItem, 'dose' | 'doseUnit'> & { scoopG?: number }, lang: string): string {
  if (!(s.dose > 0)) return '';
  const scoop = scoopLabel(s, lang); // a powder with a scoop: "1 scoop (5 g)"
  if (scoop) return scoop;
  const f = FORMS.find((x) => x.re.test(s.doseUnit.trim()));
  if (!f) return `${s.dose} ${s.doseUnit}`.trim();
  return lang.startsWith('hr') ? `${s.dose} ${f.hr[hrForm(s.dose)]}` : `${s.dose} ${f.en[s.dose === 1 ? 0 : 1]}`;
}
