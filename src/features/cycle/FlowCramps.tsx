import { useTranslation } from 'react-i18next';
import { MOOD_ICONS } from '../../components/ui/FaceIcons.tsx';
import { FaceRow } from '../../components/ui/FaceRow.tsx';
import { Segmented } from '../../components/ui/Segmented.tsx';
import type { DateKey } from '../../lib/db/entities.ts';
import { MOOD_SCALE } from '../today/scales.ts';
import { setCramps, setFlowAnswer, setFlowColour } from './actions.ts';
import { ColourRow } from './ColourRow.tsx';
import { CRAMP_KEYS, CRAMP_LEVELS, crampsOf, FLOW_ANSWERS, flowAnswerOf, hasFlow } from './dayLevels.ts';
import { useCycle } from './store.ts';
import './strings.ts';

/**
 * The two daily period questions for one day: flow (none .. heavy) and cramps (none .. severe, the same five mood faces as the Today check-ins).
 * One tap saves, the picked answer changes in place, tapping it again clears it. Both are optional.
 */
export function FlowCramps({ date }: { date: DateKey }) {
  const { t } = useTranslation();
  const { days } = useCycle();
  const day = days.find((d) => d.date === date);
  const flow = flowAnswerOf(day);
  const cramps = crampsOf(day);
  return (
    <>
      <div className="daylog__group">
        <div className="daylog__label">{t('cycle.log.flow')}</div>
        <Segmented className="seg--fit" label={t('cycle.log.flow')} value={flow ?? ('' as never)} onChange={(v) => void setFlowAnswer(date, v)} testId="flow-answer"
          options={FLOW_ANSWERS.map((k) => ({ value: k, label: t(`cycle.flowAnswer.${k}`), testId: `flow-${k}` }))} />
      </div>
      <div className="daylog__group">
        <div className="daylog__label">{t('cycle.log.colour')}</div>
        <ColourRow value={day?.flowColour} enabled={hasFlow(day)} onPick={(c) => void setFlowColour(date, c)} />
      </div>
      <div className="daylog__group">
        <div className="daylog__label">{t('cycle.log.cramps')}</div>
        <FaceRow className="emoji-row--compact emoji-row--fill" label={t('cycle.log.cramps')} selected={cramps === undefined ? undefined : String(cramps)} onPick={(id) => void setCramps(date, Number(id) as (typeof CRAMP_LEVELS)[number])}
          options={CRAMP_LEVELS.map((n) => { const m = MOOD_SCALE[n]; const Icon = MOOD_ICONS[m.key]; return { id: String(n), icon: <Icon />, label: t(`cycle.cramps.${CRAMP_KEYS[n]}`), colour: m.colour, ink: m.ink, testId: `cramps-${n}` }; })} />
      </div>
    </>
  );
}
