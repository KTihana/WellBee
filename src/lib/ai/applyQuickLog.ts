import type { DateKey, FoodNutrients, SupplementStackItem } from '../db/entities.ts';
import { logService } from '../log';
import { dayKey, timeKey } from '../../features/water/water.ts';
import { moodStamp } from '../../features/calendar/moodDay.ts';
import { moodColour } from '../../features/today/scales.ts';
import { setGroup } from '../../features/supplements/actions.ts';
import { addSteps, saveWeight, setSteps } from '../../features/fitness/actions.ts';
import { ensureItem, ITEM_ID } from '../../features/skincare/actions.ts';
import { nightsOf } from '../sleep.ts';
import type { QuickLogItem } from './quickLog.ts';

/**
 * Applies the selected Quick Log items to WellBee's real IndexedDB stores.
 * Returns the number of items written.
 */
export async function applyQuickLogItems(items: QuickLogItem[], date: DateKey): Promise<number> {
  if (!items.length) return 0;
  let saved = 0;
  const now = new Date();
  const today = dayKey(now);
  const time = timeKey(now);

  // 1. Foods
  const foods = items.filter((it): it is Extract<QuickLogItem, { kind: 'food' }> => it.kind === 'food');
  if (foods.length) {
    const svc = logService('foodLog');
    for (const f of foods) {
      const nutrients: FoodNutrients = {
        ...(f.nutrients ?? {}),
        kcal: f.kcal,
        ...(f.protein != null ? { protein: f.protein } : {}),
        ...(f.carbs != null ? { carbs: f.carbs } : {}),
        ...(f.fat != null ? { fat: f.fat } : {}),
      };
      await svc.create({
        date,
        time,
        meal: f.meal,
        foodRef: { kind: 'custom' },
        name: f.name,
        grams: f.grams,
        nutrients,
        kcal: f.kcal,
        source: 'manual',
      });
      saved++;
    }
  }

  // 2. Water
  const waters = items.filter((it): it is Extract<QuickLogItem, { kind: 'water' }> => it.kind === 'water');
  if (waters.length) {
    const totalMl = waters.reduce((s, w) => s + w.ml, 0);
    if (totalMl > 0) {
      await logService('waterLog').create({ date, time, ml: totalMl });
      saved += waters.length;
    }
  }

  // 3. Supplements
  const supps = items.filter((it): it is Extract<QuickLogItem, { kind: 'supplement' }> => it.kind === 'supplement');
  if (supps.length) {
    const allIds = Array.from(new Set(supps.flatMap((s) => s.supplementIds)));
    if (allIds.length) {
      const stack = (await logService('supplements').list()).filter(
        (s): s is SupplementStackItem => !s.stoppedOn && !s.ranOutAt && allIds.includes(s.id),
      );
      if (stack.length) {
        await setGroup('Quick log', stack, date, true);
        saved += supps.length;
      }
    }
  }

  // 4. Mood
  const moodItem = items.find((it): it is Extract<QuickLogItem, { kind: 'mood' }> => it.kind === 'mood');
  if (moodItem) {
    const moodSvc = logService('moodLog');
    const existing = await moodSvc.list(date);
    const stamp = moodStamp(date, today, time, existing);
    if (stamp) {
      await moodSvc.create({
        ...stamp,
        mood: moodItem.mood,
        colour: moodColour(moodItem.mood),
        ...(moodItem.stressLevel ? { stressLevel: moodItem.stressLevel } : {}),
        tags: [],
      });
      saved++;
    }
  }

  // 5. Steps
  const stepsItem = items.find((it): it is Extract<QuickLogItem, { kind: 'steps' }> => it.kind === 'steps');
  if (stepsItem) {
    if (stepsItem.mode === 'add') await addSteps(stepsItem.steps, date);
    else await setSteps(stepsItem.steps, date);
    saved++;
  }

  // 6. Weight
  const weightItem = items.find((it): it is Extract<QuickLogItem, { kind: 'weight' }> => it.kind === 'weight');
  if (weightItem) {
    await saveWeight(weightItem.weightKg, date);
    saved++;
  }

  // 7. Skincare (am/pm routine tick)
  const skinItems = items.filter((it): it is Extract<QuickLogItem, { kind: 'skincare' }> => it.kind === 'skincare');
  if (skinItems.length) {
    const doneSvc = logService('calendarCompletions');
    const dayRows = await doneSvc.list(date);
    for (const sk of skinItems) {
      await ensureItem(sk.when);
      const itemId = ITEM_ID[sk.when];
      const already = dayRows.find((r) => r.itemId === itemId && r.status === 'done');
      if (!already) {
        await doneSvc.create({ itemId, date, status: 'done', completedAt: new Date().toISOString() });
      }
      saved++;
    }
  }

  // 8. Teeth (morning/evening brush tick)
  const teethItems = items.filter((it): it is Extract<QuickLogItem, { kind: 'teeth' }> => it.kind === 'teeth');
  if (teethItems.length) {
    const teethSvc = logService('teethLog');
    const dayRows = await teethSvc.list(date);
    for (const th of teethItems) {
      const slot = th.slot === 'morning' ? 'am' : 'pm';
      const already = dayRows.some((r) => r.kind === 'tick' && r.slot === slot && r.step === 'brush');
      if (!already) {
        const at = date === today ? new Date().toISOString() : new Date(`${date}T12:00:00`).toISOString();
        await teethSvc.create({
          id: `tick:${at}:${Math.random().toString(36).slice(2, 6)}`,
          kind: 'tick',
          date,
          at,
          step: 'brush',
          slot,
        } as never);
      }
      saved++;
    }
  }

  // 9. Sleep
  const sleepItem = items.find((it): it is Extract<QuickLogItem, { kind: 'sleep' }> => it.kind === 'sleep');
  if (sleepItem) {
    const sleepSvc = logService('sleepLog');
    const existing = await sleepSvc.list(date);
    const night = nightsOf(existing)[0];
    const durationMin = sleepItem.hours != null ? Math.round(sleepItem.hours * 60) : undefined;
    if (night) {
      await sleepSvc.update(night.id, {
        quality: sleepItem.quality,
        ...(durationMin != null ? { durationMin } : {}),
      });
    } else {
      await sleepSvc.create({
        date,
        quality: sleepItem.quality,
        ...(durationMin != null ? { durationMin } : {}),
      });
    }
    saved++;
  }

  return saved;
}
