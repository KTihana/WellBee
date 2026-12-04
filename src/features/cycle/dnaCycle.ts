import type { DnaRec, SectionRecs } from '../../lib/dna/recommend.ts';
import type { Phase } from '../../lib/cycle.ts';
import type { CycleFlagKind } from '../../lib/cycleFlags.ts';

/**
 * Which DNA recommendations (src/lib/dna/recommend.ts, section "cycle") belong to which part of the Cycle screen.
 * Only rules the marker DB itself ties to a phase or a flag are used; nothing is invented. Values are slugs with a full sentence under
 * `dna.val.<slug>` (EN + HR). Strong/moderate lines come from `defaults`; preliminary ones come from `early` and are labelled "Early evidence".
 */
const PHASE_SLUGS: Record<Phase, string[]> = {
  menstrual: ['skin_dryness_flares_menstrual_phase'],
  follicular: ['longer_follicular_phase_possible'],
  ovulatory: [],
  luteal: ['luteal_fibre_and_cruciferous_for_estrogen_clearance', 'acne_flares_late_luteal_phase', 'luteal_phase_spotting_and_short_luteal_notes'],
};
/** the existing flag cards (irregular, missed, heavy, pain) and the DNA findings that explain more about each */
const FLAG_SLUGS: Record<CycleFlagKind, string[]> = {
  irregular: ['pcos_signs_irregular_cycles_acne_hirsutism', 'cycle_changes_before_45'],
  missed: ['pcos_signs_irregular_cycles_acne_hirsutism', 'cycle_changes_before_45'],
  heavy: ['severe_pelvic_pain_or_heavy_bleeding'],
  pain: ['severe_pelvic_pain_or_heavy_bleeding', 'track_pain_flow_for_doctor_visit'],
};

export interface CycleDnaLine { rec: DnaRec; early: boolean }

const pick = (recs: SectionRecs, slugs: string[]): CycleDnaLine[] => [
  ...recs.defaults.filter((r) => slugs.includes(String(r.value))).map((rec) => ({ rec, early: false })),
  ...recs.early.filter((r) => slugs.includes(String(r.value))).map((rec) => ({ rec, early: true })),
];
export const dnaForPhase = (recs: SectionRecs, phase: Phase): CycleDnaLine[] => pick(recs, PHASE_SLUGS[phase]);
export const dnaForFlag = (recs: SectionRecs, kind: CycleFlagKind): CycleDnaLine[] => pick(recs, FLAG_SLUGS[kind]);
