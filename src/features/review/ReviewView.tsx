import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure, SortableStack } from '../../components/ui';
import type { DnaRec } from '../../lib/dna/recommend.ts';
import '../nutrition/strings.ts';
import '../today/strings.ts';
import '../dna/dnaStrings.ts';
import '../dna/badgeStrings.ts';
import '../habits/strings.ts';
import './strings.ts';
import type { Pattern } from '../../lib/habitPatterns.ts';
import type { Change, Focus, Review, Stat, Win } from './review.ts';

type T = (k: string, o?: Record<string, unknown>) => string;
/** "Iron" -> "iron", "Vitamin D" -> "vitamin D" */
const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

export const useHours = () => { const { t } = useTranslation(); return (min: number) => t('review.h', { h: Math.floor(min / 60), m: String(min % 60).padStart(2, '0') }); };

export function winText(w: Win, t: T): string {
  switch (w.k) {
    case 'foodDays': return t('review.win.foodDays', { n: w.n, of: w.of });
    case 'sleepGoal': return t('review.win.sleepGoal', { count: w.n });
    case 'workouts': return t('review.win.workouts', { count: w.n, min: w.min });
    case 'waterDays': return t('review.win.waterDays', { n: w.n });
  }
}

function statRow(s: Stat, t: T, hours: (m: number) => string): { label: string; value: string; sub?: string } {
  switch (s.k) {
    case 'food': return { label: t('review.stat.food'), value: t('review.stat.foodV', { kcal: s.kcal, protein: s.protein }), sub: t('review.stat.foodSub', { days: s.days }) };
    case 'water': return { label: t('review.stat.water'), value: t('review.stat.waterV', { ml: s.ml }), sub: t('review.stat.waterSub', { days: s.days }) };
    case 'sleep': return { label: t('review.stat.sleep'), value: t('review.stat.sleepV', { h: hours(s.minutes) }), sub: s.quality ? t('review.stat.sleepSubQ', { nights: s.nights, q: s.quality }) : t('review.stat.sleepSub', { nights: s.nights }) };
    case 'mood': return { label: t('review.stat.mood'), value: t('review.stat.moodV', { level: t(`today.mood.level.${s.level}`).toLowerCase() }), sub: t('review.stat.moodSub', { count: s.count }) };
    case 'movement': return { label: t('review.stat.movement'), value: t('review.stat.movementV', { count: s.sessions, min: s.minutes }) };
  }
}

function changeText(c: Change, t: T, hours: (m: number) => string): string {
  const a = c.k === 'sleep' ? hours(c.from) : c.from; const b = c.k === 'sleep' ? hours(c.to) : c.to;
  return t(`review.change.${c.k}${c.dir === 'up' ? 'Up' : 'Down'}`, { from: a, to: b });
}

/** One neutral line with plain counts, e.g. "After cannabis you remembered dreams 2 of 9 times, compared with 6 of 12." */
export function patternText(p: Pattern, t: T, hours: (m: number) => string): string {
  const a = p.withHabit, b = p.without, when = t(`patterns.when.${p.habit}`);
  const num = (g: typeof a) => (p.outcome === 'sleep' ? hours(Math.round(g.value ?? 0)) : g.value);
  return t(`patterns.${p.outcome}`, { when, na: a.n, nb: b.n, ha: a.hits, hb: b.hits, a: num(a), b: num(b) });
}

/** The review body: wins, a few facts, changes versus before, one gentle next step with its Why?. Every part is omitted when it has no data. */
export function ReviewView({ review, dna }: { review: Review; dna: DnaRec[] }) {
  const { t: tr } = useTranslation();
  const t = tr as unknown as T;
  const hours = useHours();
  const [why, setWhy] = useState(false);
  const focus: Focus | undefined = review.focus;
  const focusLine = focus ? (focus.k === 'gap' ? t('review.focus.gap', { n: t(`food.nutrient.${focus.nutrient}`), l: lowerFirst(t(`food.nutrient.${focus.nutrient}`)) }) : t('review.focus.sleep', { h: hours(focus.minutes) })) : null;
  return (
    <SortableStack pageId="review" className="ui-stack" items={[
      ...(review.wins.length > 0 ? [{ id: 'wins', node: (
        <Card className="ui-stack" data-testid="review-wins">
          <div className="ui-card__title">{t('review.winsTitle')}</div>
          <ul className="review__list">{review.wins.map((w) => <li key={w.k} className="review__win"><Check className="nav-icon" aria-hidden="true" /><span>{winText(w, t)}</span></li>)}</ul>
        </Card>) }] : []),
      { id: 'stats', node: (
      <Card className="ui-stack" data-testid="review-stats">
        <ul className="review__list">
          {review.stats.map((s) => { const r = statRow(s, t, hours); return (
            <li key={s.k} className="review__stat"><span className="review__label">{r.label}</span><span className="review__value">{r.value}</span>{r.sub && <span className="ui-muted review__sub">{r.sub}</span>}</li>
          ); })}
        </ul>
      </Card>) },
      ...(review.changes.length > 0 ? [{ id: 'changes', node: (
        <Card className="ui-stack" data-testid="review-changes">
          <div className="ui-card__title">{t('review.changesTitle')}</div>
          <ul className="review__list">{review.changes.map((c) => <li key={c.k}>{changeText(c, t, hours)}</li>)}</ul>
        </Card>) }] : []),
      ...(review.patterns.length > 0 ? [{ id: 'patterns', node: (
        <Card className="ui-stack" data-testid="review-patterns">
          <div className="ui-card__title">{t('patterns.title')}</div>
          <ul className="review__list">{review.patterns.map((p) => <li key={p.habit} data-habit={p.habit} data-outcome={p.outcome}>{patternText(p, t, hours)}</li>)}</ul>
          <p className="ui-muted">{t('patterns.note')}</p>
        </Card>) }] : []),
      ...(focusLine ? [{ id: 'focus', node: (
        <Card className="ui-stack" data-testid="review-focus">
          <div className="ui-card__title">{t('review.focusTitle')}</div>
          <p>{focusLine}</p>
          {dna.length > 0 && <Disclosure open={why} onToggle={() => setWhy(!why)} testId="review-why">{t('review.why')}</Disclosure>}
          {why && dna.map((r) => <p key={r.id} className="ui-muted">{t('review.focus.dna', { line: t(`dna.val.${r.value}`), genes: [...new Set(r.why.map((w) => w.gene))].join(', '), evidence: t(`dna.evidence.${r.evidence}`).toLowerCase() })}</p>)}
        </Card>) }] : []),
    ]} />
  );
}
