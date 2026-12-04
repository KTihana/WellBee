import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';

/** Energy of one bar by source, in kcal: protein, carbs, fat, and `rest` (energy the macros do not explain: unknown macros, alcohol). */
export interface MacroKcal { p: number; c: number; f: number; rest?: number }
export type MacroBarSize = 'bar' | 'thin' | 'column';

interface Props extends MacroKcal {
  /** goal marker position in kcal (omit for none) */
  goal?: number;
  /** kcal at full length of the bar; default = the larger of the bar and the goal (a bar without a goal fills its whole length) */
  scale?: number;
  orientation?: 'horizontal' | 'vertical';
  size?: MacroBarSize;
  /** accessible name, e.g. "Today: 1,280 kcal, protein 24%, ..." */
  label: string;
  testId?: string;
  className?: string;
}

const pct = (v: number) => `${Math.max(0, Math.min(100, v)).toFixed(2)}%`;

/**
 * The one protein / carbs / fat bar. Segments are in a fixed order (protein, carbs, fat), colours come from the `--macro-*` theme tokens
 * (mono: black / grey / light grey). With a goal, a marker crosses the bar at the goal; whatever lies past it is the overshoot, drawn hatched and
 * ended by a solid cap, so it reads without colour. Used for today's split, the week / month history and every meal header.
 */
export function StackedMacroBar({ p, c, f, rest = 0, goal, scale, orientation = 'horizontal', size = 'bar', label, testId, className = '' }: Props) {
  const total = p + c + f + rest;
  const full = Math.max(scale ?? Math.max(total, goal ?? 0), 1);
  const segs = ([['p', p], ['c', c], ['f', f], ['rest', rest]] as const).filter(([, v]) => v > 0);
  const over = goal != null && total > goal * 1.0001;
  const vertical = orientation === 'vertical';
  // a column is outlined around the bar itself (its height is the day's energy), so its segments are shares of the bar, not of the scale
  const col = size === 'column';
  const denom = col ? Math.max(total, 1) : full;
  const style = {
    '--tot': pct((total / full) * 100),
    '--goal': goal != null ? pct((goal / full) * 100) : undefined,
    '--to': col ? '100%' : pct((total / full) * 100),
    '--span': over ? pct(((total - goal!) / denom) * 100) : undefined,
  } as CSSProperties;
  return (
    <div className={`mbar mbar--${vertical ? 'v' : 'h'} mbar--${size}${className ? ` ${className}` : ''}`} role="img" aria-label={label} data-over={over || undefined} data-empty={total <= 0 || undefined} data-testid={testId} style={style}>
      <div className="mbar__track">
        {segs.map(([k, v]) => <span key={k} className={`mbar__seg mbar__seg--${k}`} data-seg={k} style={{ '--len': pct((v / denom) * 100) } as CSSProperties} />)}
        {over && <span className="mbar__over" aria-hidden="true" />}
        {over && <span className="mbar__cap" aria-hidden="true" />}
      </div>
      {goal != null && <span className="mbar__goal" aria-hidden="true" />}
    </div>
  );
}

/** The key to the three colours (protein, carbs, fat). With `shares` the percentages are shown next to the names. */
export function MacroLegend({ shares, quiet, hidden, className = '' }: { shares?: { p: number; c: number; f: number }; /** keep the room for the percentages but hide them (nothing eaten yet), so the legend never changes size */ quiet?: boolean; /** the split is not known (fewer than two macros have data): the whole key is invisible but keeps its room */ hidden?: boolean; className?: string }) {
  const { t } = useTranslation();
  const items = [['p', t('food.protein')], ['c', t('food.carbs')], ['f', t('food.fat')]] as const;
  return (
    <ul className={`mlegend ui-muted${quiet ? ' mlegend--quiet' : ''}${hidden ? ' mlegend--hidden' : ''}${className ? ` ${className}` : ''}`} data-testid="macro-legend" aria-hidden={hidden || undefined}>
      {items.map(([k, name]) => (
        <li key={k} className="mlegend__item">
          <span className={`mlegend__dot mbar__seg--${k}`} aria-hidden="true" />
          {name}{shares ? <span className="mlegend__pct" aria-hidden={quiet || undefined}>{`${shares[k]}\u00a0%`}</span> : null}
        </li>
      ))}
    </ul>
  );
}
