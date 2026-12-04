import type { DateKey, SkinNight } from '../db/entities.ts';
import type { TeethSlot, TeethStep } from '../db/teeth-entities.ts';
import type { SkinLevel } from '../skin/level.ts';
import { getStoredGeminiKey, MissingAiKeyError } from './productScanner.ts';

export type PlanDomain = 'skin' | 'hair' | 'teeth' | 'fitness';

export type PlanAction =
  | { type: 'skin_set_level'; level: SkinLevel; label: string }
  | { type: 'skin_set_night'; date: DateKey; night: SkinNight; label: string }
  | { type: 'skin_log_done'; when: 'am' | 'pm'; date: DateKey; label: string }
  | { type: 'skin_set_time'; when: 'am' | 'pm'; time: string; label: string }
  | { type: 'hair_set_every'; days: number; label: string }
  | { type: 'hair_wash_on'; date: DateKey; label: string }
  | { type: 'hair_set_mode'; mode: 'plan' | 'log'; label: string }
  | { type: 'hair_set_heat'; on: boolean; label: string }
  | { type: 'hair_log_wash'; date: DateKey; label: string }
  | { type: 'teeth_set_steps'; slot: TeethSlot; steps: TeethStep[]; label: string }
  | { type: 'teeth_log_slot'; slot: TeethSlot; date: DateKey; label: string }
  | { type: 'fitness_add_steps'; steps: number; date: DateKey; label: string }
  | { type: 'fitness_move_routine'; routineName: string; weekdays: number[]; label: string };

export interface PlanAiResponse {
  reply: string;
  actions: PlanAction[];
}

const MODEL = 'gemini-3.5-flash-lite';
const SKIN_LEVELS: readonly SkinLevel[] = ['gentle', 'standard', 'experienced'];
const SKIN_NIGHTS: readonly SkinNight[] = ['R', 'A', 'G', 'C'];
const TEETH_SLOTS: readonly TeethSlot[] = ['am', 'mid', 'pm'];
const TEETH_STEPS: readonly TeethStep[] = ['brush', 'interdental', 'tongue', 'mouthwash', 'salt'];

const DOMAIN_ACTIONS_SPEC: Record<PlanDomain, string> = {
  skin: [
    'Allowed actions for SKINCARE:',
    '- { "type": "skin_set_level", "level": "gentle" | "standard" | "experienced", "label": "short action label" }',
    '- { "type": "skin_set_night", "date": "YYYY-MM-DD", "night": "R" (retinoid) | "A" (azelaic) | "G" (glycolic) | "C" (recovery/rest), "label": "..." }',
    '- { "type": "skin_log_done", "when": "am" | "pm", "date": "YYYY-MM-DD", "label": "..." }',
    '- { "type": "skin_set_time", "when": "am" | "pm", "time": "HH:MM", "label": "..." }',
  ].join('\n'),
  hair: [
    'Allowed actions for HAIR CARE:',
    '- { "type": "hair_set_every", "days": 1..14, "label": "short action label" }',
    '- { "type": "hair_wash_on", "date": "YYYY-MM-DD", "label": "..." }',
    '- { "type": "hair_set_mode", "mode": "plan" | "log", "label": "..." } ("log" = flexible "When I wash" with zero schedule pressure)',
    '- { "type": "hair_set_heat", "on": true | false, "label": "..." }',
    '- { "type": "hair_log_wash", "date": "YYYY-MM-DD", "label": "..." }',
  ].join('\n'),
  teeth: [
    'Allowed actions for TEETH:',
    '- { "type": "teeth_set_steps", "slot": "am" | "mid" | "pm", "steps": ["brush", "interdental", "tongue", "mouthwash", "salt"], "label": "..." }',
    '- { "type": "teeth_log_slot", "slot": "am" | "mid" | "pm", "date": "YYYY-MM-DD", "label": "..." }',
  ].join('\n'),
  fitness: [
    'Allowed actions for FITNESS:',
    '- { "type": "fitness_add_steps", "steps": number, "date": "YYYY-MM-DD", "label": "..." }',
    '- { "type": "fitness_move_routine", "routineName": "exact name from user routines", "weekdays": [0..6 where 0=Sun,1=Mon..6=Sat], "label": "..." }',
  ].join('\n'),
};

export function buildPlanPrompt(
  domain: PlanDomain,
  userRequest: string,
  contextSummary: string,
  today: DateKey,
  lang: 'en' | 'hr' = 'en',
): string {
  return [
    `You are WellBee's calm, zero-overwhelm ${domain} planner.`,
    'Your philosophy: make daily care feel light, doable, and guilt-free — simplify before adding, never overwhelm with long checklists.',
    `Today is ${today} (${new Date(`${today}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long' })}).`,
    `CURRENT USER ${domain.toUpperCase()} PLAN & SHELF:\n${contextSummary}`,
    DOMAIN_ACTIONS_SPEC[domain],
    lang === 'hr'
      ? 'Write "reply" (1-3 warm, calm sentences) and every action "label" in natural Croatian.'
      : 'Write "reply" (1-3 warm, calm sentences) and every action "label" in warm, concise English.',
    'Only propose actions that directly match what the user asked or clearly help simplify/adjust their plan. If it is just a question, return "actions": [].',
    `USER REQUEST: ${userRequest}`,
    'Return ONLY valid JSON: { "reply": "...", "actions": [...] }',
  ].join('\n\n');
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isTime = (s: string) => /^\d{2}:\d{2}$/.test(s);

export function parsePlanResponse(raw: string, today: DateKey): PlanAiResponse {
  const stripped = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const a = stripped.indexOf('{');
  const b = stripped.lastIndexOf('}');
  const slice = a >= 0 && b > a ? stripped.slice(a, b + 1) : stripped;
  const obj = JSON.parse(slice) as Record<string, unknown>;
  const reply = str(obj.reply) || 'Here is a calmer adjustment for your plan.';
  const rawActions = Array.isArray(obj.actions) ? obj.actions : [];
  const actions: PlanAction[] = [];

  for (const item of rawActions) {
    if (!item || typeof item !== 'object') continue;
    const x = item as Record<string, unknown>;
    const type = str(x.type);
    const label = str(x.label);
    const date = isDate(str(x.date)) ? str(x.date) : today;

    if (type === 'skin_set_level' && SKIN_LEVELS.includes(str(x.level) as SkinLevel)) {
      actions.push({ type, level: str(x.level) as SkinLevel, label: label || `Switch to ${str(x.level)}` });
    } else if (type === 'skin_set_night' && SKIN_NIGHTS.includes(str(x.night) as SkinNight)) {
      actions.push({ type, date, night: str(x.night) as SkinNight, label: label || `Set ${date} to ${str(x.night)}` });
    } else if (type === 'skin_log_done' && (x.when === 'am' || x.when === 'pm')) {
      actions.push({ type, when: x.when, date, label: label || `Log ${x.when.toUpperCase()} skincare done` });
    } else if (type === 'skin_set_time' && (x.when === 'am' || x.when === 'pm') && isTime(str(x.time))) {
      actions.push({ type, when: x.when, time: str(x.time), label: label || `Set ${x.when.toUpperCase()} to ${str(x.time)}` });
    } else if (type === 'hair_set_every' && typeof x.days === 'number' && x.days >= 1 && x.days <= 14) {
      actions.push({ type, days: Math.round(x.days), label: label || `Wash every ${Math.round(x.days)} days` });
    } else if (type === 'hair_wash_on') {
      actions.push({ type, date, label: label || `Move wash day to ${date}` });
    } else if (type === 'hair_set_mode' && (x.mode === 'plan' || x.mode === 'log')) {
      actions.push({ type, mode: x.mode, label: label || (x.mode === 'log' ? 'Switch to When I wash' : 'Switch to Set days') });
    } else if (type === 'hair_set_heat' && typeof x.on === 'boolean') {
      actions.push({ type, on: x.on, label: label || (x.on ? 'Heat tools on' : 'Heat tools off') });
    } else if (type === 'hair_log_wash') {
      actions.push({ type, date, label: label || `Log wash on ${date}` });
    } else if (type === 'teeth_set_steps' && TEETH_SLOTS.includes(str(x.slot) as TeethSlot) && Array.isArray(x.steps)) {
      const steps = x.steps.map(str).filter((s): s is TeethStep => TEETH_STEPS.includes(s as TeethStep));
      if (steps.length) actions.push({ type, slot: str(x.slot) as TeethSlot, steps: [...new Set(steps)], label: label || `Update ${str(x.slot)} steps` });
    } else if (type === 'teeth_log_slot' && TEETH_SLOTS.includes(str(x.slot) as TeethSlot)) {
      actions.push({ type, slot: str(x.slot) as TeethSlot, date, label: label || `Log ${str(x.slot)} teeth done` });
    } else if (type === 'fitness_add_steps' && typeof x.steps === 'number' && x.steps > 0 && x.steps <= 50000) {
      actions.push({ type, steps: Math.round(x.steps), date, label: label || `+${Math.round(x.steps)} steps` });
    } else if (type === 'fitness_move_routine' && str(x.routineName) && Array.isArray(x.weekdays)) {
      const weekdays = [...new Set(x.weekdays.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6).map(Math.round))].sort();
      if (weekdays.length) actions.push({ type, routineName: str(x.routineName), weekdays, label: label || `Reschedule ${str(x.routineName)}` });
    }
  }

  return { reply, actions: actions.slice(0, 6) };
}

export async function buildDomainContext(domain: PlanDomain): Promise<string> {
  const { logService } = await import('../log');
  if (domain === 'skin') {
    const [shelf, log] = await Promise.all([logService('skinShelf').list().catch(() => []), logService('skinLog').list().catch(() => [])]);
    const active = shelf.filter((p) => !p.ranOutAt).map((p) => `${p.name} (${p.type})`);
    const levelRec = log.find((e) => e.id === 'level');
    return `Tolerance level: ${(levelRec as { level?: string } | undefined)?.level ?? 'standard'}. Shelf (${active.length}): ${active.slice(0, 15).join(', ') || 'empty'}.`;
  }
  if (domain === 'hair') {
    const [shelf, log] = await Promise.all([logService('hairShelf').list().catch(() => []), logService('hairLog').list().catch(() => [])]);
    const active = shelf.filter((p) => !p.ranOutAt).map((p) => `${p.name} (${p.type})`);
    const s = log.find((e) => e.id === 'settings');
    return `Mode: ${s?.washMode ?? 'plan'}, wash every ${s?.every ?? 3} days, anchor: ${s?.anchor ?? 'unset'}, heat: ${s?.heat ? 'on' : 'off'}. Shelf (${active.length}): ${active.slice(0, 12).join(', ') || 'empty'}.`;
  }
  if (domain === 'teeth') {
    const [shelf, log] = await Promise.all([logService('teethShelf').list().catch(() => []), logService('teethLog').list().catch(() => [])]);
    const active = shelf.filter((p) => !p.ranOutAt).map((p) => `${p.name} (${p.type})`);
    const routines = log.filter((e) => e.kind === 'routine').map((e) => `${e.slot}: ${(e.steps ?? []).join(', ')}`);
    return `Routines: ${routines.join(' | ') || 'default (am: brush, pm: brush+interdental)'}. Shelf: ${active.join(', ') || 'empty'}.`;
  }
  const routines = (await logService('routines').list().catch(() => [])).filter((r) => r.kind === 'workout' && !r.deletedAt);
  const summary = routines.map((r) => `${r.name} (repeat: ${JSON.stringify(r.defaultRepeat)})`).join('; ');
  return `Workout routines (${routines.length}): ${summary || 'none yet'}.`;
}

export async function askPlanAi(
  domain: PlanDomain,
  userRequest: string,
  today: DateKey,
  lang: 'en' | 'hr',
): Promise<PlanAiResponse> {
  const ctx = await buildDomainContext(domain);
  const prompt = buildPlanPrompt(domain, userRequest, ctx, today, lang);
  const key = getStoredGeminiKey();
  let raw = '';

  if (key) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 1024, responseMimeType: 'application/json' },
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        error?: { message?: string };
      };
      if (!res.ok) throw new Error(data.error?.message || `Gemini API error (${res.status})`);
      raw = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
    } catch (directErr) {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-gemini-key': key },
        body: JSON.stringify({ systemPrompt: '', messages: [{ role: 'user', text: prompt }] }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; message?: string };
      if (!res.ok || !data.reply) throw directErr;
      raw = data.reply;
    }
  } else {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemPrompt: '', messages: [{ role: 'user', text: prompt }] }),
    });
    const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string; message?: string };
    if (data.error === 'NO_API_KEY') throw new MissingAiKeyError();
    if (!res.ok || !data.reply) throw new Error(data.message || 'Could not reach AI.');
    raw = data.reply;
  }

  return parsePlanResponse(raw, today);
}

/** Execute one or more approved PlanActions against WellBee's real IndexedDB stores. */
export async function applyPlanActions(actions: readonly PlanAction[]): Promise<number> {
  const { emitLogChange, logService } = await import('../log');
  let done = 0;

  for (const a of actions) {
    if (a.type === 'skin_set_level') {
      const { setSkinLevel } = await import('../../features/skincare/actions.ts');
      await setSkinLevel(a.level);
      done++;
    } else if (a.type === 'skin_set_night') {
      const repo = logService('skinLog').repo;
      const id = `swap:${a.date}`;
      const cur = await repo.get(id);
      await repo.put({ ...cur, id, kind: 'swap', date: a.date, night: a.night } as never);
      emitLogChange('skinLog');
      done++;
    } else if (a.type === 'skin_log_done') {
      const { markDone } = await import('../../features/skincare/actions.ts');
      await markDone(a.when, a.date);
      done++;
    } else if (a.type === 'skin_set_time') {
      const { setRoutineTime } = await import('../../features/skincare/actions.ts');
      await setRoutineTime(a.when, a.time);
      done++;
    } else if (a.type === 'hair_set_every') {
      const { chooseEvery } = await import('../../features/haircare/actions.ts');
      await chooseEvery(a.days);
      done++;
    } else if (a.type === 'hair_wash_on') {
      const { washOn } = await import('../../features/haircare/actions.ts');
      await washOn(a.date);
      done++;
    } else if (a.type === 'hair_set_mode') {
      const { setWashMode } = await import('../../features/haircare/actions.ts');
      await setWashMode(a.mode);
      done++;
    } else if (a.type === 'hair_set_heat') {
      const { setHeat } = await import('../../features/haircare/actions.ts');
      await setHeat(a.on);
      done++;
    } else if (a.type === 'hair_log_wash') {
      const { logWash } = await import('../../features/haircare/actions.ts');
      await logWash(a.date);
      done++;
    } else if (a.type === 'teeth_set_steps') {
      const { saveRoutine } = await import('../../features/teeth/actions.ts');
      await saveRoutine(a.slot, a.steps);
      done++;
    } else if (a.type === 'teeth_log_slot') {
      const svc = logService('teethLog');
      const at = new Date().toISOString();
      await svc.create({ id: `tick:${at}:brush`, kind: 'tick', date: a.date, at, step: 'brush', slot: a.slot } as never);
      done++;
    } else if (a.type === 'fitness_add_steps') {
      const { addSteps } = await import('../../features/fitness/actions.ts');
      await addSteps(a.steps, a.date);
      done++;
    } else if (a.type === 'fitness_move_routine') {
      const { scheduleRoutine } = await import('../../features/fitness/actions.ts');
      const routines = await logService('routines').list();
      const target = routines.find((r) => r.kind === 'workout' && !r.deletedAt && r.name.toLowerCase().includes(a.routineName.toLowerCase()));
      if (target) {
        await scheduleRoutine(target, { defaultTime: target.defaultTime, defaultRepeat: { kind: 'weekdays', days: a.weekdays } });
        done++;
      }
    }
  }

  return done;
}
