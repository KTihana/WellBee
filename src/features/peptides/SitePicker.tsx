import { useTranslation } from 'react-i18next';
import type { InjectionSite } from '../../lib/db/peptide-entities.ts';
import { SITE_SPOT, SITES } from '../../lib/peptides.ts';
import './strings.ts';
import './peptides.css';

/** One symmetric outline: head, torso, two arms and two legs, joined, one stroke. */
const OUTLINE = [
  'M48 38 L72 38 Q80 38 80 46 L80 118 Q60 128 40 118 L40 46 Q40 38 48 38 Z', // torso
  'M80 46 Q96 46 100 62 L104 110 L94 112 L88 70 L80 64', // arm, viewer's right
  'M40 46 Q24 46 20 62 L16 110 L26 112 L32 70 L40 64', // arm, viewer's left
  'M40 118 L44 184 L58 184 L60 124 L62 184 L76 184 L80 118', // legs
].join(' ');

/** A body outline seen from the front (her left is on your right, with a small L and R) and the six places to inject. Tap one; the suggested one carries a ring. The choice is named underneath in a reserved line. */
export function SitePicker({ value, onChange, suggested }: { value?: InjectionSite; onChange: (s: InjectionSite) => void; suggested: InjectionSite }) {
  const { t } = useTranslation();
  return (
    <div className="site" data-testid="site-picker">
      <svg className="site__svg" viewBox="0 0 120 190" role="group" aria-label={t('pept.sheet.site')}>
        <g className="site__body" aria-hidden="true">
          <circle cx="60" cy="18" r="13" />
          <path d={OUTLINE} />
        </g>
        <text className="site__side" x="6" y="100" aria-hidden="true">R</text>
        <text className="site__side" x="114" y="100" aria-hidden="true">L</text>
        {SITES.map((s) => {
          const p = SITE_SPOT[s], on = value === s;
          return (
            <g key={s} className="site__spot" data-on={on || undefined} data-suggested={s === suggested || undefined} role="button" tabIndex={0} aria-pressed={on} aria-label={t(`pept.site.${s}`)}
              onClick={() => onChange(s)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChange(s); } }} data-testid={`site-${s}`}>
              <circle className="site__hit" cx={p.x} cy={p.y} r="15" />
              {s === suggested && <circle className="site__ring" cx={p.x} cy={p.y} r="11" />}
              <circle className="site__dot" cx={p.x} cy={p.y} r="7" />
            </g>
          );
        })}
      </svg>
      <p className="site__name" data-testid="site-name">{value ? t(`pept.site.${value}`) : ' '}{value && value === suggested ? ` · ${t('pept.sheet.suggested')}` : ''}</p>
    </div>
  );
}
