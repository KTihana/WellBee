/** Symptom keys of the daily log, in display order (EN/HR labels: cycle.symptom.<key>). Stored in CycleDay.symptoms. */
export const SYMPTOMS = ['cramps', 'bloating', 'headache', 'tender-breasts', 'cravings', 'low-energy', 'mood-swings', 'breakouts', 'poor-sleep'] as const;
export type Symptom = (typeof SYMPTOMS)[number];
/** Flow levels, light to very heavy (CycleDay.flow). */
export const FLOWS = [1, 2, 3, 4] as const;
export type Flow = (typeof FLOWS)[number];
