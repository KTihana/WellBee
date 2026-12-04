import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, Droplet, Droplets } from 'lucide-react';
import { Card, Tick } from '../../components/ui';
import { SCALP, type Scalp } from '../../lib/hair/learn.ts';
import './strings.ts';

const SCALP_ICONS = {
  fresh: Sparkles,
  bit: Droplet,
  oily: Droplets,
} as const;

const SCALP_COLORS: Record<Scalp, { colour: string; ink: string }> = {
  fresh: { colour: 'var(--mood-great)', ink: 'var(--mood-great-ink)' },
  bit: { colour: 'var(--mood-okay)', ink: 'var(--mood-okay-ink)' },
  oily: { colour: 'var(--mood-low)', ink: 'var(--mood-low-ink)' },
};

/**
 * Friendly 3-choice scalp check-in: Fresh, A bit oily, or Oily.
 * Uses large touch buttons with icons and mood colors; one tap logs, same tap clears.
 */
export function ScalpRow({ cur, onPick }: { cur?: Scalp; onPick: (s: Scalp | null) => void }) {
  const { t } = useTranslation();
  return (
    <div className="emoji-row emoji-row--3" role="group" aria-label={t('hair.scalp.title')} data-testid="hair-scalp">
      {SCALP.map((s) => {
        const Icon = SCALP_ICONS[s];
        const active = cur === s;
        const c = SCALP_COLORS[s];
        return (
          <button
            key={s}
            type="button"
            className="emoji-btn"
            aria-pressed={active}
            onClick={() => onPick(active ? null : s)}
            data-testid={`hair-scalp-${s}`}
            style={{ '--mood': c.colour, '--mood-ink': c.ink } as CSSProperties}
          >
            <span className="emoji-btn__face" aria-hidden="true"><Icon className="nav-icon" /></span>
            <span className="emoji-btn__label">{t(`hair.scalp.${s}`)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Dedicated Card for Scalp Check-In + 1-tap Scalp massage check */
export function ScalpCard({ cur, onPick, massage, onToggleMassage }: { cur?: Scalp; onPick: (s: Scalp | null) => void; massage?: boolean; onToggleMassage?: () => void }) {
  const { t } = useTranslation();
  return (
    <Card className="rt-check rt-o4 ui-stack" data-testid="hair-scalp-card" data-card="hair-scalp">
      <div className="ui-card__title">{t('hair.scalp.title')}</div>
      <ScalpRow cur={cur} onPick={onPick} />
      {onToggleMassage && (
        <div className="rt-step" role="checkbox" aria-checked={!!massage} tabIndex={0} onClick={onToggleMassage} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggleMassage(); } }} data-testid="hair-scalp-massage">
          <span onClick={(e) => e.stopPropagation()}><Tick checked={!!massage} onChange={onToggleMassage} label={t('hair.scalp.massage')} /></span>
          <span className="rt-step__text">
            <span className="rt-step__name">{t('hair.scalp.massage')}</span>
            <span className="rt-step__how">{t('hair.scalp.massageSub')}</span>
          </span>
        </div>
      )}
    </Card>
  );
}
