import { useMemo } from 'react';
import { cycleHistory } from '../../lib/cycle-history.ts';
import { useLog } from '../../lib/log';
import { useCycle } from '../cycle/store.ts';
import { useDnaSource } from '../dna/useDnaSource.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useProfile } from '../setup/profileStore.ts';
import { useNow } from '../today/useNow.ts';
import { questionsForReport } from '../../lib/visitPrep.ts';
import { dnaLines } from './dnaLines.ts';
import type { CycleModel } from '../../lib/cycle.ts';
import type { ReportInput } from './reportDoc.ts';
import type { TrackerData } from '../../lib/trackersReport.ts';
import { teethRecords, type TeethRecords } from '../../lib/teethData.ts';
import type { PeptideData } from '../../lib/peptides.ts';
import type { MindRec } from '../../lib/db/mind-entities.ts';
import type { CheckRec, DoseRec, PeptideRec, VialRec } from '../../lib/db/peptide-entities.ts';

/** Everything the doctor report reads, live, without a period (the period is applied when the document is built). `earliest` = the first day with any data. */
export function useReportData(lang: string): Omit<ReportInput, 'range'> & { earliest?: string; /** peptides: src/lib/peptides.ts `peptidesForReport` */ peptideData: PeptideData; /** Teeth: ticks, gum chips and the dentist visit; src/lib/teeth.ts `teethForReport` builds the section per period */ teethData: TeethRecords; /** the doctor trackers (symptoms, history, visit prep): src/lib/trackersReport.ts builds their sections for the period */ trackers: TrackerData; /** Mind phase 2 rows (cycle mood, hard moments, good things): src/lib/mind/care.ts `mindForReport`, built per period in the card */ mindRows: MindRec[]; model: CycleModel } {
  const today = dayKeyOf(useNow());
  const { model, days } = useCycle();
  const profile = useProfile((s) => s.profile);
  const view = useDnaSource().view;
  const L = useLog;
  const treatments = L('treatments').items, supplements = L('supplements').items, labs = L('labs').items, readings = L('homeReadings').items, cycleDays = L('cycleDays').items, checkups = L('checkups').items;
  const sleep = L('sleepLog').items, mood = L('moodLog').items, screenings = L('screenings').items, body = L('bodyLog').items, changes = L('changes').items, food = L('foodLog').items, water = L('waterLog').items;
  const practice = L('practiceLog').items;
  const skinShelf = L('skinShelf').items, skinLog = L('skinLog').items, hairShelf = L('hairShelf').items, hairLog = L('hairLog').items;
  const activity = L('activityLog').items, workouts = L('workouts').items, habits = L('habitLog').items, vent = L('ventLog').items;
  const mindRows = L('mindLog').items;
  const completions = L('calendarCompletions').items;
  const pSetup = L('peptideSetup').items, pLog = L('peptideLog').items;
  const teethLog = L('teethLog').items;
  const health = L('healthLog').items, history = L('medicalHistory').items, visits = L('visitPrep').items;
  const cycles = useMemo(() => cycleHistory(model, days), [model, days]);
  const dna = useMemo(() => (view ? dnaLines(view.rows, lang) : []), [view, lang]);
  return useMemo(() => {
    const dates = [...labs, ...readings, ...sleep, ...mood, ...body, ...food, ...cycleDays].map((x) => (x as { date?: string }).date).filter(Boolean) as string[];
    const teethData = teethRecords(teethLog, checkups);
    const trackers: TrackerData = { health, history, visits, readings };
    const peptideData: PeptideData = { peptides: pSetup.filter((x): x is PeptideRec => x.kind === 'peptide'), vials: pSetup.filter((x): x is VialRec => x.kind === 'vial'), doses: pLog.filter((x): x is DoseRec => x.kind === 'dose'), checks: pLog.filter((x): x is CheckRec => x.kind === 'check'), body, readings };
    return { completions, mindRows, model, practice, skinShelf, skinLog, hairShelf, hairLog, peptideData, teethData, trackers, history, questions: questionsForReport(visits), today, profile, treatments, supplements, labs, readings, cycles, cycleDays, checkups, sleep, mood, screenings, body, changes, food, water, activity, workouts, habits, vent, dna, earliest: dates.sort()[0] };
  }, [today, profile, treatments, supplements, labs, readings, cycles, cycleDays, checkups, sleep, mood, screenings, body, changes, food, water, activity, workouts, habits, vent, dna, health, history, visits, pSetup, pLog, teethLog, skinShelf, skinLog, hairShelf, hairLog, practice, mindRows, model, completions]);
}
