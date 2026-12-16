import type { MealSlot, NutrientMap } from '../db/entities.ts';
import type { Slot } from '../supplements/stack.ts';
import { getStoredGeminiKey, MissingAiKeyError } from './productScanner.ts';

const MODEL = 'gemini-3.5-flash-lite';

export interface ActiveSupplementHint {
  id: string;
  name: string;
  slot: Slot;
}

export interface QuickLogContext {
  supplements: ActiveSupplementHint[];
  hour: number;
  lang: 'en' | 'hr';
}

export type QuickLogMood = 'great' | 'good' | 'okay' | 'low' | 'rough';

export type QuickLogItem =
  | {
      id: string;
      kind: 'food';
      meal: MealSlot;
      name: string;
      grams: number;
      kcal: number;
      protein: number | null;
      carbs: number | null;
      fat: number | null;
      nutrients?: NutrientMap;
    }
  | {
      id: string;
      kind: 'water';
      ml: number;
    }
  | {
      id: string;
      kind: 'supplement';
      supplementIds: string[];
      slot?: Slot | 'all';
      label: string;
    }
  | {
      id: string;
      kind: 'mood';
      mood: QuickLogMood;
      stressLevel?: 1 | 2 | 3 | 4 | 5;
    }
  | {
      id: string;
      kind: 'steps';
      steps: number;
      mode: 'set' | 'add';
    }
  | {
      id: string;
      kind: 'weight';
      weightKg: number;
    }
  | {
      id: string;
      kind: 'skincare';
      when: 'am' | 'pm';
    }
  | {
      id: string;
      kind: 'teeth';
      slot: 'morning' | 'evening';
    }
  | {
      id: string;
      kind: 'sleep';
      quality: 1 | 2 | 3 | 4 | 5;
      hours?: number;
    };

const VALID_MEALS = new Set<MealSlot>(['breakfast', 'lunch', 'dinner', 'snack']);
const VALID_MOODS = new Set<QuickLogMood>(['great', 'good', 'okay', 'low', 'rough']);
const VALID_SLOTS = new Set<Slot | 'all'>(['morning', 'food', 'evening', 'all']);

function defaultMealForHour(hour: number): MealSlot {
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 15) return 'lunch';
  if (hour >= 15 && hour < 18) return 'snack';
  if (hour >= 18 && hour < 22) return 'dinner';
  return 'snack';
}

export function buildQuickLogPrompt(text: string, ctx: QuickLogContext): string {
  const suppList = ctx.supplements.length
    ? ctx.supplements.map((s) => `- id="${s.id}" name="${s.name}" slot="${s.slot}"`).join('\n')
    : '(none configured)';
  const fallbackMeal = defaultMealForHour(ctx.hour);
  const langLabel = ctx.lang === 'hr' ? 'Croatian (hr)' : 'English (en)';

  return [
    'You are WellBee Quick Log parser. Extract daily health log items from the user\'s natural voice/text note (which may be in English or Croatian).',
    `Current local hour: ${ctx.hour}:00 (default meal if unspecified: "${fallbackMeal}"). Output food names in ${langLabel} (keep brand names as spoken).`,
    'User\'s active supplements:',
    suppList,
    '',
    'Return ONLY a JSON object with this exact shape (omit empty arrays/null fields):',
    '{',
    '  "foods": [{ "meal": "breakfast|lunch|dinner|snack", "name": "string", "grams": number, "kcal": number, "protein": number|null, "carbs": number|null, "fat": number|null }],',
    '  "waterMl": number | null,',
    '  "supplements": { "ids": ["matching supplement id from list"], "slot": "morning|food|evening|all|null" },',
    '  "mood": { "level": "great|good|okay|low|rough", "stress": 1..5 | null } | null,',
    '  "steps": { "count": number, "mode": "set|add" } | null,',
    '  "weightKg": number | null,',
    '  "skincare": ["am"|"pm"],',
    '  "teeth": ["morning"|"evening"],',
    '  "sleep": { "quality": 1..5, "hours": number | null } | null',
    '}',
    '',
    'Rules:',
    '- Only extract items the user actually mentioned. Never invent unmentioned entries.',
    '- Water: 1 glass/cup = 250 ml, 1 bottle = 500 ml, 1 liter = 1000 ml. Sum multiple drinks of water into waterMl.',
    '- Foods: estimate realistic portion grams, kcal, protein, carbs, fat for each item mentioned (e.g. "coffee with milk" = ~60 kcal, "oatmeal with berries" = ~320 kcal).',
    '- Supplements: match spoken supplement names loosely to the active supplement list IDs above. If user says "took my morning pills/vitamins", set slot="morning". If "took all pills/supplements", set slot="all".',
    '- Mood: map calm/happy/energized -> "good" or "great"; neutral/fine -> "okay"; tired/anxious/sad -> "low"; awful/overwhelmed -> "rough". Stress 1=none, 2=low, 3=some, 4=high, 5=very high.',
    '- Steps: use mode="set" for totals ("walked 6000 steps today"), mode="add" for increments ("added 2000 steps").',
    '- Skincare/Teeth: if time of day not stated, infer from current hour (< 15 -> am/morning, >= 15 -> pm/evening).',
    '- Sleep: quality 1=awful, 2=poor, 3=okay, 4=good, 5=great.',
    '',
    `User note: """${text.trim()}"""`,
  ].join('\n');
}

function cleanNum(v: unknown, min: number, max: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  if (v < min || v > max) return null;
  return v;
}

export function parseQuickLogResponse(raw: string, ctx: QuickLogContext): QuickLogItem[] {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let data: Record<string, unknown>;
  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
    data = parsed as Record<string, unknown>;
  } catch {
    return [];
  }

  const out: QuickLogItem[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}-${seq++}`;
  const fallbackMeal = defaultMealForHour(ctx.hour);

  // 1. Foods
  if (Array.isArray(data.foods)) {
    for (const f of data.foods) {
      if (!f || typeof f !== 'object') continue;
      const obj = f as Record<string, unknown>;
      const name = typeof obj.name === 'string' ? obj.name.trim() : '';
      if (!name) continue;
      const meal = typeof obj.meal === 'string' && VALID_MEALS.has(obj.meal as MealSlot)
        ? (obj.meal as MealSlot)
        : fallbackMeal;
      const grams = Math.round(cleanNum(obj.grams, 1, 5000) ?? 150);
      const kcal = Math.round(cleanNum(obj.kcal, 0, 5000) ?? 0);
      const protein = cleanNum(obj.protein, 0, 500);
      const carbs = cleanNum(obj.carbs, 0, 1000);
      const fat = cleanNum(obj.fat, 0, 500);
      out.push({
        id: nextId('food'),
        kind: 'food',
        meal,
        name,
        grams,
        kcal,
        protein: protein != null ? Math.round(protein * 10) / 10 : null,
        carbs: carbs != null ? Math.round(carbs * 10) / 10 : null,
        fat: fat != null ? Math.round(fat * 10) / 10 : null,
      });
    }
  }

  // 2. Water
  const waterMl = cleanNum(data.waterMl, 20, 6000);
  if (waterMl != null) {
    out.push({ id: nextId('water'), kind: 'water', ml: Math.round(waterMl) });
  }

  // 3. Supplements
  if (data.supplements && typeof data.supplements === 'object') {
    const s = data.supplements as Record<string, unknown>;
    const validById = new Map(ctx.supplements.map((x) => [x.id, x]));
    const matchedIds = Array.isArray(s.ids)
      ? Array.from(new Set(s.ids.filter((id): id is string => typeof id === 'string' && validById.has(id))))
      : [];
    const slot = typeof s.slot === 'string' && VALID_SLOTS.has(s.slot as Slot | 'all')
      ? (s.slot as Slot | 'all')
      : undefined;

    if (slot) {
      const slotSupps = slot === 'all' ? ctx.supplements : ctx.supplements.filter((x) => x.slot === slot);
      const combined = Array.from(new Set([...matchedIds, ...slotSupps.map((x) => x.id)]));
      if (combined.length) {
        const names = combined.map((id) => validById.get(id)?.name).filter(Boolean) as string[];
        const label = names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
        out.push({ id: nextId('supp'), kind: 'supplement', supplementIds: combined, slot, label });
      }
    } else if (matchedIds.length) {
      const names = matchedIds.map((id) => validById.get(id)?.name).filter(Boolean) as string[];
      const label = names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
      out.push({ id: nextId('supp'), kind: 'supplement', supplementIds: matchedIds, label });
    }
  }

  // 4. Mood
  if (data.mood && typeof data.mood === 'object') {
    const m = data.mood as Record<string, unknown>;
    if (typeof m.level === 'string' && VALID_MOODS.has(m.level as QuickLogMood)) {
      const stressRaw = cleanNum(m.stress, 1, 5);
      const stressLevel = stressRaw != null ? (Math.round(stressRaw) as 1 | 2 | 3 | 4 | 5) : undefined;
      out.push({ id: nextId('mood'), kind: 'mood', mood: m.level as QuickLogMood, stressLevel });
    }
  }

  // 5. Steps
  if (data.steps && typeof data.steps === 'object') {
    const st = data.steps as Record<string, unknown>;
    const count = cleanNum(st.count, 50, 100000);
    if (count != null) {
      out.push({
        id: nextId('steps'),
        kind: 'steps',
        steps: Math.round(count),
        mode: st.mode === 'add' ? 'add' : 'set',
      });
    }
  }

  // 6. Weight
  const weightKg = cleanNum(data.weightKg, 25, 300);
  if (weightKg != null) {
    out.push({ id: nextId('weight'), kind: 'weight', weightKg: Math.round(weightKg * 10) / 10 });
  }

  // 7. Skincare
  if (Array.isArray(data.skincare)) {
    const seen = new Set<'am' | 'pm'>();
    for (const w of data.skincare) {
      if ((w === 'am' || w === 'pm') && !seen.has(w)) {
        seen.add(w);
        out.push({ id: nextId('skin'), kind: 'skincare', when: w });
      }
    }
  }

  // 8. Teeth
  if (Array.isArray(data.teeth)) {
    const seen = new Set<'morning' | 'evening'>();
    for (const sl of data.teeth) {
      if ((sl === 'morning' || sl === 'evening') && !seen.has(sl)) {
        seen.add(sl);
        out.push({ id: nextId('teeth'), kind: 'teeth', slot: sl });
      }
    }
  }

  // 9. Sleep
  if (data.sleep && typeof data.sleep === 'object') {
    const sl = data.sleep as Record<string, unknown>;
    const q = cleanNum(sl.quality, 1, 5);
    const hrs = cleanNum(sl.hours, 0.5, 20);
    if (q != null) {
      out.push({
        id: nextId('sleep'),
        kind: 'sleep',
        quality: Math.round(q) as 1 | 2 | 3 | 4 | 5,
        hours: hrs != null ? Math.round(hrs * 10) / 10 : undefined,
      });
    }
  }

  return out;
}

async function callGeminiQuickLogDirect(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
        },
      }),
    },
  );
  const data = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(data.error?.message || `Gemini API error (${res.status})`);
  const raw = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  if (!raw) throw new Error('Model returned an empty response.');
  return raw;
}

export async function parseQuickLogWithAi(
  text: string,
  ctx: QuickLogContext,
  opts: { apiKey?: string } = {},
): Promise<QuickLogItem[]> {
  const clean = text.trim();
  if (!clean) return [];
  const prompt = buildQuickLogPrompt(clean, ctx);
  const key = (opts.apiKey ?? getStoredGeminiKey()).trim();
  let raw = '';

  if (key) {
    try {
      raw = await callGeminiQuickLogDirect(key, prompt);
    } catch (directErr) {
      const res = await fetch('/api/ai/quick-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-gemini-key': key },
        body: JSON.stringify({ prompt }),
      });
      const data = (await res.json().catch(() => ({}))) as { raw?: string; error?: string; message?: string };
      if (!res.ok || !data.raw) throw directErr;
      raw = data.raw;
    }
  } else {
    const res = await fetch('/api/ai/quick-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    const data = (await res.json().catch(() => ({}))) as { raw?: string; error?: string; message?: string };
    if (data.error === 'NO_API_KEY') throw new MissingAiKeyError();
    if (!res.ok || !data.raw) throw new Error(data.message || 'Could not reach AI Quick Log.');
    raw = data.raw;
  }

  return parseQuickLogResponse(raw, ctx);
}
