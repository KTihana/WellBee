import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Heart, Plus } from 'lucide-react';
import { Button, Card, Chip, CloseButton, Disclosure, Segmented, SwipeRow } from '../../components/ui';
import type { HelpAnswer, MindRec, PmsKey, SocialLevel } from '../../lib/db/mind-entities.ts';
import { logCreate, useLog } from '../../lib/log';
import { cleanLines, focusKey, helpLevel, helpTally, isLuteal, latestOn, MAX_GOOD, ofKind, PMS_KEYS, phasePattern, TRIGGERS, weekSummary, whatHelps, hardSummary, summaryWeek, type HelpItem, type WeekSummary } from '../../lib/mind/care.ts';
import { shiftDay } from '../../lib/mind/series.ts';
import { phaseOn } from '../../lib/cycle.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { useCalmUi } from '../calm/ui.ts';
import { useSuggestion } from '../calm/useSuggestion.ts';
import { useCycle } from '../cycle/store.ts';
import { MOOD_SCALE } from '../today/scales.ts';
import { dayKey, timeKey } from '../water/water.ts';
import '../today/strings.ts';
import './careStrings.ts';
import './mind.css';
import './practiceStrings.ts';

const useLoc = () => { const { i18n } = useTranslation(); return i18n.language === 'hr' ? 'hr-HR' : 'en-GB'; };
const dateLabel = (d: string, loc: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString(loc, o);
type T = (k: string, o?: Record<string, unknown>) => string;

/** Display name of something that helped (a "Did it help?" key, or a calm exercise). */
export function helpLabel(what: string, t: T): string {
  const [a, b] = what.split(':');
  if (a === 'calm') return t(`care.helps.calm${b.charAt(0).toUpperCase()}${b.slice(1)}`);
  if (a === 'meditation' && b) return t(`practice.meditation.type.${b}`, { defaultValue: t('care.helps.meditation') });
  return t(`care.helps.${a}`);
}

/**
 * The extra rows of the Mind > Today "Check in" card (inside the same card as mood and stress): Energy and drive (the same five faces), company (None / A bit / A lot, nothing preselected),
 * and in the second half of the cycle only the cycle mood chips (several can be on, "None of these" for a quiet day). Each tap is a new row; the latest of the day is shown.
 */
type LevelBand = 'low' | 'medium' | 'high';
const BAND_TO_FIVE: Record<LevelBand, 1 | 2 | 3 | 4 | 5> = { low: 2, medium: 3, high: 4 };
const fiveToBand = (v?: number): LevelBand | '' => (!v ? '' : v <= 2 ? 'low' : v === 3 ? 'medium' : 'high');

export function CheckInExtras({ now, date, stress }: { now: Date; date?: string; stress?: React.ReactNode }) {
  const { t } = useTranslation();
  const today = date ?? dayKey(now);
  const { model, loaded } = useCycle();
  const log = useLog('mindLog');
  const en = latestOn(log.items, 'energy', today), fo = latestOn(log.items, 'focus', today), so = latestOn(log.items, 'social', today), pms = latestOn(log.items, 'pms', today);
  const enBand = fiveToBand(en?.level);
  const foBand = fiveToBand(fo?.level);
  const pickEnergy = (b: LevelBand) => { if (enBand === b) return; void logCreate('mindLog', { kind: 'energy', date: today, time: timeKey(now), level: BAND_TO_FIVE[b] }, t('care.energy.saved', { level: t(`care.energy.seg.${b}`).toLowerCase() })); };
  const pickFocus = (b: LevelBand) => { if (foBand === b) return; void logCreate('mindLog', { kind: 'focus', date: today, time: timeKey(now), level: BAND_TO_FIVE[b] }, t('care.focus.saved', { level: t(`care.focus.seg.${b}`).toLowerCase() })); };
  const pickSocial = (v: SocialLevel) => { if (so?.social === v) return; void logCreate('mindLog', { kind: 'social', date: today, time: timeKey(now), social: v }, t('care.social.saved', { level: t(`care.social.level${v.charAt(0).toUpperCase()}${v.slice(1)}`) })); };
  const luteal = loaded && isLuteal(model, today);
  const set = pms?.symptoms ?? null;
  const savePms = (symptoms: PmsKey[]) => { const info = phaseOn(model, today); void logCreate('mindLog', { kind: 'pms', date: today, time: timeKey(now), symptoms, ...(info ? { phase: info.phase, cycleDay: info.day } : {}) }, t('care.pms.saved')); };
  const toggle = (k: PmsKey) => savePms((set ?? []).includes(k) ? (set ?? []).filter((x) => x !== k) : [...(set ?? []), k]);
  const [more, setMore] = useState(false);
  return (
    <>
      <Disclosure open={more} onToggle={() => setMore((o) => !o)} testId="care-more">{t('nav.more')}</Disclosure>
      {more && (
        <>
          {stress}
          <div className="checkin-card__block" data-testid="care-energy">
            <div className="checkin-card__head"><div className="ui-card__title">{t('care.energy.title')}</div></div>
            <Segmented className="checkin-card__seg" label={t('care.energy.title')} value={enBand as LevelBand} onChange={pickEnergy}
              options={(['low', 'medium', 'high'] as const).map((b) => ({ value: b, label: t(`care.energy.seg.${b}`), testId: `energy-${b}` }))} />
          </div>
          <div className="checkin-card__block" data-testid="care-focus">
            <div className="checkin-card__head"><div className="ui-card__title">{t('care.focus.title')}</div></div>
            <Segmented className="checkin-card__seg" label={t('care.focus.title')} value={foBand as LevelBand} onChange={pickFocus}
              options={(['low', 'medium', 'high'] as const).map((b) => ({ value: b, label: t(`care.focus.seg.${b}`), testId: `focus-${b}` }))} />
          </div>
          <div className="checkin-card__block" data-testid="care-social">
            <div className="checkin-card__head"><div className="ui-card__title">{t('care.social.title')}</div></div>
            <Segmented className="checkin-card__seg" label={t('care.social.title')} value={so?.social ?? ('' as SocialLevel)} onChange={pickSocial}
              options={(['none', 'bit', 'lot'] as const).map((v) => ({ value: v, label: t(`care.social.${v}`), testId: `social-${v}` }))} />
          </div>
          {luteal && (
            <div className="checkin-card__block" data-testid="care-pms">
              <div className="checkin-card__head"><div className="ui-card__title">{t('care.pms.title')}</div><span className="ui-muted">{t('care.pms.sub')}</span></div>
              <div className="ui-chips" role="group" aria-label={t('care.pms.title')}>
                {PMS_KEYS.map((k) => <Chip key={k} active={!!set?.includes(k)} onClick={() => toggle(k)} data-testid={`pms-${k}`}>{t(`care.pms.${k}`)}</Chip>)}
                <Chip active={!!set && set.length === 0} onClick={() => savePms([])} data-testid="pms-fine">{t('care.pms.fine')}</Chip>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** "Having a hard moment": one compact button inside the "Need to talk?" card. The sheet has a default strength (Strong) and optional what-is-behind-it chips; one tap logs it and opens Calm right away. */
export function HardRow() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button block onClick={() => setOpen(true)} data-testid="hard-open"><Heart className="nav-icon" aria-hidden="true" />{t('care.hard.button')}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="hard-title"><HardForm onClose={() => setOpen(false)} /></Sheet>
    </>
  );
}
function HardForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const show = useCalmUi((s) => s.show);
  const suggestion = useSuggestion();
  const [intensity, setIntensity] = useState<'1' | '2' | '3'>('2');
  const [why, setWhy] = useState<string[]>([]);
  const go = async () => {
    const now = new Date();
    await logCreate('mindLog', { kind: 'hard', date: dayKey(now), time: timeKey(now), intensity: Number(intensity) as 1 | 2 | 3, ...(why.length ? { triggers: why } : {}) }, t('care.hard.saved'));
    onClose();
    show(suggestion.kind, suggestion.pattern);
  };
  return (
    <div className="sheet__body" data-testid="hard-sheet">
      <div className="sheet__head"><h2 id="hard-title" className="ui-card__title">{t('care.hard.title')}</h2><CloseButton onClick={onClose} /></div>
      <div className="ui-stack">
        <div className="field"><span className="field__label">{t('care.hard.how')}</span>
          <Segmented label={t('care.hard.how')} value={intensity} onChange={setIntensity} options={(['1', '2', '3'] as const).map((v) => ({ value: v, label: t(`care.hard.a${v}`), testId: `hard-int-${v}` }))} />
        </div>
        <div className="field"><span className="field__label">{t('care.hard.what')}</span>
          <div className="ui-chips" role="group" aria-label={t('care.hard.what')}>
            {TRIGGERS.map((k) => <Chip key={k} active={why.includes(k)} onClick={() => setWhy(why.includes(k) ? why.filter((x) => x !== k) : [...why, k])} data-testid={`hard-t-${k}`}>{t(`care.hard.t.${k}`)}</Chip>)}
          </div>
        </div>
      </div>
      <div className="sheet__actions"><Button variant="primary" onClick={() => void go()} data-testid="hard-go">{t('care.hard.go')}</Button></div>
    </div>
  );
}

/** "Did it help?" Yes / A bit / No, one tap, saved as its own row. */
export function HelpedAsk({ what, onDone, className }: { what: string; onDone?: () => void; className?: string }) {
  const { t } = useTranslation();
  const answer = async (a: HelpAnswer) => { const now = new Date(); await logCreate('mindLog', { kind: 'helped', date: dayKey(now), time: timeKey(now), what, answer: a }, t('care.helped.saved')); onDone?.(); };
  return <Segmented className={className} label={t('care.helped.q')} value={'' as HelpAnswer} onChange={(a) => void answer(a)} options={(['yes', 'bit', 'no'] as const).map((v) => ({ value: v, label: t(`care.helped.${v}`), testId: `helped-${v}` }))} testId="helped-ask" />;
}

/**
 * Good things, from 17:00: one line first. Enter or leaving the field saves it (a new row; the latest of the day is shown) and opens the next line, up to three. No Save button.
 * The card always shows a quiet "+ Add another" button (disabled until the line has text), so there is no hole and it never resizes.
 */
export function GoodCard({ now, date }: { now: Date; date?: string }) {
  const { t } = useTranslation();
  const today = date ?? dayKey(now);
  const log = useLog('mindLog');
  const cur = latestOn(log.items, 'good', today);
  const [lines, setLines] = useState<string[]>(['', '', '']);
  const [shown, setShown] = useState(1);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const savedKey = useRef('');
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { if (!log.loading && loadedFor !== (cur?.id ?? 'none')) { setLoadedFor(cur?.id ?? 'none'); const l = cur?.lines ?? []; savedKey.current = l.join('\n'); setLines((prev) => (prev.some((x) => x.trim()) ? prev : [...l, '', '', ''].slice(0, MAX_GOOD))); setShown((n) => Math.min(MAX_GOOD, Math.max(n, l.length, 1))); } }, [log.loading, cur, loadedFor]);
  if (log.loading || (today === dayKey(now) && now.getHours() < 17)) return null;
  const save = async () => { const clean = cleanLines(lines); if (!clean.length || clean.join('\n') === savedKey.current) return; savedKey.current = clean.join('\n'); const r = await logCreate('mindLog', { kind: 'good', date: today, time: timeKey(now), lines: clean }, t('care.good.toast')); if (r) setLoadedFor(r.id); };
  const more = (i: number) => { if (i + 1 < MAX_GOOD && lines[i].trim()) { setShown(Math.max(shown, i + 2)); window.setTimeout(() => refs.current[i + 1]?.focus(), 0); } };
  const canAdd = shown < MAX_GOOD && !!lines[shown - 1].trim();
  return (
    <Card className="mind-care" data-testid="care-good">
      <h2 className="ui-card__title">{t('care.good.title')}</h2>
      {lines.slice(0, shown).map((l, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} className="ui-input" maxLength={120} value={l} placeholder={t(`care.good.ph${i + 1}`)} aria-label={t(`care.good.ph${i + 1}`)} enterKeyHint="next"
          onChange={(e) => setLines(lines.map((x, j) => (j === i ? e.target.value : x)))} onBlur={() => void save()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void save(); more(i); } }} data-testid={`good-${i}`} />
      ))}
      <button type="button" className="ui-link mind-care__add" disabled={!canAdd} onClick={() => more(shown - 1)} data-testid="good-add"><Plus className="nav-icon" aria-hidden="true" />{t('care.good.add')}</button>
    </Card>
  );
}

/** What helps me: the things that helped most, from the "Did it help?" taps and the Calm exercises' Yes / No. Only with at least two answers for a thing. */
export function HelpsCard() {
  const { t } = useTranslation();
  const mind = useLog('mindLog'), calm = useLog('calmLog');
  const top = useMemo(() => whatHelps(helpTally(mind.items, calm.items)), [mind.items, calm.items]);
  if (!top.length) return null;
  return (
    <Card className="mind-care" data-testid="care-helps">
      <h2 className="ui-card__title">{t('care.helps.title')}</h2>
      <ul className="mind-care__rows">
        {top.map((h) => <li key={h.what} data-testid="helps-row"><b>{helpLabel(h.what, t as never)}</b><span className="ui-muted">{t(`care.helps.${helpLevel(h)}`)}</span></li>)}
      </ul>
    </Card>
  );
}

/** Gentle week in words (on Mind Today on Sundays and Mondays, and in Health > Review). Nothing is graded; empty weeks show no card. */
export function SundayCard({ today, week, bare }: { today: string; /** a given week (Health > Review) instead of the one for today */ week?: { from: string; to: string }; bare?: boolean }) {
  const { t } = useTranslation();
  const mind = useLog('mindLog'), mood = useLog('moodLog'), calm = useLog('calmLog'), practice = useLog('practiceLog'), vent = useLog('ventLog');
  const wf = week?.from, wt = week?.to;
  const range = useMemo(() => (wf && wt ? { from: wf, to: wt } : summaryWeek(today)), [today, wf, wt]);
  const w = useMemo<WeekSummary>(() => weekSummary({ mind: mind.items, mood: mood.items, calm: calm.items, practice: practice.items, vent: vent.items }, range), [mind.items, mood.items, calm.items, practice.items, vent.items, range]);
  const loc = useLoc();
  if (!w.any) return null;
  const rows: [string, string, string][] = [];
  const times = (n: number) => t('care.sunday.times', { count: n });
  if (w.vent) rows.push(['vent', t('care.sunday.vent'), t('care.sunday.entries', { count: w.vent })]);
  if (w.meditation) rows.push(['meditation', t('care.sunday.meditation'), times(w.meditation)]);
  if (w.cold) rows.push(['cold', t('care.sunday.cold'), times(w.cold)]);
  if (w.calm) rows.push(['calm', t('care.sunday.calm'), times(w.calm)]);
  if (w.hard) rows.push(['hard', t('care.sunday.hard'), times(w.hard)]);
  if (w.helps.length) rows.push(['helped', t('care.sunday.helped'), w.helps.map((h: HelpItem) => helpLabel(h.what, t as never)).join(', ')]);
  if (w.socialAnswered) rows.push(['social', t('care.sunday.social'), t('care.sunday.socialV', { n: w.socialDays, total: w.socialAnswered })]);
  if (w.energy) rows.push(['energy', t('care.sunday.energy'), t(`care.energy.${w.energy}`)]);
  if (w.focus) rows.push(['focus', t('care.sunday.focus'), t(`care.focus.${w.focus}`)]);
  if (w.goodDays) rows.push(['good', t('care.sunday.good'), w.goodLine ? t('care.sunday.goodV', { count: w.goodDays, line: w.goodLine }) : t('care.sunday.goodN', { count: w.goodDays })]);
  const list = bare ? ( // in Health > Review the rows look like the rows above them (label, then the value on the right)
    <ul className="review__list">
      {rows.map(([k, label, value]) => <li key={k} className="prow" data-testid={`sunday-${k}`}><span className="prow__label">{label}</span><b className="prow__value">{value}</b></li>)}
    </ul>
  ) : (
    <ul className="mind-care__rows">
      {rows.map(([k, label, value]) => <li key={k} data-testid={`sunday-${k}`}><span>{label}</span><b>{value}</b></li>)}
    </ul>
  );
  if (bare) return list;
  return (
    <Card className="mind-care" data-testid="care-sunday">
      <div className="mind-care__head"><h2 className="ui-card__title">{t('care.sunday.title')}</h2><span className="ui-muted">{dateLabel(range.from, loc, { day: 'numeric', month: 'short' })} – {dateLabel(range.to, loc, { day: 'numeric', month: 'short' })}</span></div>
      {list}
    </Card>
  );
}

/** Mind > Mood: mood by cycle phase (and, in the second half, how often each of the four chips was tapped). Only phases with enough days. */
export function PhaseCard() {
  const { t } = useTranslation();
  const { model, loaded } = useCycle();
  const mind = useLog('mindLog'), mood = useLog('moodLog');
  const rows = useMemo(() => (loaded ? phasePattern(mind.items, mood.items, model) : []), [mind.items, mood.items, model, loaded]);
  if (!rows.length) return null;
  return (
    <Card className="mind-care" data-testid="care-phase">
      <h2 className="ui-card__title">{t('care.phase.title')}</h2>
      <ul className="mind-care__rows">
        {rows.map((r) => (
          <li key={r.phase} className="mind-care__phase" data-testid="phase-row">
            <b>{t(`cycle.${r.phase}`)}</b>
            <span className="mind-care__sub">
              {r.mood != null && <span>{t('care.phase.mood', { mood: t(`today.mood.level.${MOOD_SCALE[5 - Math.round(r.mood)].key}`).toLowerCase() })}</span>}
              {r.focus != null && <span>{t('care.phase.focus', { x: t(`care.focus.${focusKey(r.focus)}`).toLowerCase() })}</span>}
              {r.symptoms.map((s) => <span key={s.key} className="ui-muted">{t(`care.pms.${s.key}`)}: {t('care.phase.days', { n: s.days, total: r.checkDays })}</span>)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Mind > Mood: hard moments over the last three months, with the recent ones (swipe to remove, Undo). Triggers and time of day only from three moments on. */
export function HardPatternCard() {
  const { t } = useTranslation();
  const loc = useLoc();
  const mind = useLog('mindLog');
  const today = dayKey();
  const range = useMemo(() => ({ from: shiftDay(today, -90), to: today }), [today]);
  const s = useMemo(() => hardSummary(mind.items, range), [mind.items, range]);
  const [revealed, setRevealed] = useState<string | null>(null);
  const recent = ofKind(mind.items, 'hard').filter((r) => r.date >= range.from).reverse().slice(0, 5);
  if (!s.n) return null;
  return (
    <Card className="mind-care" data-testid="care-hard-pattern">
      <div className="mind-care__head"><h2 className="ui-card__title">{t('care.hard.pTitle')}</h2><span className="ui-muted">{t('care.hard.last')}</span></div>
      <ul className="mind-care__rows">
        <li data-testid="hard-count"><b>{t('care.hard.count', { count: s.n })}</b></li>
        {s.part && <li><span>{t('care.hard.often', { part: t(`care.hard.part.${s.part}`) })}</span></li>}
        {s.triggers.length > 0 && <li><span>{t('care.hard.common', { list: s.triggers.map((x) => t(`care.hard.t.${x.key}`).toLowerCase()).join(', ') })}</span></li>}
      </ul>
      <ul className="water__list">
        {recent.map((r: MindRec) => (
          <li key={r.id}>
            <SwipeRow id={r.id} revealed={revealed === r.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void mind.remove(r.id, t('care.hard.removed')); }} label={t('care.hard.remove')} testId="hard-row">
              <div className="mind-hist"><span className="mind-entry__time">{dateLabel(r.date, loc, { day: 'numeric', month: 'short' })}</span><span>{t(`care.hard.a${r.intensity ?? 2}`)}{r.time ? ` · ${r.time}` : ''}</span><span className="ui-muted">{(r.triggers ?? []).map((k) => t(`care.hard.t.${k}`)).join(', ')}</span></div>
            </SwipeRow>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Mind > Mood: the good things she wrote, newest first (swipe to remove, Undo). */
export function GoodListCard() {
  const { t } = useTranslation();
  const loc = useLoc();
  const mind = useLog('mindLog');
  const [revealed, setRevealed] = useState<string | null>(null);
  const rows = ofKind(mind.items, 'good').filter((r) => r.lines?.length).reverse().slice(0, 7);
  if (!rows.length) return null;
  return (
    <Card className="mind-care" data-testid="care-good-list">
      <h2 className="ui-card__title">{t('care.good.listTitle')}</h2>
      <ul className="water__list">
        {rows.map((r) => (
          <li key={r.id}>
            <SwipeRow id={r.id} revealed={revealed === r.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void mind.remove(r.id, t('care.good.removed')); }} label={t('care.good.remove')} testId="good-row">
              <div className="mind-entry"><span className="mind-entry__time">{dateLabel(r.date, loc, { weekday: 'short', day: 'numeric', month: 'short' })}</span><p className="mind-entry__text">{r.lines!.join(' · ')}</p></div>
            </SwipeRow>
          </li>
        ))}
      </ul>
    </Card>
  );
}
