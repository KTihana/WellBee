import type { DateKey } from './db/entities.ts';
import type { QuestionRec, VisitItem, VisitRec } from './db/health-entities.ts';

/** Visit prep (pure): questions for the doctor and notes after a visit. */
const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]) => l.filter((x) => !x.deletedAt);
export const questionsOf = (l: readonly VisitItem[]): QuestionRec[] => alive(l).filter((x): x is QuestionRec => x.kind === 'question');
export const visitsOf = (l: readonly VisitItem[]): VisitRec[] => alive(l).filter((x): x is VisitRec => x.kind === 'visit').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
/** Open questions first (oldest first, the order she asked them), answered ones after (newest first). */
export function sortedQuestions(l: readonly VisitItem[]): QuestionRec[] {
  const q = questionsOf(l);
  return [...q.filter((x) => !x.answered).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), ...q.filter((x) => x.answered).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))];
}
export const openQuestions = (l: readonly VisitItem[]): QuestionRec[] => sortedQuestions(l).filter((x) => !x.answered);
/** Doctor report hook: the open questions as plain lines, printed at the top. */
export const questionsForReport = (l: readonly VisitItem[]): string[] => openQuestions(l).map((q) => q.text.trim()).filter(Boolean);
/** Doctor report: visit notes inside the period. */
export const visitNotesForReport = (l: readonly VisitItem[], range: { from: DateKey; to: DateKey }): { date: DateKey; doctor?: string; notes: string }[] =>
  visitsOf(l).filter((v) => v.date >= range.from && v.date <= range.to).map((v) => ({ date: v.date, ...(v.doctor ? { doctor: v.doctor } : {}), notes: v.notes }));
