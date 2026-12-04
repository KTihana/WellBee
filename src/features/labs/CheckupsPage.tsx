import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Plus } from 'lucide-react';
import { Button, Card, DaySwitcher, Disclosure, SortableStack } from '../../components/ui';
import type { Checkup } from '../../lib/db/entities.ts';
import { CHECKUP_KINDS, ageOn, nextDueFor, suggestable } from '../../lib/checkups.ts';
import { useLog } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import { shortDay } from '../calendar/dates.ts';
import { useProfile } from '../setup/profileStore.ts';
import { CheckupCard } from './CheckupCard.tsx';
import { CheckupSheet, type CheckupDraft } from './CheckupSheet.tsx';
import { ReadingCard } from './ReadingCards.tsx';
import { ReadingSheet } from './ReadingSheet.tsx';
import { BodyMeasureCard, BodyMeasureSheet, useWaistHips } from '../health/BodyMeasureCard.tsx';
import { ofKind, pulseOf, READING_KINDS, type ReadingKind } from '../../lib/readings.ts';
import type { HomeReading } from '../../lib/db/entities.ts';
import { kindTitle } from './actions.ts';
import './strings.ts';

const monthsText = (m: number, t: TFunction) => (m === 12 ? t('checkups.everyYear') : m % 12 === 0 ? t('checkups.everyYears', { n: m / 12 }) : t('checkups.every', { n: m }));

/** `?day=YYYY-MM-DD` in the hash route, or null. */
function dayFromLink(): string | null { const d = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('day'); return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null; }

const checkupsDayStore = { day: null as string | null, today: null as string | null };
function useSelectedCheckupsDay(today: string): [string, (next: string) => void] {
  const [day, setDayState] = useState(() => {
    const linked = dayFromLink();
    if (linked && linked <= today) { checkupsDayStore.day = linked; checkupsDayStore.today = today; return linked; }
    if (checkupsDayStore.today === today && checkupsDayStore.day && checkupsDayStore.day <= today) return checkupsDayStore.day;
    checkupsDayStore.day = today; checkupsDayStore.today = today;
    return today;
  });
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      if (day === prevToday.current || day > today) { setDayState(today); checkupsDayStore.day = today; }
      checkupsDayStore.today = today;
      prevToday.current = today;
    }
  }, [today, day]);
  const setDay = (next: string) => {
    const clamped = next > today ? today : next;
    checkupsDayStore.day = clamped; checkupsDayStore.today = today;
    setDayState(clamped);
  };
  return [day, setDay];
}

/** Me > Check-ups: dentist, gynaecologist, skin, eye and blood tests with a default interval, last done and next due, one tap "Done today". */
export default function CheckupsPage() {
  const { t, i18n } = useTranslation();
  const { items, loading } = useLog('checkups');
  const [editing, setEditing] = useState<Checkup | null>(null);
  const [draft, setDraft] = useState<CheckupDraft | null>(null);
  const [addingCustom, setAddingCustom] = useState(false);
  const readings = useLog('homeReadings').items;
  const [sheet, setSheet] = useState<{ kind: ReadingKind; reading?: HomeReading; resting?: boolean; defaultDate?: string } | null>(null);
  const [bodySheet, setBodySheet] = useState(false);
  const body = useWaistHips();
  const hasBody = !!(body.waist || body.hips);
  const [allSug, setAllSug] = useState(false);
  const missing = READING_KINDS.filter((k) => !ofKind(readings, k).length);
  const haveKinds = READING_KINDS.filter((k) => ofKind(readings, k).length > 0);
  const today = dayKey();
  const [day, setDay] = useSelectedCheckupsDay(today);
  const profile = useProfile((s) => s.profile);
  const age = profile?.birthDate ? ageOn(profile.birthDate, today) : profile?.ageYears;
  const have = new Set(items.map((c) => c.specialty));
  const left = CHECKUP_KINDS.filter((k) => !have.has(k.specialty) && suggestable(k, age));
  const sorted = [...items].sort((a, b) => (a.nextDue ?? nextDueFor(a, today)).localeCompare(b.nextDue ?? nextDueFor(b, today)));
  return (
    <>
      <DaySwitcher day={day} today={today} onChange={setDay} data-testid="checkups-day" />
      <SortableStack pageId="checkups" className="page-grid settings-grid settings-flow" testId="checkups-page" items={[
      ...sorted.map((c) => {
        return { id: c.id, node: <CheckupCard c={c} today={today} day={day} onEdit={setEditing} /> };
      }),
      ...(!loading ? [{ id: 'suggested', node: (
        <Card className="checkups__sug" data-testid="checkup-suggestions">
          <div className="rt-head">
            <h2 className="ui-card__title">{left.length > 0 ? t('checkups.suggested') : t('checkups.title')}</h2>
            <Button size="sm" variant="primary" onClick={() => setAddingCustom(true)} data-testid="checkup-add-custom"><Plus className="nav-icon" aria-hidden="true" />{t('checkups.addCheckup')}</Button>
          </div>
          {(allSug ? left : left.slice(0, 4)).map((k) => (
            <div key={k.key} className="checkups__sugrow" data-testid="checkup-suggestion">
              <span className="checkups__sugname"><b>{kindTitle(k)}</b><span className="ui-muted">{monthsText(k.months, t)}</span></span>
              <Button size="sm" onClick={() => setDraft({ title: kindTitle(k), specialty: k.specialty, everyMonths: k.months })} aria-label={`${t('checkups.add')}: ${kindTitle(k)}`} data-testid="checkup-add"><Plus className="nav-icon" aria-hidden="true" />{t('checkups.add')}</Button>
            </div>
          ))}
          {left.length > 4 && <Disclosure open={allSug} onToggle={() => setAllSug(!allSug)} testId="checkup-sug-more">{allSug ? t('checkups.fewer') : t('checkups.moreKinds')}</Disclosure>}
        </Card>) }] : []),
      ...haveKinds.flatMap((k) => (k === 'pulse' ? [false, true].filter((rest) => pulseOf(readings, rest).length > 0) : [false]).map((rest) => ({ id: rest ? 'reading-resting' : `reading-${k}`, node: <ReadingCard kind={k} resting={rest} onEdit={(r) => setSheet({ kind: r.kind, reading: r })} onAdd={(kk, rr) => setSheet({ kind: kk, resting: rr, defaultDate: day })} /> }))),
      ...(hasBody ? [{ id: 'body-measure', node: <BodyMeasureCard onAdd={() => setBodySheet(true)} /> }] : []),
      ...(missing.length || !hasBody ? [{ id: 'add-reading', node: (
        <Card className="ui-stack" data-testid="reading-add-card">
          <h2 className="ui-card__title">{t('readings.add')}</h2>
          <div className="checkups__kinds">
            {missing.map((k) => <Button key={k} size="sm" onClick={() => setSheet({ kind: k, defaultDate: day })} data-testid={`reading-add-${k}`}><Plus className="nav-icon" aria-hidden="true" />{t(`readings.kind.${k}`)}</Button>)}
            {!hasBody && <Button size="sm" onClick={() => setBodySheet(true)} data-testid="reading-add-body"><Plus className="nav-icon" aria-hidden="true" />{t('tracker.body.title')}</Button>}
          </div>
        </Card>) }] : []),
      ]} />
      <CheckupSheet open={!!editing || !!draft || addingCustom} checkup={editing} draft={draft} onClose={() => { setEditing(null); setDraft(null); setAddingCustom(false); }} />
      <ReadingSheet open={!!sheet} onClose={() => setSheet(null)} kind={sheet?.kind ?? 'bp'} reading={sheet?.reading} resting={sheet?.resting} defaultDate={sheet?.defaultDate} />
      <BodyMeasureSheet open={bodySheet} onClose={() => setBodySheet(false)} />
    </>
  );
}

