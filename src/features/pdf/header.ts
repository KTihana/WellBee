import type { TFunction } from 'i18next';
import type { Profile } from '../../lib/db/entities.ts';

/** Header facts that are known and shared: "Ivana, age 31, 168 cm, 61 kg". Every part is optional; a missing one is left out. */
export function whoLine(profile: (Partial<Profile> & { name?: string }) | null | undefined, today: string, t: TFunction): string {
  if (!profile) return '';
  const age = profile.birthDate ? (() => { const [by, bm, bd] = profile.birthDate!.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number); return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0); })() : profile.ageYears;
  return [profile.name, age ? t('pdf.age', { n: age }) : '', profile.heightCm ? t('pdf.height', { n: profile.heightCm }) : '', profile.weightKg ? t('pdf.weight', { n: profile.weightKg }) : ''].filter(Boolean).join(', ');
}

/** "13 Nov 2026" / "13. 11. 2026." */
export function dayText(d: string, lang: string): string {
  const x = new Date(`${d}T12:00:00`);
  return lang === 'hr' ? `${x.getDate()}. ${x.getMonth() + 1}. ${x.getFullYear()}.` : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
