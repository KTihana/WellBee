import { useTranslation } from 'react-i18next';
import { Card, FaceRow, MOOD_ICONS } from '../../components/ui';
import { holdNext, REDNESS, REDNESS_FACE, rednessDue, type Redness, type TreatmentEntry } from '../../lib/skin/treatments.ts';
import { MOOD_SCALE } from '../today/scales.ts';
import type { Skin } from './hooks.ts';
import { skinNeedleApi, type NeedleApi } from './needleApi.ts';
import './moreStrings.ts';

/** The redness faces for one day after a session (the shared faces; selected = black; the same tap clears it) and the calm "hold the next session" note. */
export function RednessFaces({ session, offset, api = skinNeedleApi }: { session: TreatmentEntry; offset: number; api?: NeedleApi }) {
  const { t } = useTranslation();
  const cur = session.redness?.[String(offset)] as Redness | undefined;
  return (
    <>
      <FaceRow className="emoji-row--4" label={t('skin.treat.redTitle')} selected={cur} onPick={(id) => void api.setRedness(session.id, offset, id === cur ? null : (id as Redness))}
        options={REDNESS.map((r) => { const m = MOOD_SCALE.find((x) => x.key === REDNESS_FACE[r])!; const Icon = MOOD_ICONS[m.key]; return { id: r, icon: <Icon />, label: t(`skin.treat.rd.${r}`), colour: 'var(--color-black)', ink: 'var(--color-on-dark)', testId: `skin-red-${r}` }; })} />
      {holdNext(session) && <p className="ui-muted" data-testid="skin-red-hold">{t('skin.treat.hold')}</p>}
    </>
  );
}

/** The one-tap redness check, open from the day of a microneedling session to two days after (Today and Microneedling tabs). */
export function RednessCard({ skin, className = '', today, sessions, api = skinNeedleApi }: { skin?: Skin; className?: string; today?: string; sessions?: TreatmentEntry[]; api?: NeedleApi }) {
  const { t } = useTranslation();
  const due = rednessDue(sessions ?? skin?.treatments ?? [], today ?? skin?.today ?? '');
  if (!due) return null;
  return (
    <Card className={`skin-redness ui-stack ${className}`.trim()} data-testid="skin-redness" data-card="skin-redness">
      <div className="rt-head"><div className="ui-card__title">{t('skin.treat.redTitle')}</div><span className="rt-head__sub">{t('skin.treat.redDay', { count: due.offset })}</span></div>
      <RednessFaces session={due.session} offset={due.offset} api={api} />
    </Card>
  );
}
