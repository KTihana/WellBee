import { repos } from '../db/repos.ts';
import { dayKey } from '../../features/water/water.ts';
import { dayTotals } from '../../features/nutrition/diary.ts';
import { averageTotals } from '../../features/nutrition/macroSplit.ts';
import { mergeSupplementAverages, mergeSupplementNutrients } from '../../features/nutrition/supplementNutrients.ts';
import { treatmentsOf } from '../skin/treatments.ts';

export type AiDomain =
  | 'nutrition'
  | 'supplements'
  | 'sleep'
  | 'cycle'
  | 'fitness'
  | 'care'
  | 'health'
  | 'mind'
  | 'journal'
  | 'dna';

export const AI_DOMAINS: readonly AiDomain[] = [
  'nutrition',
  'supplements',
  'sleep',
  'cycle',
  'fitness',
  'care',
  'health',
  'mind',
  'journal',
  'dna',
];

export type AiScope = Record<AiDomain, boolean>;

export const DEFAULT_AI_SCOPE: AiScope = {
  nutrition: true,
  supplements: true,
  sleep: true,
  cycle: true,
  fitness: true,
  care: true,
  health: true,
  mind: true,
  journal: false,
  dna: false,
};

const SCOPE_KEY = 'wellbee:ai-scope';

export function loadAiScope(): AiScope {
  try {
    const raw = localStorage.getItem(SCOPE_KEY);
    if (raw) return { ...DEFAULT_AI_SCOPE, ...(JSON.parse(raw) as Partial<AiScope>) };
  } catch { /* ignore */ }
  return { ...DEFAULT_AI_SCOPE };
}

export function saveAiScope(scope: AiScope) {
  try { localStorage.setItem(SCOPE_KEY, JSON.stringify(scope)); } catch { /* ignore */ }
}

const safeList = async <T,>(fn: () => Promise<T[]>): Promise<T[]> => {
  try { return await fn(); } catch { return []; }
};

const byDateDesc = <T extends { date?: string; createdAt?: string }>(xs: readonly T[]) =>
  [...xs].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

export interface WellBeeSnapshot {
  systemPrompt: string;
  counts: Record<AiDomain, number>;
  totalRecords: number;
}

/** Build a live, structured snapshot of all enabled WellBee domains for the AI Coach. */
export async function buildWellBeeContext(scope: AiScope, lang: 'en' | 'hr' = 'en'): Promise<WellBeeSnapshot> {
  const today = dayKey();
  const counts: Record<AiDomain, number> = {
    nutrition: 0, supplements: 0, sleep: 0, cycle: 0, fitness: 0,
    care: 0, health: 0, mind: 0, journal: 0, dna: 0,
  };
  const sections: string[] = [];

  const profiles = await safeList(() => repos.profile.all());
  const profile = profiles[0];
  if (profile) {
    const bits = [
      profile.ageYears ? `age ${profile.ageYears}` : '',
      profile.heightCm ? `${profile.heightCm} cm` : '',
      profile.weightKg ? `${profile.weightKg} kg` : '',
      profile.diet ? `diet: ${profile.diet}` : '',
      profile.goals?.length ? `goals: ${profile.goals.join(', ')}` : '',
    ].filter(Boolean);
    if (bits.length) sections.push(`## Profile\n- ${bits.join(', ')} (today is ${today})`);
  }

  // Shared supplement stack + completion ticks so both Nutrition (combined micronutrients) and Supplements (taken today / 7-day log) stay 100% live and in sync.
  const [allSupps, allCompletions] = (scope.nutrition || scope.supplements)
    ? await Promise.all([
      safeList(() => repos.supplements.all()),
      safeList(() => repos.calendarCompletions.all()),
    ])
    : [[], []];
  const liveSupps = allSupps.filter((s) => !s.deletedAt && !s.stoppedOn);
  const suppById = new Map(liveSupps.map((s) => [s.id, s]));
  const suppCompletions = allCompletions.filter((c) => !c.deletedAt && c.status === 'done' && suppById.has(c.itemId));
  const takenTodayIds = new Set(suppCompletions.filter((c) => c.date === today).map((c) => c.itemId));
  const takenTodaySupps = liveSupps.filter((s) => takenTodayIds.has(s.id));

  if (scope.nutrition) {
    const [foods, water, inv, shop] = await Promise.all([
      safeList(() => repos.foodLog.all()),
      safeList(() => repos.waterLog.all()),
      safeList(() => repos.inventory.all()),
      safeList(() => repos.shoppingList.all()),
    ]);
    const liveFoods = foods.filter((f) => !f.deletedAt);
    counts.nutrition = liveFoods.length + inv.length;
    const foodDates = [...new Set(liveFoods.map((f) => f.date))].sort();
    const last7Dates = foodDates.slice(-7);
    const todayFoods = liveFoods.filter((f) => f.date === today);
    const recentFoods = byDateDesc(liveFoods).slice(0, 25);
    const waterToday = water.filter((w) => !w.deletedAt && w.date === today).reduce((s, w) => s + (w.ml ?? 0), 0);
    const lines: string[] = [];
    lines.push(`- Water today: ${waterToday} ml`);
    if (todayFoods.length) {
      lines.push(`- Eaten today (${today}): ${todayFoods.map((f) => `${f.name} (${f.meal}, ${Math.round(f.kcal ?? 0)} kcal)`).join('; ')}`);
    } else if (last7Dates.length) {
      const latestDay = last7Dates[last7Dates.length - 1];
      const latestMeals = liveFoods.filter((f) => f.date === latestDay);
      lines.push(`- Nothing eaten yet today; last food day (${latestDay}): ${latestMeals.map((f) => `${f.name} (${f.meal}, ${Math.round(f.kcal ?? 0)} kcal)`).join('; ')}`);
    }
    const fmtTotals = (t: ReturnType<typeof dayTotals>['totals']) => {
      const fmt = (k: keyof typeof t, unit: string) => (t[k] != null ? `${Math.round((t[k] as number) * 10) / 10} ${unit}` : '0 ' + unit);
      return `kcal=${fmt('kcal', 'kcal')}, protein=${fmt('protein', 'g')}, carbs=${fmt('carbs', 'g')}, fat=${fmt('fat', 'g')}, fibre=${fmt('fibre', 'g')}, iron=${fmt('fe', 'mg')}, B12=${fmt('b12', 'µg')}, zinc=${fmt('zn', 'mg')}, omega3(ALA/EPA/DHA)=${fmt('ala', 'g')}, calcium=${fmt('ca', 'mg')}, vitD=${fmt('vitD', 'µg')}, vitC=${fmt('vitC', 'mg')}, magnesium=${fmt('mg', 'mg')}, folate=${fmt('folate', 'µg')}`;
    };
    if (todayFoods.length || (scope.supplements && takenTodaySupps.length)) {
      const todayBase = dayTotals(todayFoods);
      const todayCombined = scope.supplements ? mergeSupplementNutrients(todayBase, takenTodaySupps) : todayBase;
      lines.push(`- Today's nutrient totals (${today}, food${scope.supplements ? ' + taken supplements' : ''}): ${fmtTotals(todayCombined.totals)}`);
    }
    if (last7Dates.length) {
      const avgBase = averageTotals(liveFoods, last7Dates[0], last7Dates[last7Dates.length - 1]);
      const avgCombined = scope.supplements
        ? mergeSupplementAverages(avgBase, liveSupps, suppCompletions, last7Dates[0], last7Dates[last7Dates.length - 1])
        : avgBase;
      lines.push(`- Last ${last7Dates.length} logged days daily averages (${last7Dates[0]} to ${last7Dates[last7Dates.length - 1]}, food${scope.supplements ? ' + taken supplements' : ''}): ${fmtTotals(avgCombined.totals)}`);
    }
    if (recentFoods.length) {
      lines.push(`- Recent foods logged: ${[...new Set(recentFoods.map((f) => f.name))].slice(0, 18).join(', ')}`);
    }
    if (inv.length) {
      const liveInv = inv.filter((i) => !i.deletedAt);
      const pantryItems = liveInv.filter((i) => i.kind === 'food');
      const teaItems = liveInv.filter((i) => i.kind === 'tea');
      if (pantryItems.length) {
        lines.push(`- Pantry / Fridge / Freezer on hand: ${pantryItems.slice(0, 30).map((i) => i.name).join(', ')}`);
      }
      if (teaItems.length) {
        lines.push(`- Tea shelf (separate from pantry): ${teaItems.slice(0, 30).map((i) => `${i.name}${i.tea?.teaType ? ` [${i.tea.teaType}, ${i.tea.caffeine} caffeine]` : ''} (${i.quantity} ${i.unit})`).join(', ')}`);
      }
    }
    if (shop.length) {
      const openShop = shop.filter((s) => !s.deletedAt && !s.checked);
      if (openShop.length) lines.push(`- Shopping list: ${openShop.slice(0, 20).map((s) => s.name).join(', ')}`);
    }
    sections.push(`## Nutrition, Vitamins & Pantry\n${lines.join('\n')}`);
  }

  if (scope.supplements) {
    const recentSuppDates = [...new Set(suppCompletions.map((c) => c.date))].sort().slice(-7).reverse();
    counts.supplements = liveSupps.length + suppCompletions.filter((c) => recentSuppDates.includes(c.date)).length;
    if (liveSupps.length || suppCompletions.length) {
      const fmtSupp = (s: typeof liveSupps[number]) => `${s.name}${s.dose ? ` (${s.dose}${s.doseUnit ? ` ${s.doseUnit}` : ''})` : ''}${s.brand ? ` · ${s.brand}` : ''}`;
      const lines: string[] = [];
      if (takenTodaySupps.length) {
        lines.push(`- TAKEN TODAY (${today}): ${takenTodaySupps.map(fmtSupp).join('; ')}`);
      } else {
        lines.push(`- TAKEN TODAY (${today}): none ticked yet`);
      }
      const notTakenToday = liveSupps.filter((s) => !takenTodayIds.has(s.id));
      if (notTakenToday.length) {
        lines.push(`- Not yet taken today: ${notTakenToday.map(fmtSupp).join('; ')}`);
      }
      const pastDates = recentSuppDates.filter((d) => d !== today).slice(0, 6);
      if (pastDates.length) {
        const hist = pastDates.map((d) => {
          const names = [...new Set(suppCompletions.filter((c) => c.date === d).map((c) => suppById.get(c.itemId)?.name).filter(Boolean))];
          return `${d}: ${names.join(', ')}`;
        });
        lines.push(`- Recent days taken: ${hist.join(' | ')}`);
      }
      lines.push(`- Full active supplement stack: ${liveSupps.map(fmtSupp).join('; ')}`);
      sections.push(`## Supplements & Vitamins\n${lines.join('\n')}`);
    }
  }

  if (scope.sleep) {
    const nights = byDateDesc((await safeList(() => repos.sleepLog.all())).filter((s) => !s.deletedAt && s.kind !== 'nap')).slice(0, 7);
    counts.sleep = nights.length;
    if (nights.length) {
      sections.push(`## Sleep (last ${nights.length} logged nights)\n${nights.map((n) => `- ${n.date}: ${n.durationMin ? `${(n.durationMin / 60).toFixed(1)}h` : 'no length'}${n.bedTime && n.wakeTime ? ` (${n.bedTime}–${n.wakeTime})` : ''}${n.quality ? ` · quality ${n.quality}/5` : ''}`).join('\n')}`);
    }
  }

  if (scope.cycle) {
    const [periods, days] = await Promise.all([
      safeList(() => repos.periods.all()),
      safeList(() => repos.cycleDays.all()),
    ]);
    const liveP = periods.filter((p) => !p.deletedAt).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 4);
    const liveD = byDateDesc(days.filter((d) => !d.deletedAt)).slice(0, 10);
    counts.cycle = liveP.length + liveD.length;
    if (liveP.length || liveD.length) {
      const lines: string[] = [];
      if (liveP.length) lines.push(`- Recent periods: ${liveP.map((p) => `${p.start}${p.end ? ` to ${p.end}` : ''}`).join('; ')}`);
      if (liveD.length) lines.push(`- Recent cycle days: ${liveD.map((d) => `${d.date}${d.flow ? ` flow:${d.flow}` : ''}${d.symptoms?.length ? ` [${d.symptoms.join(', ')}]` : ''}`).join('; ')}`);
      sections.push(`## Menstrual Cycle\n${lines.join('\n')}`);
    }
  }

  if (scope.fitness) {
    const [workouts, activity, body] = await Promise.all([
      safeList(() => repos.workouts.all()),
      safeList(() => repos.activityLog.all()),
      safeList(() => repos.bodyLog.all()),
    ]);
    const w = byDateDesc(workouts.filter((x) => !x.deletedAt)).slice(0, 8);
    const a = byDateDesc(activity.filter((x) => !x.deletedAt)).slice(0, 7);
    const b = byDateDesc(body.filter((x) => !x.deletedAt)).slice(0, 8);
    counts.fitness = w.length + a.length + b.length;
    if (counts.fitness) {
      const lines: string[] = [];
      if (w.length) lines.push(`- Recent workouts: ${w.map((x) => `${x.date} ${x.kind} (${x.durationMin ?? '?'}m)`).join('; ')}`);
      if (a.length) lines.push(`- Recent steps: ${a.map((x) => `${x.date}: ${x.steps ?? 0}`).join(', ')}`);
      if (b.length) lines.push(`- Body log: ${b.map((x) => `${x.date}: ${x.weightKg ? `${x.weightKg}kg` : ''}`).filter(Boolean).join(', ')}`);
      sections.push(`## Fitness & Body\n${lines.join('\n')}`);
    }
  }

  if (scope.care) {
    const [skin, skinLog, hair, teeth] = await Promise.all([
      safeList(() => repos.skinShelf.all()),
      safeList(() => repos.skinLog.all()),
      safeList(() => repos.hairShelf.all()),
      safeList(() => repos.teethShelf.all()),
    ]);
    const s = skin.filter((x) => !x.deletedAt);
    const treats = treatmentsOf(skinLog).slice(0, 5);
    const h = hair.filter((x) => !x.deletedAt);
    const te = teeth.filter((x) => !x.deletedAt);
    counts.care = s.length + treats.length + h.length + te.length;
    if (counts.care) {
      const lines: string[] = [];
      if (s.length) lines.push(`- Skincare shelf: ${s.slice(0, 20).map((x) => `${x.name} (${x.type ?? 'product'})`).join(', ')}`);
      if (treats.length) lines.push(`- Recent skin treatments: ${treats.map((tr) => `${tr.date} ${tr.kind}${tr.depth ? ` (${tr.depth} mm)` : ''}`).join('; ')}`);
      if (h.length) lines.push(`- Hair care shelf: ${h.slice(0, 15).map((x) => x.name).join(', ')}`);
      if (te.length) lines.push(`- Teeth shelf: ${te.slice(0, 10).map((x) => x.name).join(', ')}`);
      sections.push(`## Skincare, Hair & Teeth\n${lines.join('\n')}`);
    }
  }

  if (scope.health) {
    const [hlog, labs, checkups, pept] = await Promise.all([
      safeList(() => repos.healthLog.all()),
      safeList(() => repos.labs.all()),
      safeList(() => repos.checkups.all()),
      safeList(() => repos.peptideSetup.all()),
    ]);
    const hl = byDateDesc(hlog.filter((x) => !x.deletedAt)).slice(0, 12);
    const lb = byDateDesc(labs.filter((x) => !x.deletedAt)).slice(0, 3);
    const ch = checkups.filter((x) => !x.deletedAt).slice(0, 8);
    const pe = pept.filter((x) => !x.deletedAt);
    counts.health = hl.length + lb.length + ch.length + pe.length;
    if (counts.health) {
      const lines: string[] = [];
      if (hl.length) lines.push(`- Recent gut/symptoms: ${hl.map((x) => `${x.date} ${x.kind}${'note' in x && x.note ? `: ${x.note}` : ''}`).join('; ')}`);
      if (lb.length) {
        for (const r of lb) {
          const vals = (r.results ?? []).slice(0, 18).map((a) => `${a.analyte}=${a.value}${a.unit ?? ''}${a.refLow != null || a.refHigh != null ? ` (ref ${a.refLow ?? ''}–${a.refHigh ?? ''})` : ''}`).join(', ');
          if (vals) lines.push(`- Lab (${r.date}): ${vals}`);
        }
      }
      if (ch.length) lines.push(`- Check-ups: ${ch.map((c) => `${c.title}${c.nextDue ? ` next:${c.nextDue}` : ''}`).join('; ')}`);
      if (pe.length) lines.push(`- Peptides: ${pe.map((p) => ('name' in p ? p.name : p.kind)).join(', ')}`);
      sections.push(`## Health, Gut, Labs & Check-ups\n${lines.join('\n')}`);
    }
  }

  if (scope.mind) {
    const [moods, habits] = await Promise.all([
      safeList(() => repos.moodLog.all()),
      safeList(() => repos.habitLog.all()),
    ]);
    const m = byDateDesc(moods.filter((x) => !x.deletedAt)).slice(0, 10);
    const hb = byDateDesc(habits.filter((x) => !x.deletedAt)).slice(0, 10);
    counts.mind = m.length + hb.length;
    if (counts.mind) {
      const lines: string[] = [];
      if (m.length) lines.push(`- Recent mood/stress: ${m.map((x) => `${x.date} mood:${x.mood}${x.stress ? ` stress:${x.stress}` : ''}${x.note ? ` ("${x.note.slice(0, 40)}")` : ''}`).join('; ')}`);
      if (hb.length) lines.push(`- Recent habits logged: ${hb.length} entries`);
      sections.push(`## Mind & Habits\n${lines.join('\n')}`);
    }
  }

  if (scope.journal) {
    const [vents, dreams] = await Promise.all([
      safeList(() => repos.ventLog.all()),
      safeList(() => repos.dreams.all()),
    ]);
    const v = byDateDesc(vents.filter((x) => !x.deletedAt)).slice(0, 6);
    const d = byDateDesc(dreams.filter((x) => !x.deletedAt)).slice(0, 5);
    counts.journal = v.length + d.length;
    if (counts.journal) {
      const lines: string[] = [];
      if (v.length) lines.push(`- Journal entries: ${v.map((x) => `${x.date}: ${(x.text ?? '').slice(0, 140)}`).join(' | ')}`);
      if (d.length) lines.push(`- Recent dreams: ${d.map((x) => `${x.date}: ${x.title || (x.text ?? '').slice(0, 100)}`).join(' | ')}`);
      sections.push(`## Journal & Dreams\n${lines.join('\n')}`);
    }
  }

  if (scope.dna) {
    const dnas = await safeList(() => repos.dnaProfile.all());
    const dna = dnas[0];
    if (dna) {
      counts.dna = 1;
      sections.push(`## DNA Profile\n- Verified DNA profile loaded (${JSON.stringify(dna).slice(0, 1200)})`);
    }
  }

  const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);
  const systemPrompt = [
    `You are WellBee AI Coach — a warm, practical, evidence-aware personal health & daily care companion inside the WellBee app.`,
    `Reply in ${lang === 'hr' ? 'natural Croatian' : 'clear, friendly English'} (unless the user writes in another language, then match them).`,
    `Be concise, specific, and encouraging. Reference the user's ACTUAL logged foods, vitamins/minerals, pantry items, supplements, sleep, cycle phase, workouts, labs, and routines below.`,
    `When spotting low vitamins/minerals (like iron, B12, zinc, omega-3, calcium, vit D, fibre, protein), suggest concrete foods from their Pantry first, or simple additions they can add to their Shopping list.`,
    `Never diagnose medical conditions; for abnormal labs or persistent symptoms, gently note it's worth discussing with a doctor.`,
    ``,
    `# Live User WellBee Snapshot (${today})`,
    sections.length ? sections.join('\n\n') : '(No data logged yet in the enabled sections.)',
  ].join('\n');

  return { systemPrompt, counts, totalRecords };
}
