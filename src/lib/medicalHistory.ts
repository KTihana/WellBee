import { formatStartWhen, validStartWhen, type StartWhen } from './approxDate.ts';
import type { HistoryKind, HistoryRecord } from './db/health-entities.ts';
import { repos } from './db/repos.ts';
import type { Block } from './pdf/model.ts';

/** My history (pure): diagnoses, surgeries, allergies with reaction, vaccinations, family history. */
export const HISTORY_KINDS: readonly HistoryKind[] = ['diagnosis', 'surgery', 'allergy', 'vaccine', 'family'];
export const RELATIVES = ['mother', 'father', 'sibling', 'grandparent', 'other'] as const;
export const SEVERITIES = ['mild', 'moderate', 'severe'] as const;
/** Common reactions as chips (free text stays possible). */
export const REACTIONS = ['rash', 'hives', 'swelling', 'breathing', 'stomach', 'anaphylaxis'] as const;
/** Common vaccines in Croatia's schedule and for adults, offered as one-tap names. */
export const VACCINES = ['tetanus', 'hepatitisB', 'mmr', 'hpv', 'flu', 'covid', 'tickBorne'] as const;
/** Common allergies offered as one-tap bilingual keys (rendered in EN or HR automatically). */
export const ALLERGIES = ['animalFur', 'pollen', 'dustMites', 'peanuts', 'treeNuts', 'dairy', 'gluten', 'eggs', 'shellfish', 'penicillin', 'latex', 'nickel', 'fragrance'] as const;
/** Common family history conditions offered as one-tap bilingual keys (rendered in EN or HR automatically). */
export const FAMILY_CONDITIONS = ['diabetes', 'highBloodSugar', 'highBloodPressure', 'heartDisease', 'thyroid', 'asthma', 'cancer', 'osteoporosis', 'migraine', 'autoimmune'] as const;

const alive = (l: readonly HistoryRecord[]) => l.filter((r) => !r.deletedAt);
const norm = (s: string) => s.trim().toLowerCase();
/** Newest first by `when` (records without a date last), then by creation. */
export const ofHistoryKind = (l: readonly HistoryRecord[], kind: HistoryKind): HistoryRecord[] =>
  alive(l).filter((r) => r.kind === kind).sort((a, b) => (b.when ?? '').localeCompare(a.when ?? '') || b.createdAt.localeCompare(a.createdAt));

/** Allergy names in the profile that have no record yet: the one-time move of the old profile list into My history. */
export const allergiesToMigrate = (profileAllergies: readonly string[], records: readonly HistoryRecord[]): string[] => {
  const have = new Set(alive(records).filter((r) => r.kind === 'allergy').map((r) => norm(r.name)));
  const seen = new Set<string>();
  return profileAllergies.map((a) => a.trim()).filter((a) => { const k = norm(a); if (!a || have.has(k) || seen.has(k)) return false; seen.add(k); return true; });
};
/** The profile list the food filters read: the names of the active allergy records. */
export const allergyNames = (records: readonly HistoryRecord[]): string[] => ofHistoryKind(records, 'allergy').map((r) => r.name.trim()).filter(Boolean).reverse();

type T = (key: string, opts?: Record<string, unknown>) => string;
const label = (r: HistoryRecord, t: T) => {
  if (r.kind === 'vaccine' && (VACCINES as readonly string[]).includes(r.name)) return t(`tracker.vaccine.${r.name}`);
  if (r.kind === 'allergy' && (ALLERGIES as readonly string[]).includes(r.name)) return t(`tracker.allergy.${r.name}`);
  if (r.kind === 'family' && (FAMILY_CONDITIONS as readonly string[]).includes(r.name)) return t(`tracker.familyCond.${r.name}`);
  return r.name;
};

/** Doctor report: each kind as a small table. Empty when there is nothing. */
/** A full date (YYYY-MM-DD) or month (YYYY-MM) is shown the way the app writes dates (12 Apr 2024 / 12. 4. 2024.); a year or other text stays as she typed it. */
export const whenText = (w: string | undefined, lang: string): string => { const s = w ? historyStart({ when: w }) : undefined; return s && s.kind !== 'year' ? formatStartWhen(s, lang) : w ?? ''; };
/** A record's "since" as the app understands it: the rough start she gave, else the year / month / day she typed. */
export function historyStart(r: Pick<HistoryRecord, 'when' | 'startWhen'>): StartWhen | undefined {
  if (r.startWhen && validStartWhen(r.startWhen)) return r.startWhen;
  const w = (r.when ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) return { kind: 'date', date: w };
  const m = /^(\d{4})-(\d{2})$/.exec(w);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { kind: 'month', y: Number(m[1]), m: Number(m[2]) };
  return /^\d{4}$/.test(w) ? { kind: 'year', y: Number(w) } : undefined;
}
/** What to store from a chosen start: the text field (compatible with older versions) and the rough start when it is not a day, month or year. */
export function historyStartFields(s: StartWhen | undefined): { when: string | undefined; startWhen: StartWhen | undefined } {
  const p2 = (n: number) => String(n).padStart(2, '0');
  if (!s) return { when: undefined, startWhen: undefined };
  if (s.kind === 'date') return { when: s.date, startWhen: undefined };
  if (s.kind === 'month') return { when: `${s.y}-${p2(s.m)}`, startWhen: undefined };
  if (s.kind === 'year') return { when: String(s.y), startWhen: undefined };
  return { when: undefined, startWhen: s };
}
/** The shown text of a record's date or start (the report's language). */
export const historyWhenText = (r: Pick<HistoryRecord, 'when' | 'startWhen'>, lang: string): string => (r.startWhen && validStartWhen(r.startWhen) ? formatStartWhen(r.startWhen, lang) : whenText(r.when, lang));

export function historyForReport(records: readonly HistoryRecord[], t: T, lang = 'en'): Block[] {
  const out: Block[] = [];
  const table = (kind: HistoryKind, cols: { label: string; w: number }[], row: (r: HistoryRecord) => string[]) => {
    const l = ofHistoryKind(records, kind);
    if (l.length) out.push({ t: 'h3', text: t(`tracker.h.${kind}`) }, { t: 'table', cols, rows: l.map(row) });
  };
  table('diagnosis', [{ label: t('tracker.r.name'), w: 3 }, { label: t('tracker.h.since'), w: 1.4 }], (r) => [r.name, historyWhenText(r, lang)]);
  table('surgery', [{ label: t('tracker.r.name'), w: 3 }, { label: t('tracker.h.when'), w: 1.4 }], (r) => [r.name, whenText(r.when, lang)]);
  table('allergy', [{ label: t('tracker.h.allergen'), w: 2 }, { label: t('tracker.h.reaction'), w: 2.4 }, { label: t('tracker.h.severity'), w: 1.2 }], (r) => [label(r, t), r.reaction ? ((REACTIONS as readonly string[]).includes(r.reaction) ? t(`tracker.react.${r.reaction}`) : r.reaction) : '', r.severity ? t(`tracker.sev.${r.severity}`) : '']);
  table('vaccine', [{ label: t('tracker.h.vaccineName'), w: 3 }, { label: t('tracker.r.date'), w: 1.4 }], (r) => [label(r, t), whenText(r.when, lang)]);
  table('family', [{ label: t('tracker.h.relative'), w: 1.6 }, { label: t('tracker.h.condition'), w: 3 }], (r) => [r.relative ? t(`tracker.rel.${r.relative}`) : '', label(r, t)]);
  return out;
}
export const historyLabel = label;

/** Writes the missing allergy records (reads the stored ones fresh). Returns how many were added. */
export async function moveProfileAllergies(profileAllergies: readonly string[]): Promise<number> {
  if (!profileAllergies.length) return 0;
  const missing = allergiesToMigrate(profileAllergies, (await repos.medicalHistory.all()) as HistoryRecord[]);
  for (const name of missing) await repos.medicalHistory.put({ kind: 'allergy', name } as never);
  return missing.length;
}
