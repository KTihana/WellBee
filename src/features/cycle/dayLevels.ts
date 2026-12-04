import type { CycleDay } from '../../lib/db/entities.ts';

/** The five flow answers of the daily question, in display order. 'none' = flowNone, 'spot' = flow 0, then flow 1..3 (older 4 = very heavy reads as heavy). */
export const FLOW_ANSWERS = ['none', 'spot', 'light', 'medium', 'heavy'] as const;
export type FlowAnswer = (typeof FLOW_ANSWERS)[number];
/** Flow colours of the optional colour question, in display order. Swatches are DATA colours: they stay coloured in every theme (docs/ui-consistency.md). */
export const FLOW_COLOURS = ['pink', 'bright', 'dark', 'brown', 'grey'] as const;
export type FlowColour = (typeof FLOW_COLOURS)[number];
export const FLOW_COLOUR_HEX: Record<FlowColour, string> = { pink: '#f4a6b8', bright: '#e0262f', dark: '#8a1020', brown: '#7a4a2a', grey: '#9a9aa0' };
/** The colour question is open once there is flow (spotting up to heavy); with "none" or no answer it waits. */
export const hasFlow = (d: Pick<CycleDay, 'flow'> | undefined): boolean => d?.flow !== undefined;

/** Cramp severity 0 none .. 4 severe, on the five mood faces (none = the happiest). */
export const CRAMP_LEVELS = [0, 1, 2, 3, 4] as const;
export type CrampLevel = (typeof CRAMP_LEVELS)[number];
export const CRAMP_KEYS = ['none', 'mild', 'moderate', 'strong', 'severe'] as const;

type Day = Pick<CycleDay, 'flow' | 'flowNone' | 'flowColour' | 'cramps' | 'symptoms'> | undefined;

/** The flow answer of a stored day, if she gave one. */
export function flowAnswerOf(d: Day): FlowAnswer | undefined {
  if (!d) return undefined;
  if (d.flow === undefined) return d.flowNone ? 'none' : undefined;
  return d.flow === 0 ? 'spot' : d.flow === 1 ? 'light' : d.flow === 2 ? 'medium' : 'heavy';
}
/** The flow fields a flow answer is stored as (the other one is cleared). */
export const flowPatch = (a: FlowAnswer | undefined): Pick<CycleDay, 'flow' | 'flowNone' | 'flowColour'> =>
  a === undefined ? { flow: undefined, flowNone: undefined, flowColour: undefined }
    : a === 'none' ? { flow: undefined, flowNone: true, flowColour: undefined }
      : { flow: ({ spot: 0, light: 1, medium: 2, heavy: 3 } as const)[a], flowNone: undefined };

/** Cramp severity of a stored day; the old "cramps" symptom tick reads as moderate. */
export function crampsOf(d: Day): CrampLevel | undefined {
  if (!d) return undefined;
  if (d.cramps !== undefined) return d.cramps;
  return d.symptoms?.includes('cramps') ? 2 : undefined;
}

/** Any daily answer for the day (flow, cramps or a symptom): the day counts as logged. */
export const dayLogged = (d: Day): boolean => !!d && (flowAnswerOf(d) !== undefined || d.flowColour !== undefined || crampsOf(d) !== undefined || (d.symptoms?.length ?? 0) > 0);
