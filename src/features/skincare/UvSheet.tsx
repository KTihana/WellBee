import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CloseButton, Button, ListRow, SeeLink } from '../../components/ui';
import { cloudsCutUv, NUDGE_AT, uvCategory, uvLevel, type UvSummary } from '../../lib/uv.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { useUv, type LocateResult } from './uvStore.ts';
import './uvStrings.ts';

const pad = (n: number) => String(n).padStart(2, '0');
const hh = (h: number) => `${pad(h)}:00`;
const MIN_SCALE = 5; // the tallest bar is today's peak (at least UV 5, so a quiet day looks quiet)

/** The UV sheet (opened from the Today chip): now, peak with its hour, an hourly bar row for daylight, one short line, credit, link to the routine. */
export function UvSheet({ open, onClose, summary }: { open: boolean; onClose: () => void; summary: UvSummary | null }) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="uv-title">
      {open && <Body onClose={onClose} s={summary} />}
    </Sheet>
  );
}

function Body({ onClose, s }: { onClose: () => void; s: UvSummary | null }) {
  const { t } = useTranslation();
  const loc = useUv((x) => !!x.loc);
  const at = useUv((x) => x.data?.at);
  const denied = useUv((x) => x.denied);
  const [res, setRes] = useState<LocateResult | null>(null);
  const why = res === 'unsupported' ? 'unsupported' : res === 'error' ? 'error' : denied || res === 'denied' ? 'denied' : null;
  const cat = (n: number) => t(`uv.cat.${uvCategory(n)}`);
  return (
    <div className="sheet__body uv-sheet" data-testid="uv-sheet">
      <div className="sheet__head">
        <h2 id="uv-title" className="ui-card__title">{t('uv.title')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {s ? (
        <>
          <div>
            <ListRow label={t('uv.now')} value={`${uvLevel(s.now)} · ${cat(s.now)}`} />
            <ListRow label={t('uv.peak')} value={t('uv.peakAt', { n: uvLevel(s.peak), time: hh(s.peakHour) })} />
          </div>
          <div className="uv-bars" role="img" aria-label={t('uv.hourly')} data-testid="uv-bars">
            {s.hours.map((h) => (
              <span key={h.hour} className="uv-bars__col" data-now={h.hour === s.nowHour ? '' : undefined}>
                <span className="uv-bars__bar" style={{ height: `${Math.max(4, Math.min(100, (h.uv / Math.max(MIN_SCALE, s.peak)) * 100))}%` }} />
              </span>
            ))}
          </div>
          <div className="uv-bars__ends ui-muted" aria-hidden="true"><span>{hh(s.hours[0]?.hour ?? 0)}</span><span>{hh(s.hours[s.hours.length - 1]?.hour ?? 0)}</span></div>
          <div className="ui-stack">
            {cloudsCutUv(s) && <p className="sheet__note ui-muted">{t('uv.clouds')}</p>}
            {uvLevel(Math.max(s.now, s.ahead)) >= NUDGE_AT && <p className="sheet__note ui-muted">{t('uv.who')}</p>}
          </div>
        </>
      ) : (
        <div className="ui-stack">
          {loc ? <p className="sheet__note ui-muted">{t('uv.noData')}</p> : <Button variant="primary" onClick={() => void useUv.getState().locate().then(setRes)} data-testid="uv-locate">{t('uv.locate')}</Button>}
          {why && <p className="sheet__note ui-muted">{t(`uv.${why}`)}</p>}
        </div>
      )}
      <SeeLink to="/skincare" onClick={onClose}>{t('uv.routine')}</SeeLink>
      <p className="uv-credit ui-muted">
        {at ? `${t('uv.updated', { time: new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) })} · ` : ''}{t('uv.credit')}
      </p>
    </div>
  );
}
