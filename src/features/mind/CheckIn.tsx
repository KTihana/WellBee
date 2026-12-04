import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure, SeeLink } from '../../components/ui';
import type { Reflection, Screening } from '../../lib/db/entities.ts';
import type { MindRec } from '../../lib/db/mind-entities.ts';
import { BURN_ITEMS, burnBand } from '../../lib/mind/care.ts';
import { useLog } from '../../lib/log';
import { buildReflection, readingOf, STATEMENTS } from '../../lib/mind/reflection.ts';
import { buildScreening, history, type Answer } from '../../lib/mind/screening.ts';
import { segOn } from '../../lib/stepBar.ts';
import { dayKey } from '../water/water.ts';
import '../live/live.css';
import { TrendChart } from './TrendChart.tsx';
import './strings.ts';
import './careStrings.ts';

const ADVANCE_MS = 180; // long enough to see the tapped answer turn black
const DOCTOR_IDS = ['phq1', 'phq2', 'gad1', 'gad2'] as const;
const useLoc = () => { const { i18n } = useTranslation(); return i18n.language === 'hr' ? 'hr-HR' : 'en-GB'; };
const shortDate = (d: string, loc: string) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, { day: 'numeric', month: 'short' });

/** The week in words, built from the real answers (neutral, no judgement), then one kind line. Never a number, a score or a comparison. */
export function weekWords(answers: readonly number[], t: (k: string, o?: Record<string, unknown>) => string): { opener: string; detail: string; kind: string } {
  const r = readingOf(answers);
  const up = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const detail = r.heavy && r.bright ? up(t('mind.week.both', { heavy: t(`mind.week.heavy.${r.heavy}`), bright: t(`mind.week.bright.${r.bright}`) }))
    : r.heavy ? up(t('mind.week.one', { x: t(`mind.week.heavy.${r.heavy}`) })) : r.bright ? up(t('mind.week.one', { x: t(`mind.week.bright.${r.bright}`) })) : '';
  return { opener: t(`mind.week.band.${r.band}`), detail, kind: t(`mind.week.line.${r.band}`) };
}

export function WeekSummary({ answers }: { answers: readonly number[] }) {
  const { t } = useTranslation();
  const w = weekWords(answers, t as never);
  return (
    <div className="mind-sum mind-sum--words" data-testid="mind-summary">
      <p className="mind-sum__text" data-testid="summary-text">{w.opener}</p>
      {w.detail && <p className="mind-sum__detail" data-testid="summary-detail">{w.detail}</p>}
      <p className="ui-muted mind-sum__cmp" data-testid="summary-kind">{w.kind}</p>
    </div>
  );
}

/** The doctor check result: both totals as they are (0-6 each), with the two trend lines once there are two results. */
export function DoctorSummary({ s, list }: { s: Pick<Screening, 'phqScore' | 'gadScore'>; list: readonly Screening[] }) {
  const { t } = useTranslation();
  const loc = useLoc();
  const weeks = history(list).slice(-12);
  return (
    <div className="mind-sum" data-testid="mind-summary">
      <div className="mind-score"><span>{t('mind.screen.moodScore')}</span><b data-testid="score-phq">{t('mind.screen.of6', { n: s.phqScore })}</b></div>
      <div className="mind-score"><span>{t('mind.screen.worryScore')}</span><b data-testid="score-gad">{t('mind.screen.of6', { n: s.gadScore })}</b></div>
      {weeks.length > 1 && (
        <div className="mind-sum__trend" data-testid="summary-trend">
          {(['phq', 'gad'] as const).map((k) => (
            <div key={k} className="mind-trend__chart">
              <div className="ui-muted mind-trend__cap">{t(k === 'phq' ? 'mind.screen.moodScore' : 'mind.screen.worryScore')}</div>
              <TrendChart values={weeks.map((w) => (k === 'phq' ? w.phqScore : w.gadScore))} labels={weeks.map((w) => shortDate(w.date, loc))} min={0} max={6} dashed={k === 'gad'} label={t(k === 'phq' ? 'mind.screen.moodScore' : 'mind.screen.worryScore')} testId={`${k}-trend`} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** "Why?" on a main screen: the source and name of a check, hidden until wanted (the doctor view shows it plainly). */
export function WhyNote({ children, testId }: { children: string; testId?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId={testId}>{t('mind.recs.why')}</Disclosure>
      {open && <p className="ui-muted mind-sum__cmp">{children}</p>}
    </>
  );
}

/** The monthly check in words (never a number), the one kind line, and what it is based on. */
export function BurnSummary({ answers }: { answers: readonly number[] }) {
  const { t } = useTranslation();
  const b = burnBand(answers);
  return (
    <div className="mind-sum mind-sum--words" data-testid="burn-summary">
      <p className="mind-sum__text" data-testid="burn-text">{t(`care.burn.band.${b}`)}</p>
      <p className="mind-sum__detail">{t(`care.burn.line.${b}`)}</p>
      <WhyNote testId="burn-why">{t('care.burn.note')}</WhyNote>
    </div>
  );
}

export type StepKind = 'week' | 'doctor' | 'burnout';
/**
 * One question at a time: a step bar, the statement in large type, big answer rows. Tapping an answer saves it and moves on (Back goes one step back); the last answer stores
 * the result and shows the summary. All views sit in the same grid cell, so the card is as tall as the tallest one from the first frame and never changes size while stepping.
 * `week` = the personal reflection (6 statements, Strongly disagree .. Strongly agree). `doctor` = the validated PHQ-2 + GAD-2 exactly as published (4 items, 2-week recall).
 */
export function CheckInStepper({ kind, date, onFinished }: { kind: StepKind; date?: string; onFinished?: (r: Reflection | Screening | MindRec) => void }) {
  const { t } = useTranslation();
  const targetDay = date ?? dayKey();
  const reflections = useLog('reflections');
  const screenings = useLog('screenings');
  const mind = useLog('mindLog');
  const burn = kind === 'burnout';
  const week = kind === 'week';
  const ids: readonly string[] = burn ? BURN_ITEMS : week ? STATEMENTS.map((s) => s.id) : DOCTOR_IDS;
  const n = ids.length;
  const optCount = week || burn ? 5 : 4;
  const [step, setStep] = useState(0);
  const [ans, setAns] = useState<(number | undefined)[]>(() => ids.map(() => undefined));
  const [done, setDone] = useState<Reflection | Screening | MindRec | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const title = t(burn ? 'care.burn.title' : week ? 'mind.week.title' : 'mind.screen.title');
  const text = (id: string) => t(burn ? `care.burn.s.${id}` : week ? `mind.week.s.${id}` : `mind.screen.${id}`);
  const opt = (v: number) => t(burn ? `care.burn.o${v}` : week ? `mind.week.o${v}` : `mind.screen.a${v}`);

  const pick = (i: number, v: number) => {
    const next = ans.map((x, j) => (j === i ? v : x));
    setAns(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      if (i < n - 1) { setStep(i + 1); return; }
      const a = next as number[];
      const r = burn
        ? await mind.create({ kind: 'burnout', date: targetDay, answers: a }, t('care.burn.saved'))
        : week
        ? await reflections.create(buildReflection(targetDay, a), t('mind.week.saved'))
        : await screenings.create(buildScreening(targetDay, [a[0] as Answer, a[1] as Answer], [a[2] as Answer, a[3] as Answer]), t('mind.screen.saved'));
      if (r) { setDone(r); setStep(n); onFinished?.(r); }
    }, ADVANCE_MS);
  };
  const scrList = done && kind === 'doctor' ? [...screenings.items.filter((r) => r.id !== done.id), done as Screening] : screenings.items;
  return (
    <Card className="mind-step" data-testid={burn ? 'burn-stepper' : week ? 'mind-stepper' : 'mind-doctor-stepper'} data-step={step}>
      {ids.map((id, i) => (
        <div key={id} className="mind-step__view" data-on={step === i} aria-hidden={step !== i} inert={step !== i} role="group" aria-label={t('mind.screen.stepOf', { n: i + 1, total: n })}>
          <div className="mind-step__top">
            <span className="ui-muted mind-step__count">{title} · {t('mind.screen.stepOf', { n: i + 1, total: n })}</span>
            <button type="button" className="ui-link mind-step__back" style={i === 0 ? { visibility: 'hidden' } : undefined} onClick={() => { window.clearTimeout(timer.current); setStep(i - 1); }} data-testid="step-back">{t('mind.screen.back')}</button>
          </div>
          <div className="live-seg" role="progressbar" aria-valuemin={1} aria-valuemax={n} aria-valuenow={i + 1} aria-label={t('mind.screen.stepOf', { n: i + 1, total: n })}>
            {ids.map((x, j) => <span key={x} className={segOn(j, i) ? 'is-on' : ''} />)}
          </div>
          <p className="ui-muted mind-step__stem">{t(burn ? 'care.burn.stem' : week ? 'mind.week.stem' : 'mind.screen.stem')}</p>
          <h2 className="mind-step__q" data-testid={`q-${id}`}>{text(id)}</h2>
          <div className="mind-opts">
            {Array.from({ length: optCount }, (_, v) => (
              <button key={v} type="button" className="mind-opt" aria-pressed={ans[i] === v} onClick={() => pick(i, v)} data-testid={`q-${id}-${v}`}>{opt(v)}</button>
            ))}
          </div>
        </div>
      ))}
      <div className="mind-step__view" data-on={step === n} aria-hidden={step !== n} inert={step !== n} data-testid="step-summary">
        <div className="mind-step__top"><span className="ui-muted mind-step__count">{week ? t('mind.week.thisWeek') : title}</span></div>
        <div className="live-seg" aria-hidden="true">{ids.map((x) => <span key={x} className="is-on" />)}</div>
        {burn
          ? <BurnSummary answers={(done as MindRec | null)?.answers ?? []} />
          : week
            ? <WeekSummary answers={(done as Reflection | null)?.answers ?? []} />
            : <DoctorSummary s={(done as Screening | null) ?? { phqScore: 0, gadScore: 0 }} list={scrList} />}
      </div>
    </Card>
  );
}

/** The one calm line for the lowest week band, or a doctor result of 3 or more (its link opens the contacts on Mind > Today). */
export function HighNote() {
  const { t } = useTranslation();
  return <Card className="mind-highcard" data-testid="screen-high"><p className="mind-high">{t('mind.screen.high')}</p><SeeLink to="/mind/today" state={{ support: true }} data-testid="high-contacts">{t('mind.help.title')}</SeeLink></Card>;
}
