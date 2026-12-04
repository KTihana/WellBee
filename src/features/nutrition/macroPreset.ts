/**
 * Macro presets: how the daily protein / carbohydrate / fat targets are chosen. Stored as the synced pref `pref:macroPref`
 * (null = Balanced, so an install without the record keeps today's EFSA ranges).
 *
 * Balanced: EFSA reference intakes (carbohydrate 45-60 %, fat 20-35 % of energy, protein 0.83-1.6 g/kg).
 * Higher protein: protein 25-35 % of energy and at least 1.2 g/kg when weight is known (ISSN position stand on protein and exercise, Jager 2017: 1.4-2.0 g/kg
 * for active people; 1.2 g/kg is the gentle floor here). Carbohydrate 30-50 % and fat 20-35 % share the rest (WellBee rule of thumb).
 * Lower carb: carbohydrate 25-40 % of energy; fat 35-50 % (WellBee rule of thumb); protein as Balanced.
 * Custom: her own P/C/F in % of energy (must add up to 100) or in grams.
 * Protein is never below the EFSA PRI of 0.83 g/kg when weight is known, in any preset.
 */
export type MacroPreset = 'balanced' | 'higherProtein' | 'lowerCarb' | 'custom';
export type MacroMode = 'pct' | 'g';
export interface MacroPref { preset: MacroPreset; /** custom only */ mode?: MacroMode; p?: number; c?: number; f?: number }

export const PRESETS: readonly MacroPreset[] = ['balanced', 'higherProtein', 'lowerCarb', 'custom'];
export const HIGH_PROTEIN_PCT = { min: 25, max: 35 } as const;
export const HIGH_PROTEIN_G_PER_KG = 1.2;
export const LOW_CARB_PCT = { min: 25, max: 40 } as const;
/** Fat share used with Lower carb and carbohydrate share used with Higher protein (they take the rest). */
export const LOW_CARB_FAT_PCT = { min: 35, max: 50 } as const;
export const HIGH_PROTEIN_CARB_PCT = { min: 30, max: 50 } as const;
/** Custom targets are a band of +-10 % around her numbers (a bar fills to the low end). */
export const CUSTOM_BAND = 0.1;
export const FAT_PCT_LOW = 20; // EFSA lower bound of the fat Reference Intake

/** The preset in force: anything missing or unreadable is Balanced. */
export function readMacroPref(v: unknown): MacroPref {
  if (!v || typeof v !== 'object') return { preset: 'balanced' };
  const o = v as Partial<MacroPref>;
  if (o.preset === 'higherProtein' || o.preset === 'lowerCarb') return { preset: o.preset };
  if (o.preset === 'custom' && (o.mode === 'pct' || o.mode === 'g') && [o.p, o.c, o.f].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) {
    const pref: MacroPref = { preset: 'custom', mode: o.mode, p: o.p, c: o.c, f: o.f };
    return customOk(pref) ? pref : { preset: 'balanced' };
  }
  return { preset: 'balanced' };
}

/** Custom percents must add up to 100 (within half a point of rounding); grams need at least some energy. */
export function customOk(p: Pick<MacroPref, 'mode' | 'p' | 'c' | 'f'>): boolean {
  const { p: a = 0, c = 0, f = 0 } = p;
  if (!(a >= 0 && c >= 0 && f >= 0)) return false;
  if (p.mode === 'pct') return Math.abs(a + c + f - 100) < 0.5;
  return a + c + f > 0 && a <= 1000 && c <= 1000 && f <= 500;
}

/** kcal of P/C/F grams (Atwater 4/4/9). */
export const macroKcal = (p: number, c: number, f: number): number => Math.round(4 * p + 4 * c + 9 * f);
/** Share of energy that is fat in a custom pref, for the gentle "under 20 %" line. */
export function fatPct(p: Pick<MacroPref, 'mode' | 'p' | 'c' | 'f'>): number {
  const { p: a = 0, c = 0, f = 0 } = p;
  if (p.mode === 'pct') return f;
  const k = macroKcal(a, c, f);
  return k > 0 ? (9 * f * 100) / k : 0;
}
