import { logService } from '../log';
import type { DateKey, MealSlot, NutrientMap, SupplementStackItem } from '../db/entities.ts';
import { applyQuickLogItems } from './applyQuickLog.ts';
import type { QuickLogItem } from './quickLog.ts';
import { applyPlanActions, type PlanAction } from './planAi.ts';
import { addStock, addToList } from '../../features/inventory/actions.ts';
import { normalizeNutrientMap } from './nutrients.ts';

function todayKey(d = new Date()): DateKey {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export type CoachAction =
  | {
      kind: 'food';
      name: string;
      meal?: MealSlot;
      grams?: number;
      kcal?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
      nutrients?: NutrientMap;
      [key: string]: unknown;
    }
  | { kind: 'water'; ml: number }
  | { kind: 'supplement'; name: string }
  | { kind: 'mood'; mood: string; stress?: number }
  | { kind: 'steps'; steps: number; mode?: 'add' | 'set' }
  | { kind: 'weight'; kg: number }
  | { kind: 'sleep'; hours: number; quality?: number }
  | { kind: 'skincare'; slot: 'am' | 'pm' }
  | { kind: 'hair_wash' }
  | { kind: 'teeth'; slot: 'am' | 'pm' }
  | { kind: 'shopping'; name: string }
  | { kind: 'pantry'; name: string }
  | { kind: 'plan'; action: PlanAction };

/** System-prompt addendum teaching AI Coach how to emit executable WellBee actions when the user asks it to log or change anything. */
export const COACH_ACTIONS_PROMPT = [
  'APP CONTROL — YOU CAN LOG AND UPDATE DATA IN WELLBEE DIRECTLY:',
  'Whenever the user tells you they ate/drank something, took a supplement, did skincare/haircare/teeth, walked steps, logged weight/sleep/mood, wants something added to Pantry or Shopping list, or asks you to change their skincare/hair/teeth/fitness plan, DO IT directly by appending a fenced JSON block at the very end of your reply:',
  '```wellbee-actions',
  '[{"kind":"food","name":"Oatmeal with banana","meal":"breakfast","grams":250,"kcal":310,"protein":10,"carbs":52,"fat":6}]',
  '```',
  'Allowed action objects:',
  '- {"kind":"food","name":"...","meal":"breakfast"|"lunch"|"dinner"|"snack","grams":number,"kcal":number,"protein":number,"carbs":number,"fat":number,"nutrients":{"fibre":number,"satFat":number,"sugars":number,"ala":number,"fe":number,"ca":number,"zn":number,"mg":number,"k":number,"na":number,"se":number,"i":number,"b12":number,"folate":number,"vitD":number,"vitC":number,"vitA":number,"vitE":number,"vitK":number,"choline":number}}',
  '  IMPORTANT FOR FOOD / NUTRITION PHOTOS: Always include any visible or known vitamins/minerals/fibre in "nutrients" using those exact keys and units (g for fibre/satFat/sugars/ala; mg for fe/ca/zn/mg/k/na/vitC/vitE/choline; µg as plain number for b12/folate/vitD/vitA/vitK/se/i). If a label shows % NRV / % RI / % PU / % DV (e.g. "30% B12"), convert it to absolute units (EU NRV: B12 2.5 µg -> 30% = 0.75, Vit D 5 µg, Vit C 80 mg, Iron 14 mg, Calcium 800 mg, Zinc 10 mg, Magnesium 375 mg, Folate 200 µg; US DV: B12 2.4 µg, Vit D 20 µg, Vit C 90 mg, Iron 18 mg, Calcium 1300 mg, Zinc 11 mg).',
  '- {"kind":"water","ml":number}',
  '- {"kind":"supplement","name":"Omega-3"} (matches user active supplements by name)',
  '- {"kind":"mood","mood":"happy"|"content"|"calm"|"okay"|"tired"|"anxious"|"sad"|"angry","stress":1..5}',
  '- {"kind":"steps","steps":number,"mode":"add"|"set"}',
  '- {"kind":"weight","kg":number}',
  '- {"kind":"sleep","hours":number,"quality":1..5}',
  '- {"kind":"skincare","slot":"am"|"pm"}',
  '- {"kind":"hair_wash"}',
  '- {"kind":"teeth","slot":"am"|"pm"}',
  '- {"kind":"shopping","name":"..."}',
  '- {"kind":"pantry","name":"..."}',
  '- {"kind":"plan","action":{"type":"skin_set_level","level":"gentle"|"standard"|"experienced","label":"..."} | {"type":"hair_set_every","days":number,"label":"..."} | {"type":"hair_set_mode","mode":"plan"|"log","label":"..."} | {"type":"hair_set_heat","on":boolean,"label":"..."}}',
  'Only emit ```wellbee-actions``` when the user actually reports or asks to log/change something. Never emit it for pure questions. Keep your normal human reply friendly and confirm what you logged.',
].join('\n');

const BLOCK_RE = /```wellbee-actions\s*([\s\S]*?)```/i;

/** Extract any `wellbee-actions` JSON block from a model reply and return the clean visible text + parsed actions. */
export function extractCoachActions(reply: string): { cleanText: string; actions: CoachAction[] } {
  const m = BLOCK_RE.exec(reply);
  if (!m) return { cleanText: reply.trim(), actions: [] };
  const cleanText = reply.replace(BLOCK_RE, '').trim();
  try {
    const parsed = JSON.parse(m[1].trim());
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const actions = arr.filter((x): x is CoachAction => Boolean(x && typeof x === 'object' && typeof x.kind === 'string'));
    return { cleanText, actions };
  } catch {
    return { cleanText, actions: [] };
  }
}

/** Execute a list of CoachActions against WellBee's live IndexedDB stores and return human-readable confirmations. */
export async function executeCoachActions(actions: readonly CoachAction[], date: DateKey = todayKey()): Promise<string[]> {
  if (!actions.length) return [];
  const quick: QuickLogItem[] = [];
  const planActions: PlanAction[] = [];
  const done: string[] = [];
  const activeSupps = (await logService('supplements').list()).filter(
    (s): s is SupplementStackItem => !s.stoppedOn && !s.ranOutAt,
  );

  let idx = 0;
  for (const a of actions) {
    idx++;
    if (a.kind === 'food' && a.name?.trim()) {
      const meal: MealSlot = a.meal === 'breakfast' || a.meal === 'lunch' || a.meal === 'dinner' || a.meal === 'snack' ? a.meal : 'snack';
      const grams = a.grams && a.grams > 0 ? Math.round(a.grams) : 150;
      const kcal = a.kcal && a.kcal > 0 ? Math.round(a.kcal) : 200;
      const nutrients = normalizeNutrientMap(a as Record<string, unknown>, a.nutrients as Record<string, unknown> | undefined);
      quick.push({
        id: `ca-food-${idx}`,
        kind: 'food',
        name: a.name.trim(),
        meal,
        grams,
        kcal,
        protein: a.protein ?? nutrients.protein ?? null,
        carbs: a.carbs ?? nutrients.carbs ?? null,
        fat: a.fat ?? nutrients.fat ?? null,
        ...(Object.keys(nutrients).length ? { nutrients } : {}),
      });
      done.push(`${a.name.trim()} (${kcal} kcal)`);
    } else if (a.kind === 'water' && a.ml > 0) {
      const ml = Math.round(a.ml);
      quick.push({ id: `ca-water-${idx}`, kind: 'water', ml });
      done.push(`+${ml} ml water`);
    } else if (a.kind === 'supplement' && a.name?.trim()) {
      const q = a.name.trim().toLowerCase();
      const matched = activeSupps.filter((s) => s.name.toLowerCase().includes(q) || q.includes(s.name.toLowerCase()));
      if (matched.length) {
        quick.push({ id: `ca-supp-${idx}`, kind: 'supplement', label: matched.map((s) => s.name).join(', '), supplementIds: matched.map((s) => s.id) });
        done.push(`Taken: ${matched.map((s) => s.name).join(', ')}`);
      }
    } else if (a.kind === 'mood' && a.mood) {
      quick.push({ id: `ca-mood-${idx}`, kind: 'mood', mood: a.mood as never, ...(a.stress ? { stressLevel: a.stress as 1 | 2 | 3 | 4 | 5 } : {}) });
      done.push(`Mood: ${a.mood}`);
    } else if (a.kind === 'steps' && a.steps > 0) {
      const steps = Math.round(a.steps);
      quick.push({ id: `ca-steps-${idx}`, kind: 'steps', steps, mode: a.mode === 'set' ? 'set' : 'add' });
      done.push(`${steps} steps`);
    } else if (a.kind === 'weight' && a.kg > 0) {
      quick.push({ id: `ca-wt-${idx}`, kind: 'weight', weightKg: a.kg });
      done.push(`Weight: ${a.kg} kg`);
    } else if (a.kind === 'sleep' && a.hours > 0) {
      quick.push({ id: `ca-slp-${idx}`, kind: 'sleep', hours: a.hours, quality: ((a.quality as 1 | 2 | 3 | 4 | 5) || 3) });
      done.push(`Sleep: ${a.hours} h`);
    } else if (a.kind === 'skincare' && (a.slot === 'am' || a.slot === 'pm')) {
      quick.push({ id: `ca-skin-${idx}`, kind: 'skincare', when: a.slot });
      done.push(`Skincare ${a.slot.toUpperCase()}`);
    } else if (a.kind === 'teeth' && (a.slot === 'am' || a.slot === 'pm')) {
      quick.push({ id: `ca-teeth-${idx}`, kind: 'teeth', slot: a.slot === 'am' ? 'morning' : 'evening' });
      done.push(`Teeth ${a.slot.toUpperCase()}`);
    } else if (a.kind === 'hair_wash') {
      planActions.push({ type: 'hair_log_wash', date, label: 'Hair wash' });
      done.push('Hair wash logged');
    } else if (a.kind === 'shopping' && a.name?.trim()) {
      await addToList(a.name.trim());
      done.push(`Shopping list: ${a.name.trim()}`);
    } else if (a.kind === 'pantry' && a.name?.trim()) {
      await addStock({ name: a.name.trim() });
      done.push(`Pantry: ${a.name.trim()}`);
    } else if (a.kind === 'plan' && a.action) {
      planActions.push(a.action);
      done.push(a.action.label || 'Plan updated');
    }
  }

  if (quick.length) {
    await applyQuickLogItems(quick, date);
  }
  if (planActions.length) {
    await applyPlanActions(planActions);
  }
  return done;
}
