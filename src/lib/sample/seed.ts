/**
 * Sample data: about 6 months of made-up, internally consistent data for one person (vegetarian, 168 cm, 61 kg), written into the
 * SEPARATE sample database (see mode.ts) so the app and the doctor report can be shown with everything filled in. Deterministic (seeded RNG).
 * One function per area; an area whose store does not exist yet is simply not seeded (see `SKIPPED`).
 */
import { seedMindCare } from './seedMind.ts';
import type { CalendarItem, DateKey } from '../db/entities.ts';
import { deleteDatabase } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { DEFAULT_PROFILE } from '../profile.ts';
import { addDays } from '../recurrence.ts';
import { nextSite, EFFECTS } from '../peptides.ts';
import type { StartWhen } from '../approxDate.ts';
import type { InjectionSite } from '../db/peptide-entities.ts';
import { seedTeeth } from './seedTeeth.ts';
import { buildScreening } from '../mind/screening.ts';

export const SAMPLE_DAYS = 180;
/** Areas the app has no store for yet (trackers still to come); the seeder leaves them out. */
export const SKIPPED = ['DNA (the existing demo DNA is separate)'] as const;

/** mulberry32: small deterministic RNG. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)), pick: <T>(l: readonly T[]): T => l[Math.floor(next() * l.length)], chance: (p: number) => next() < p, around: (m: number, sd: number) => m + (next() + next() + next() - 1.5) * sd * 1.15 };
}
type R = ReturnType<typeof rng>;
export interface Ctx { lang: 'en' | 'hr'; /** free-text sample values in the app language */ L: (en: string, hr: string) => string; r: R; today: DateKey; days: DateKey[]; periodStarts: DateKey[]; coldDays: Set<DateKey>; lateCaffeine: Set<DateKey> }
const dow = (d: DateKey) => (new Date(`${d}T12:00:00`).getDay() + 6) % 7; // 0 = Monday
const t2 = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function makeCtx(today: DateKey, seed = 20261113, lang: 'en' | 'hr' = 'en'): Ctx {
  const r = rng(seed), days = Array.from({ length: SAMPLE_DAYS }, (_, i) => addDays(today, i - SAMPLE_DAYS + 1));
  const periodStarts: DateKey[] = []; let d = addDays(today, -SAMPLE_DAYS + 9);
  while (d <= today) { periodStarts.push(d); d = addDays(d, r.int(28, 31)); }
  const coldDays = new Set<DateKey>(Array.from({ length: 6 }, (_, i) => addDays(today, -57 + i)));
  return { lang, L: (en, hr) => (lang === 'hr' ? hr : en), r, today, days, periodStarts, coldDays, lateCaffeine: new Set(days.filter(() => r.chance(0.22))) };
}
const cycleDay = (c: Ctx, d: DateKey): number => { const s = [...c.periodStarts].reverse().find((x) => x <= d); return s ? Math.round((Date.parse(d) - Date.parse(s)) / 864e5) + 1 : 15; };

export async function seedProfile(c: Ctx) {
  await repos.profile.setMain({ ...DEFAULT_PROFILE, goals: ['sleep', 'skin', 'energy'], heightCm: 168, weightKg: 61, birthDate: '1992-04-14', skinType: 'combination', skinConcerns: ['acne', 'dullness'], allergies: [c.L('Peanuts', 'Kikiriki'), c.L('Penicillin', 'Penicilin')], dislikes: [c.L('Mushrooms', 'Gljive')], trainingDays: 3, sessionMinutes: 45, cycleLengthDays: 29, lastPeriodStart: c.periodStarts[c.periodStarts.length - 1], setupDoneAt: new Date().toISOString() } as never);
}

/** en, hr, grams, kcal, protein g, iron mg, carbs g, fat g, fibre g (sample only: the macros roughly add up to the kcal) */
const FOODS: [string, string, number, number, number, number, number, number, number][] = [
  ['Oatmeal with milk and berries', 'Zobena kaša s mlijekom i bobičastim voćem', 300, 340, 13, 2.4, 50, 9, 7], ['Greek yoghurt with honey', 'Grčki jogurt s medom', 200, 210, 17, 0.1, 22, 5, 0], ['Scrambled eggs on toast', 'Kajgana na tostu', 220, 380, 22, 2.6, 28, 20, 2], ['Lentil soup', 'Juha od leće', 350, 290, 18, 4.8, 40, 6, 14],
  ['Chickpea salad', 'Salata od slanutka', 300, 410, 16, 4.2, 42, 20, 11], ['Spinach and cheese burek', 'Burek sa špinatom i sirom', 220, 520, 17, 2.9, 45, 30, 3], ['Pasta with tomato and mozzarella', 'Tjestenina s rajčicom i mozzarellom', 380, 640, 24, 2.4, 85, 22, 6], ['Tofu stir-fry with rice', 'Tofu s povrćem i rižom', 400, 560, 25, 4.1, 70, 18, 6],
  ['Cottage cheese with cucumber', 'Svježi sir s krastavcem', 220, 190, 24, 0.4, 8, 6, 1], ['Vegetable omelette', 'Omlet s povrćem', 240, 330, 21, 2.2, 9, 24, 3], ['Apple and almonds', 'Jabuka i bademi', 180, 210, 5, 1.1, 24, 11, 6], ['Bean stew (grah)', 'Grah varivo', 380, 430, 22, 5.3, 55, 12, 16],
];
export async function seedFood(c: Ctx) {
  for (const d of c.days) {
    const n = c.r.chance(0.08) ? 0 : c.r.int(3, 4);
    for (let i = 0; i < n; i++) {
      const [nameEn, nameHr, grams, kcal, protein, fe, carbs, fat, fibre] = c.r.pick(FOODS), name = c.L(nameEn, nameHr), k = Math.round(kcal * c.r.around(1, 0.12));
      await repos.foodLog.put({ date: d, time: [t2(8, 10), t2(13, 0), t2(19, 15), t2(16, 30)][i], meal: (['breakfast', 'lunch', 'dinner', 'snack'] as const)[i], name, grams, nutrients: { kcal: k, protein, carbs, fat, fibre, fe }, kcal: k, source: 'manual' } as never);
    }
    for (let i = 0; i < c.r.int(4, 7); i++) await repos.waterLog.put({ date: d, time: t2(8 + i * 2, c.r.int(0, 50)), ml: c.r.pick([250, 330, 400, 500]) } as never);
  }
}

export async function seedSleep(c: Ctx) {
  const dreams = [c.L('I was walking through my old school and could not find my classroom.', 'Hodala sam kroz staru školu i nisam mogla pronaći svoj razred.'), c.L('Flying over the sea at sunset, very calm.', 'Letjela sam iznad mora u zalazak sunca, vrlo mirno.'), c.L('Missed a train and my phone had no battery.', 'Propustila sam vlak, a mobitel je bio prazan.'), c.L('A long dinner with people I have not seen in years.', 'Duga večera s ljudima koje godinama nisam vidjela.')];
  for (const d of c.days) {
    const prev = addDays(d, -1), late = c.lateCaffeine.has(prev), cold = c.coldDays.has(d), period = cycleDay(c, d) <= 2;
    let min = c.r.around(7.3 * 60, 38) - (late ? 35 : 0) - (period ? 12 : 0) - (dow(prev) >= 4 ? 20 : 0) + (cold ? 50 : 0);
    min = Math.max(300, Math.min(580, Math.round(min)));
    const bedMin = (23 * 60 + c.r.int(-45, 50) + (late ? 25 : 0) + 1440) % 1440, wake = (bedMin + min) % 1440;
    await repos.sleepLog.put({ date: d, bedTime: t2(Math.floor(bedMin / 60), bedMin % 60), wakeTime: t2(Math.floor(wake / 60), wake % 60), durationMin: min, quality: min > 440 ? 5 : min > 400 ? 4 : min > 360 ? 3 : 2, awakenings: c.r.int(0, late ? 3 : 1), caffeineLastTime: late ? '17:30' : undefined, rested: min >= 400, kind: 'night' } as never);
    if (c.r.chance(0.3)) await repos.dreams.put({ date: d, text: c.r.pick(dreams), lucid: c.r.chance(0.08), tags: [], mood: c.r.pick(['calm', 'odd']) } as never);
  }
}

const MOODS: Record<string, string> = { great: '#f4c95d', good: '#9bd3ae', okay: '#b8c4d6', low: '#9aa5d8', rough: '#d88fa0' };
export async function seedMood(c: Ctx) {
  for (const d of c.days) {
    const cd = cycleDay(c, d), pms = cd >= 25 || cd <= 2, cold = c.coldDays.has(d);
    const score = c.r.around(3.6, 0.9) - (pms ? 0.7 : 0) - (cold ? 0.8 : 0), mood = score > 4.3 ? 'great' : score > 3.4 ? 'good' : score > 2.5 ? 'okay' : score > 1.8 ? 'low' : 'rough';
    const stress = Math.max(1, Math.min(5, Math.round(c.r.around(2.4, 0.9) + (dow(d) < 4 ? 0.4 : -0.3) + (pms ? 0.4 : 0))));
    await repos.moodLog.put({ date: d, time: '20:30', mood, colour: MOODS[mood], energy: Math.max(1, Math.min(5, Math.round(score))), stressLevel: stress, tags: [] } as never);
  }
}

const EX = [['Barbell back squat', 40], ['Dumbbell Romanian deadlift', 17.5], ['Dumbbell bench press', 12], ['One-arm dumbbell row', 14], ['Hip thrust', 50], ['Plank', 0]] as const;
export async function seedFitness(c: Ctx) {
  const item = await repos.calendarItems.put({ id: 'sample-strength', title: c.L('Strength', 'Trening snage'), type: 'workout', recurrence: { kind: 'weekdays', startDate: c.days[0], days: [1, 3, 6] } } as unknown as CalendarItem as never);
  for (const d of c.days) {
    await repos.activityLog.put({ date: d, steps: Math.round(c.r.around(dow(d) >= 5 ? 6800 : 8600, 2100)), source: 'manual' } as never);
    if (![0, 2, 5].includes(dow(d))) continue;
    if (c.r.chance(0.18)) { await repos.calendarCompletions.put({ itemId: item.id, date: d, status: 'skipped' } as never); continue; }
    const progress = 1 + (c.days.indexOf(d) / c.days.length) * 0.35;
    const w = await repos.workouts.put({ date: d, startTime: '18:00', durationMin: c.r.int(38, 52), kind: 'strength', title: c.L('Strength', 'Trening snage'), itemId: item.id, exercises: EX.slice(0, 5).map(([name, kg]) => ({ name, sets: [0, 1, 2].map((i) => ({ reps: name === 'Plank' ? 0 : 10 - i, ...(kg ? { weightKg: Math.round((kg * progress) / 2.5) * 2.5 } : {}), done: !(i === 2 && c.r.chance(0.15)) })) })) } as never);
    await repos.calendarCompletions.put({ itemId: item.id, date: d, status: 'done', linkedLogId: w.id } as never);
  }
}

export async function seedBody(c: Ctx) {
  for (const [i, d] of c.days.entries()) {
    if (dow(d) !== 0 && i !== 0) continue;
    const kg = r1(63.2 - (i / c.days.length) * 2.1 + c.r.around(0, 0.35));
    const rec = await repos.bodyLog.put({ date: d, weightKg: kg, source: 'manual', ...(dow(d) === 0 && c.r.chance(0.3) ? { waistCm: r1(c.r.around(74 - i / 90, 0.8)), hipsCm: r1(c.r.around(97, 0.8)) } : {}) } as never);
    if (c.r.chance(0.12)) await repos.bodyLog.put({ ...rec, weightKg: r1(kg + c.r.around(0.4, 0.3)) } as never); // a second reading the same day (kept in the change history)
  }
}

export async function seedCycle(c: Ctx) {
  for (const s of c.periodStarts) {
    const len = c.r.int(4, 6);
    await repos.periods.put({ start: s, end: addDays(s, len - 1) } as never);
    for (let i = 0; i < len; i++) {
      const d = addDays(s, i); if (d > c.today) break;
      const flow = ([3, 3, 2, 2, 1, 1] as const)[Math.min(i, 5)];
      await repos.cycleDays.put({ date: d, flow, flowColour: i === 0 ? 'bright' : i < 3 ? 'dark' : 'brown', cramps: (i === 0 ? c.r.int(2, 3) : i === 1 ? c.r.int(1, 3) : c.r.int(0, 1)) as 0 | 1 | 2 | 3, symptoms: i < 2 ? ['cramps', ...(c.r.chance(0.5) ? ['headache'] : []), ...(c.r.chance(0.4) ? ['low-energy'] : [])] : c.r.chance(0.3) ? ['bloating'] : [] } as never);
    }
    for (let i = 11; i <= 15; i++) { const d = addDays(s, i); if (d > c.today) break; await repos.cycleDays.put({ date: d, symptoms: [], basalTempC: r1(36.3 + (i >= 14 ? 0.25 : 0) + c.r.around(0, 0.05)), ...(i === 13 ? { ovulationTest: 'pos' as const } : i === 11 ? { ovulationTest: 'neg' as const } : {}) } as never); }
    for (let i = 24; i <= 27; i++) { const d = addDays(s, i); if (d > c.today) break; await repos.cycleDays.put({ date: d, symptoms: c.r.chance(0.7) ? ['bloating', 'tender-breasts'] : ['mood-swings'] } as never); }
  }
}

export async function seedSupplements(c: Ctx) {
  const items = [
    { name: 'Vitamin D3', dose: 2000, doseUnit: c.L('IU', 'IJ'), startedOn: c.days[0], stoppedOn: undefined as string | undefined },
    { name: c.L('Iron', 'Željezo'), dose: 28, doseUnit: 'mg', startedOn: addDays(c.today, -120), stoppedOn: undefined },
    { name: c.L('Magnesium', 'Magnezij'), dose: 300, doseUnit: 'mg', startedOn: c.days[0], stoppedOn: addDays(c.today, -45) },
    { name: 'Vitamin B12', dose: 500, doseUnit: c.L('mcg', 'µg'), startedOn: c.days[0], stoppedOn: undefined },
  ];
  for (const it of items) {
    const s = await repos.supplements.put({ ...it, schedule: { kind: 'everyNDays', startDate: it.startedOn, interval: 1 }, timesOfDay: ['morning'], ownedOn: it.startedOn, basis: 'doctor', inventoryItemId: `sample-stock-${it.name}` } as never);
    if (it.dose === 28) await repos.supplements.put({ ...s, dose: 14 } as never); // a dose change, logged in the history
    for (const d of c.days) if (d >= it.startedOn && (!it.stoppedOn || d <= it.stoppedOn) && c.r.chance(0.84)) await repos.calendarCompletions.put({ itemId: s.id, date: d, status: 'done' } as never);
  }
  // one product taken twice a day: a morning and an evening record (the report shows it as one row)
  for (const slot of ['morning', 'evening'] as const) {
    const s = await repos.supplements.put({ name: 'Omega-3', groupKey: 'sample-omega3', dose: 2, doseUnit: c.L('capsules', 'kapsule'), startedOn: c.days[0], schedule: { kind: 'everyNDays', startDate: c.days[0], interval: 1 }, timesOfDay: [slot], ownedOn: c.days[0], basis: 'self' } as never);
    for (const d of c.days) if (c.r.chance(0.8)) await repos.calendarCompletions.put({ itemId: s.id, date: d, status: 'done' } as never);
  }
}

export async function seedCare(c: Ctx) {
  for (const [id, title] of [['skin-am', c.L('Skin, morning', 'Koža, jutro')], ['skin-pm', c.L('Skin, evening', 'Koža, večer')], ['hair-care', c.L('Hair care', 'Njega kose')]] as const) await repos.calendarItems.put({ id, title, type: id === 'hair-care' ? 'haircare' : 'skincare', recurrence: { kind: 'everyNDays', startDate: c.days[0], interval: 1 } } as never);
  const prods = [[c.L('Gentle cleanser', 'Nježni gel za čišćenje'), 'cleanser'], [c.L('Azelaic acid 10%', 'Azelaična kiselina 10%'), 'azelaic'], [c.L('Niacinamide serum', 'Serum s niacinamidom'), 'niacinamide'], [c.L('Moisturiser', 'Hidratantna krema'), 'moisturiser'], [c.L('SPF 50', 'Zaštita od sunca SPF 50'), 'spf']] as const;
  const yr = Number(c.today.slice(0, 4));
  const rough: Record<string, StartWhen> = { cleanser: { kind: 'long' }, moisturiser: { kind: 'year', y: 2021 }, niacinamide: { kind: 'month', y: yr - 1, m: 8 } }; // long-term products: "for years", "2021", "August last year"
  for (const [name, type] of prods) { const sw = rough[type]; await repos.skinShelf.put({ name, type, ...(sw ? { startWhen: sw } : { openedOn: addDays(c.today, type === 'azelaic' ? -100 : -60) }) } as never); } // azelaic acid is a skin product (its own report section), not a medicine
  await repos.hairShelf.put({ name: c.L('Gentle shampoo', 'Nježni šampon'), type: 'shampoo', startWhen: { kind: 'ago', years: 3 } } as never); await repos.hairShelf.put({ name: c.L('Repair mask', 'Maska za obnovu'), type: 'mask', openedOn: addDays(c.today, -48) } as never);
  await repos.hairLog.put({ id: 'settings', kind: 'settings', every: 3, anchor: c.days[2], hairType: 'wavy', heat: false } as never);
  for (const [i, d] of c.days.entries()) {
    if (c.r.chance(0.88)) await repos.calendarCompletions.put({ itemId: 'skin-am', date: d, status: 'done' } as never);
    if (c.r.chance(0.8)) await repos.calendarCompletions.put({ itemId: 'skin-pm', date: d, status: 'done' } as never);
    if (i % 3 === 2) await repos.calendarCompletions.put({ itemId: 'hair-care', date: d, status: 'done' } as never);
  }
  for (const off of [-150, -105, -62, -21]) await repos.skinLog.put({ id: `treatment:sample${-off}`, kind: 'treatment', treatment: 'microneedling', date: addDays(c.today, off), depth: 0.5, setting: 'home', weeks: 4, redness: { '1': 'mild' } } as never);
  for (const off of [-120, -60]) await repos.hairLog.put({ id: `needling:sample${-off}`, kind: 'needling', date: addDays(c.today, off), depth: 1, setting: 'home', weeks: 6 } as never);
}

/** Teeth & gums: shelf and six months of ticks with bleeding answers (src/lib/sample/seedTeeth.ts). */
export async function seedTeethArea(c: Ctx) { await seedTeeth(c.r, repos, { today: c.today, L: c.L }); }

export async function seedHealth(c: Ctx) {
  for (const [i, d] of c.days.entries()) {
    if (dow(d) === 2 && c.r.chance(0.8)) await repos.homeReadings.put({ date: d, time: '07:40', kind: 'bp', sys: Math.round(c.r.around(114, 7)), dia: Math.round(c.r.around(72, 5)), pulse: Math.round(c.r.around(66, 5)) } as never);
    if (dow(d) === 5 && c.r.chance(0.8)) await repos.homeReadings.put({ date: d, time: '07:20', kind: 'glucose', mmol: r1(c.r.around(4.9, 0.4)), context: 'fasting' } as never);
    if (i % 30 === 4) await repos.homeReadings.put({ date: d, time: '07:30', kind: 'pulse', value: Math.round(c.r.around(62, 4)) } as never);
    if (c.coldDays.has(d)) await repos.homeReadings.put({ date: d, time: '19:00', kind: 'temp', value: r1(i % 2 ? 38.4 : 37.6 + c.r.around(0, 0.3)) } as never);
  }
  const lab = (off: number, vals: Record<string, [number, string]>) => repos.labs.put({ date: addDays(c.today, off), lab: c.L('Sample clinic', 'Poliklinika (uzorak)'), fasting: true, results: Object.entries(vals).map(([analyte, [value, unit]]) => ({ analyte, value, unit })), attachmentPhotoIds: [] } as never);
  await lab(-170, { ferritin: [9, 'µg/L'], vitamin_d: [38, 'nmol/L'], tsh: [2.1, 'mIU/L'], hba1c: [5.2, '%'], cholesterol: [4.6, 'mmol/L'], ldl: [2.5, 'mmol/L'], hdl: [1.6, 'mmol/L'], triglycerides: [0.9, 'mmol/L'], hemoglobin: [118, 'g/L'] });
  await lab(-90, { ferritin: [18, 'µg/L'], vitamin_d: [61, 'nmol/L'], tsh: [2.4, 'mIU/L'], b12: [310, 'pmol/L'], hemoglobin: [126, 'g/L'], crp: [1.2, 'mg/L'] });
  await lab(-12, { ferritin: [34, 'µg/L'], vitamin_d: [78, 'nmol/L'], tsh: [1.9, 'mIU/L'], hba1c: [5.3, '%'], cholesterol: [4.4, 'mmol/L'], ldl: [2.3, 'mmol/L'], hdl: [1.7, 'mmol/L'], triglycerides: [0.8, 'mmol/L'], hemoglobin: [132, 'g/L'], glucose: [4.8, 'mmol/L'] });
  await repos.checkups.put({ title: c.L('Gynaecologist', 'Ginekolog'), specialty: 'gynecology', lastDate: addDays(c.today, -75), everyMonths: 12, nextDue: addDays(c.today, 290), result: c.L('Normal findings, Pap smear negative.', 'Uredan nalaz, Papa test negativan.') } as never);
  await repos.checkups.put({ title: c.L('Dentist', 'Stomatolog'), specialty: 'dentist', lastDate: addDays(c.today, -140), everyMonths: 6, nextDue: addDays(c.today, 40), result: c.L('One small filling (lower left).', 'Jedan manji ispun (dolje lijevo).') } as never);
  await repos.checkups.put({ title: c.L('Dermatologist', 'Dermatolog'), specialty: 'dermatology', lastDate: addDays(c.today, -100), everyMonths: 6, nextDue: addDays(c.today, 80), result: c.L('Mild hormonal acne, azelaic acid advised.', 'Blaga hormonska akne, preporučena azelaična kiselina.') } as never);
  await repos.treatments.put({ name: c.L('Amoxicillin', 'Amoksicilin'), kind: 'medication', dose: c.L('500 mg 3x daily', '500 mg 3 puta na dan'), prescriber: c.L('GP', 'Liječnik obiteljske medicine'), startedOn: addDays(c.today, -56), endedOn: addDays(c.today, -50), note: c.L('Throat infection', 'Upala grla') } as never);
}

export async function seedLife(c: Ctx) {
  for (const d of c.days) {
    const cd = cycleDay(c, d);
    if (c.lateCaffeine.has(d)) await repos.habitLog.put({ date: d, time: '17:30', kind: 'caffeine', category: 'general', sub: 'coffee' } as never);
    if (c.r.chance(0.8)) await repos.habitLog.put({ date: d, time: '09:00', kind: 'caffeine', category: 'general', sub: 'coffee' } as never);
    if (dow(d) >= 4 && c.r.chance(0.55)) await repos.habitLog.put({ date: d, time: '21:00', kind: 'alcohol', category: 'private', count: c.r.int(1, 3) } as never);
    if (c.r.chance(0.025)) await repos.habitLog.put({ date: d, time: '22:00', kind: 'cannabis', category: 'private', sub: 'smoke', amount: 'little' } as never);
    if (cd <= 2 && c.r.chance(0.8)) await repos.habitLog.put({ date: d, time: '08:30', kind: 'painkiller', category: 'otc', sub: 'ibuprofen', dose: '400 mg' } as never);
    if (c.coldDays.has(d)) { await repos.habitLog.put({ date: d, time: '12:00', kind: 'tag', category: 'general', sub: 'sick' } as never); await repos.habitLog.put({ date: d, time: '13:00', kind: 'painkiller', category: 'otc', sub: 'paracetamol', dose: '500 mg' } as never); }
    if (c.r.chance(0.2)) await repos.habitLog.put({ date: d, time: '23:30', kind: 'screens', category: 'general' } as never);
  }
  const entries = [c.L('Long day, but the walk helped.', 'Dugačak dan, ali šetnja je pomogla.'), c.L('Felt overwhelmed at work. Writing it down helps.', 'Na poslu sam se osjećala preopterećeno. Pomaže mi zapisati to.'), c.L('Good talk with mum. Feeling lighter.', 'Dobar razgovor s mamom. Osjećam se lakše.'), c.L('Slept badly, snappy all day.', 'Loše sam spavala, cijeli dan sam bila razdražljiva.'), c.L('Proud that I kept to my routine this week.', 'Ponosna sam što sam ovaj tjedan održala svoju rutinu.')];
  for (const [i, d] of c.days.entries()) if (i % 9 === 3) await repos.ventLog.put({ date: d, time: '22:10', text: c.r.pick(entries), mood: c.r.pick(['okay', 'good', 'low']) } as never);
  for (const off of [-150, -120, -90, -60, -30, -3]) await repos.screenings.put(buildScreening(addDays(c.today, off), [c.r.int(0, 1), c.r.int(0, 1)] as never, [c.r.int(0, 2), c.r.int(0, 1)] as never) as never);
  await repos.goals.put({ kind: 'weight', target: 60, start: 63.2, milestones: [{ id: 'm1', value: 62, doneOn: addDays(c.today, -80) }, { id: 'm2', value: 61, doneOn: addDays(c.today, -20) }, { id: 'm3', value: 60 }] } as never);
  await repos.goals.put({ kind: 'steps', target: 9000, start: 7000, milestones: [{ id: 's1', value: 8000, doneOn: addDays(c.today, -40) }, { id: 's2', value: 9000 }] } as never);
  const ex = await repos.experiments.put({ kind: 'experiment', preset: 'magnesium', startDate: addDays(c.today, -75), weeks: 4, watch: ['sleep'] } as never);
  for (let i = 0; i < 28; i++) if (c.r.chance(0.8)) await repos.experiments.put({ id: `tick:${ex.id}:${addDays(c.today, -75 + i)}`, kind: 'tick', expId: ex.id, date: addDays(c.today, -75 + i) } as never);
}

/** Meditation (about 3 times a week, 5 to 20 min, mixed types) and cold showers (about every other morning, 30 s to 2 min), each with a done item in the Calendar. */
export async function seedPractice(c: Ctx) {
  const types = ['breath', 'bodyScan', 'guided', 'silent', 'metta', 'noting'];
  const calendar = (id: string, kind: 'meditation' | 'cold', d: DateKey, time: string, sec: number) => repos.calendarItems.put({ title: `${c.L(kind === 'cold' ? 'Cold shower' : 'Meditation', kind === 'cold' ? 'Hladni tuš' : 'Meditacija')} · ${sec >= 60 ? Math.round(sec / 60) + (c.lang === 'hr' ? ' min' : ' min') : sec + ' s'}`, type: 'custom', time, durationMin: Math.max(1, Math.round(sec / 60)), recurrence: { kind: 'once', startDate: d }, status: 'done', sessionId: id } as never);
  for (const [i, d] of c.days.entries()) {
    if (dow(d) % 2 === 0 && c.r.chance(0.75) && i > 20) { const sec = c.r.pick([300, 600, 600, 900, 1200]), time = t2(7, c.r.int(0, 40)); const rec = await repos.practiceLog.put({ kind: 'meditation', date: d, time, seconds: sec, plannedSec: sec, type: c.r.pick(types), source: c.r.chance(0.8) ? 'timer' : 'manual' } as never); await calendar(rec.id, 'meditation', d, time, sec); }
    if (i > 60 && c.r.chance(0.45)) { const sec = c.r.pick([30, 60, 60, 90, 120]), time = t2(7, c.r.int(40, 59)); const rec = await repos.practiceLog.put({ kind: 'cold', date: d, time, seconds: sec, plannedSec: sec, type: 'shower', source: 'timer' } as never); await calendar(rec.id, 'cold', d, time, sec); }
  }
  for (const [kind, n] of [['meditation', 3], ['cold', 3]] as const) await repos.kv.put({ id: `pref:practiceGoal:${kind}`, value: String(n) } as never);
}

/** Symptom diary, sick days, bowel movements, medical history and visit prep (the doctor trackers). */
export async function seedTrackers(c: Ctx) {
  for (const [i, d] of c.days.entries()) {
    const cd = cycleDay(c, d);
    if (cd <= 2 && c.r.chance(0.8)) await repos.healthLog.put({ kind: 'symptom', date: d, time: '08:00', symptom: 'cramps', severity: c.r.int(4, 7), areas: ['belly'], duration: 'hours', triggers: ['period'] } as never);
    if (c.r.chance(0.07)) await repos.healthLog.put({ kind: 'symptom', date: d, time: t2(c.r.int(9, 18), c.r.int(0, 59)), symptom: 'headache', severity: c.r.int(3, 7), areas: ['head'], duration: c.r.pick(['hours', 'day'] as const), triggers: c.r.chance(0.5) ? ['stress'] : ['poorSleep'] } as never);
    if (i % 41 === 10) await repos.healthLog.put({ kind: 'symptom', date: d, time: '14:00', symptom: 'fatigue', severity: c.r.int(3, 6), duration: 'day' } as never);
    // bowel movements: usually once a day, sometimes twice or none; a few days are simply not logged (unknown, not zero)
    if (c.r.chance(0.12)) continue;
    const n = c.r.pick([0, 1, 1, 1, 1, 2, 2]);
    if (n === 0) { await repos.healthLog.put({ kind: 'stoolNone', date: d, time: '21:00' } as never); continue; }
    for (let k = 0; k < n; k++) await repos.healthLog.put({ kind: 'stool', date: d, time: k ? '18:30' : t2(7, c.r.int(0, 59)), bristol: c.r.pick([3, 4, 4, 4, 5]), ...(c.r.chance(0.04) ? { urgency: true } : {}) } as never);
    if (c.r.chance(0.08)) await repos.healthLog.put({ kind: 'bloating', date: d, time: '20:00' } as never);
  }
  const cold = [...c.coldDays].sort();
  const temps = (await repos.homeReadings.all()).filter((r) => r.kind === 'temp').sort((a, b) => a.date.localeCompare(b.date));
  if (cold.length) await repos.healthLog.put({ kind: 'illness', date: cold[0], time: '09:00', end: cold[cold.length - 1], type: 'cold', ...(temps[0] ? { readingId: temps[0].id } : {}) } as never);
  await repos.healthLog.put({ kind: 'illness', date: addDays(c.today, -140), time: '09:00', end: addDays(c.today, -137), type: 'stomach' } as never);
  await repos.medicalHistory.put({ kind: 'diagnosis', name: c.L('Mild hormonal acne', 'Blaga hormonalna akna'), when: '2022' } as never);
  await repos.medicalHistory.put({ kind: 'surgery', name: c.L('Wisdom tooth removal', 'Vađenje zuba mudrosti'), when: '2019' } as never);
  await repos.medicalHistory.put({ kind: 'allergy', name: c.L('Penicillin', 'Penicilin'), reaction: 'rash', severity: 'moderate' } as never);
  await repos.medicalHistory.put({ kind: 'allergy', name: c.L('Peanuts', 'Kikiriki'), reaction: 'hives', severity: 'mild' } as never);
  await repos.medicalHistory.put({ kind: 'vaccine', name: 'tetanus', when: '2021-05-04' } as never);
  await repos.medicalHistory.put({ kind: 'vaccine', name: 'tickBorne', when: '2024-04-12' } as never);
  await repos.medicalHistory.put({ kind: 'family', relative: 'mother', name: c.L('Hypothyroidism', 'Hipotireoza') } as never);
  await repos.medicalHistory.put({ kind: 'family', relative: 'father', name: c.L('High blood pressure', 'Visok krvni tlak') } as never);
  await repos.visitPrep.put({ kind: 'question', text: c.L('Is my ferritin now in a good range?', 'Je li moj feritin sada u dobrom rasponu?'), date: addDays(c.today, -3) } as never);
  await repos.visitPrep.put({ kind: 'question', text: c.L('Should I keep taking iron over the summer?', 'Trebam li nastaviti uzimati željezo preko ljeta?'), date: addDays(c.today, -2) } as never);
  await repos.visitPrep.put({ kind: 'visit', date: addDays(c.today, -75), doctor: c.L('Dr Horvat, gynaecology', 'Dr. Horvat, ginekologija'), notes: c.L('Normal findings. Next check in a year.', 'Nalaz uredan. Sljedeći pregled za godinu dana.') } as never);
}


/** Peptides: one weekly peptide for 13 weeks (stepped up every four weeks), a site rotation, an after-dose check for most doses and one open vial. Made-up numbers for the sample person. */
export async function seedPeptides(c: Ctx) {
  const pep = await repos.peptideSetup.put({ kind: 'peptide', preset: 'retatrutide', name: 'Retatrutide' } as never);
  const vial = await repos.peptideSetup.put({ kind: 'vial', peptideId: pep.id, strengthMg: 20, waterMl: 2, openedOn: addDays(c.today, -70), expiresOn: addDays(c.today, 25), fridge: true,
    notes: c.L('Mixed with bacteriostatic water, rolled gently, kept in the fridge.', 'Otopljeno u bakteriostatskoj vodi, lagano zakotrljano, čuva se u hladnjaku.') } as never);
  const steps = [2, 2, 2, 2, 4, 4, 4, 4, 6, 6, 6, 6, 9];
  const sites: (InjectionSite | undefined)[] = [];
  for (const [i, mg] of steps.entries()) {
    const d = addDays(c.today, -7 * (steps.length - 1 - i) - 1), site = nextSite(sites);
    sites.unshift(site);
    const dose = await repos.peptideLog.put({ kind: 'dose', peptideId: pep.id, date: d, time: '08:00', mg, site, vialId: vial.id } as never);
    const effects: Record<string, 'mild' | 'strong'> = {};
    for (const e of EFFECTS) {
      const bump = i % 4 === 0 ? 0.35 : 0.1;
      if (c.r.chance(e === 'nausea' || e === 'appetite' ? bump + 0.2 : bump / 2)) effects[e] = c.r.chance(0.15) ? 'strong' : 'mild';
    }
    if (c.r.chance(0.8)) await repos.peptideLog.put({ id: `check:${dose.id}`, kind: 'check', doseId: dose.id, date: d, effects } as never);
  }
}

/**
 * The sample database is throw-away: when the language changes it is wiped and seeded again, so the made-up free text always matches the app
 * language. Only ever called in sample mode (the real database has another name and is never touched).
 */
export async function reseedSample(today: DateKey, lang: 'en' | 'hr', seed?: number): Promise<{ skipped: readonly string[] }> {
  await deleteDatabase();
  return seedSample(today, seed, lang);
}

/** Everything, in a sensible order. */
export async function seedSample(today: DateKey, seed?: number, lang: 'en' | 'hr' = 'en'): Promise<{ skipped: readonly string[] }> {
  const c = makeCtx(today, seed, lang);
  for (const f of [seedProfile, seedFood, seedSleep, seedMood, seedFitness, seedBody, seedCycle, seedSupplements, seedCare, seedTeethArea, seedHealth, seedLife, seedPractice, seedMindCare, seedTrackers, seedPeptides]) await f(c);
  return { skipped: SKIPPED };
}
