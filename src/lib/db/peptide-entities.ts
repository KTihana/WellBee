import type { StartWhen } from '../approxDate.ts';
import type { DateKey, Entity } from './entities.ts';

/* ---------- peptides (store `peptideSetup` = what she uses; store `peptideLog` = what she did, one row per event) ---------- */
export type InjectionSite = 'abdomenL' | 'abdomenR' | 'thighL' | 'thighR' | 'armL' | 'armR';
export type EffectKey = 'nausea' | 'appetite' | 'reflux' | 'constipation' | 'diarrhoea' | 'fatigue' | 'siteReaction' | 'heartRacing';
export type EffectLevel = 'mild' | 'strong';

/** A peptide she uses (`peptideSetup`). `preset` is a built-in with a Guide; `custom` has only the name she typed. */
export interface PeptideRec extends Entity {
  kind: 'peptide';
  preset: 'retatrutide' | 'custom';
  name: string;
  /** when she started it, as she remembers it (before the app, or an approximate day) */
  startWhen?: StartWhen;
  /** "Follow trial step-up": the planned weekly mg by step, editable; the next dose is pre-filled from it */
  plan?: { target: number; steps: number[]; startedOn: DateKey };
  /** she stopped it (kept for the history) */
  stoppedOn?: DateKey;
}
/** A vial (`peptideSetup`). Strength in mg is the total in the vial; water is the volume used to reconstitute (optional, gives the concentration). */
export interface VialRec extends Entity {
  kind: 'vial';
  peptideId: string;
  strengthMg: number;
  waterMl?: number;
  /** her own reconstitution notes (free text) */
  notes?: string;
  openedOn?: DateKey;
  expiresOn?: DateKey;
  /** remind her to keep it in the fridge (shows on Today while the vial is open) */
  fridge?: boolean;
  /** used up or thrown away: no longer counted */
  finishedOn?: DateKey;
}
export type SetupRec = PeptideRec | VialRec;

/** One dose (`peptideLog`). Never overwritten: a mistake is removed with Undo and logged again. */
export interface DoseRec extends Entity {
  kind: 'dose';
  peptideId: string;
  date: DateKey; time: string;
  mg: number;
  site?: InjectionSite;
  vialId?: string;
}
/** The one-tap check after a dose (`peptideLog`): only the effects she felt are listed; absent = none. */
export interface CheckRec extends Entity {
  kind: 'check';
  doseId: string;
  date: DateKey;
  effects: Partial<Record<EffectKey, EffectLevel>>;
}
export type LogRec = DoseRec | CheckRec;
