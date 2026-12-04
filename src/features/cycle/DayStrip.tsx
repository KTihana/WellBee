import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseOn } from '../../lib/cycle.ts';
import type { CycleModel } from '../../lib/cycle.ts';
import type { CycleDay, DateKey } from '../../lib/db/entities.ts';
import { addDays } from '../../lib/recurrence.ts';
import { dayLogged } from './dayLevels.ts';
import './strings.ts';

const BEFORE = 10, AFTER = 10, TOTAL = BEFORE + 1 + AFTER;

function parts(lang: string, key: DateKey) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return { weekday: new Intl.DateTimeFormat(lang === 'hr' ? 'hr-HR' : 'en-GB', { weekday: 'narrow' }).format(date), n: d };
}

/** Recent and predicted days in one scrollable row, centred on today. Past days and today open their log; predicted days are dashed. */
export function DayStrip({ model, days, today, onPick }: { model: CycleModel; days: CycleDay[]; today: DateKey; onPick: (d: DateKey) => void }) {
  const { t, i18n } = useTranslation();
  const row = useRef<HTMLDivElement>(null);
  // Whole cells only: an odd number that fits the row (cells at least the tap size), so today is in the middle and neither edge cuts a cell.
  useLayoutEffect(() => {
    const el = row.current; if (!el) return;
    const fit = () => {
      const cell = parseFloat(getComputedStyle(el).getPropertyValue('--cell-min')) || 44;
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      let n = Math.max(3, Math.floor((el.clientWidth + gap) / (cell + gap)));
      if (n % 2 === 0) n -= 1;
      n = Math.min(n, TOTAL);
      el.style.setProperty('--n', String(n));
      const cells = [...el.children] as HTMLElement[];
      const idx = cells.findIndex((c) => c.hasAttribute('data-today'));
      if (idx >= 0 && cells.length > 1) el.scrollLeft = Math.max(0, (idx - (n - 1) / 2) * (cells[1].offsetLeft - cells[0].offsetLeft));
    };
    fit(); const raf = requestAnimationFrame(fit);
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [today]);
  const keys = Array.from({ length: BEFORE + 1 + AFTER }, (_, i) => addDays(today, i - BEFORE));
  return (
    <div className="cycle-strip" ref={row} role="list" aria-label={t('cycle.strip')} data-testid="cycle-strip">
      {keys.map((k) => {
        const info = phaseOn(model, k);
        const logged = days.some((d) => d.date === k && dayLogged(d));
        const { weekday, n } = parts(i18n.language, k);
        const future = k > today;
        const cls = ['cycle-day', info?.period && 'cycle-day--period', info?.predictedPeriod && 'cycle-day--expected', info?.fertile && !info.period && !info.predictedPeriod && 'cycle-day--fertile', info?.ovulation && !info.period && !info.predictedPeriod && 'cycle-day--ovulation', k === today && 'cycle-day--today'].filter(Boolean).join(' ');
        return (
          <button key={k} type="button" role="listitem" className={cls} disabled={future} onClick={() => onPick(k)} data-cyc={info && !info.period && !info.predictedPeriod && !info.fertile && !info.ovulation ? info.phase : undefined} data-today={k === today ? '' : undefined} data-date={k}
            aria-label={`${n}${info ? `, ${t(`cycle.phaseLong.${info.phase}`)}` : ''}${logged ? `, ${t('cycle.log.logged')}` : ''}`}>
            <span className="cycle-day__wd">{weekday}</span>
            <span className="cycle-day__n">{n}</span>
            <span className="cycle-day__mark" data-on={logged ? '' : undefined} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
