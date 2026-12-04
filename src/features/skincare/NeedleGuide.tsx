import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui';
import { Block, Fold, loc, Steps, Why, type Evidence, type L } from './guideParts.tsx';
import './moreStrings.ts';

export interface Guide {
  depths?: { range: string; why?: L; where?: L; use?: L; who?: string; interval?: L; /** short source, shown after the row (scalp guide: every row has one) */ cite?: string }[]; steps?: L[]; aftercare?: L[]; doNot?: L[]; seeDoctor?: L[];
  redness?: { expected?: L; concern?: L }; evidence?: Evidence[];
}
// written into src/lib/skin/microneedling-guide.json; nothing is rendered while the file is missing
const files = import.meta.glob('../../lib/skin/microneedling-guide.json', { eager: true, import: 'default' }) as Record<string, Guide>;
const G = Object.values(files)[0];
/** Croatian writes decimals with a comma and "and deeper" as "i više". */
const rangeText = (r: string, lang: string): string => (lang === 'hr' ? r.replace(/(\d)\.(\d)/g, '$1,$2').replace(/ and deeper$/i, ' i više') : r);

/** Whether a needle depth (mm) falls in a guide row's range ("0.2–0.3 mm", "0.5 mm", "1.0 mm and deeper"). */
const inRange = (range: string, mm: number): boolean => {
  const n = (range.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (!n.length) return false;
  return /deeper/i.test(range) ? mm >= n[0] : mm >= n[0] && mm <= (n[1] ?? n[0]);
};

/** The depth guide, one compact card: depth (with Home / Careful / Clinic) beside what it is for and how often; one shared "keep off" line below. The row for the last session's depth is black. */
export function NeedleDepths({ depth, guide = G, note }: { depth?: number; guide?: Guide; /** the shared line under the rows (default: the face "keep off" line) */ note?: string }) {
  const { t, i18n } = useTranslation();
  if (!guide?.depths?.length) return null;
  const lang = i18n.language;
  return (
    <Card className="rt-guide ui-stack" data-testid="skin-needle-depths">
      <div className="ui-card__title">{t('skin.treat.depthGuide')}</div>
      <div className="rt-dtable" role="table">
        {guide.depths.map((d, i) => {
          const yours = depth !== undefined && inRange(d.range, depth);
          return (
            <div key={i} className="rt-dtable__row" role="row" data-testid="skin-needle-depth">
              <div className="rt-dtable__depth" role="cell">
                <b className="rt-dtable__mm" data-yours={yours ? '' : undefined} title={yours ? t('skin.treat.yours') : undefined}>{rangeText(d.range, lang)}</b>
                {d.who && <span className="rt-dtable__tag" data-who={d.who}>{t(`skin.treat.who.${d.who}`, { defaultValue: d.who })}</span>}
              </div>
              <div className="rt-dtable__info" role="cell">
                <span className="rt-dtable__why">{loc(d.why ?? d.use, lang)}</span>
                <span className="rt-dtable__sub"><b>{t('skin.treat.colOften')}</b> {loc(d.interval, lang)}{d.cite ? <i className="rt-dtable__cite" lang="en" data-i18n-skip> ({d.cite})</i> : null}</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="rt-dtable__note" data-testid="skin-needle-keepoff">{note ?? t('skin.treat.keepOff')}</p>
    </Card>
  );
}

/** How to do it at home (numbered), "Not if", "See a doctor if", aftercare and "Why?" with sources: every part folded, one card. */
export function NeedleGuide() {
  const { t } = useTranslation();
  if (!G) return null;
  return (
    <Card className="rt-guide ui-stack" data-testid="skin-needle-guide">
      <div className="ui-card__title">{t('skin.treat.guideMore')}</div>
      {!!G.steps?.length && <Fold title={t('skin.treat.howHome')} testId="skin-needle-steps"><Steps items={G.steps} /></Fold>}
      <Block title={t('skin.treat.safeTo')} items={G.doNot ?? []} testId="skin-needle-safe" />
      <Block title={t('skin.treat.seeDoctor')} items={G.seeDoctor ?? []} />
      <Block title={t('skin.treat.aftercareTitle')} items={G.aftercare ?? []} />
      <Why evidence={G.evidence ?? []} testId="skin-needle-why" />
    </Card>
  );
}
