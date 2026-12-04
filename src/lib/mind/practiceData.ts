import type { DateKey } from '../db/entities.ts';
import { repos } from '../db/repos.ts';
import { practiceSummary, type PracticeReport } from './practice.ts';

/** Meditation sessions in a date range for the doctor report and the reviews (counts and minutes only). */
export async function meditationForReport(range: { from: DateKey; to: DateKey }): Promise<PracticeReport> { return practiceSummary(await repos.practiceLog.all(), 'meditation', range); }
/** Cold shower sessions in a date range for the doctor report and the reviews. */
export async function coldForReport(range: { from: DateKey; to: DateKey }): Promise<PracticeReport> { return practiceSummary(await repos.practiceLog.all(), 'cold', range); }
