import { useTranslation } from 'react-i18next';
import { Card, DaySwitcher, SortableStack } from '../../components/ui';
import { scalpSessionsOf } from '../../lib/hair/scalpNeedling.ts';
import scalpGuide from '../../lib/hair/scalp-microneedling-guide.json';
import { useLog } from '../../lib/log';
import { Block, Fold, Steps, Why, type Evidence, type L } from '../skincare/guideParts.tsx';
import { NeedleDepths, type Guide } from '../skincare/NeedleGuide.tsx';
import { SessionsCard } from '../skincare/NeedleSessions.tsx';
import { RednessCard } from '../skincare/RednessCard.tsx';
import { NeedleCard } from '../skincare/TreatmentsCard.tsx';
import { useHair } from './hooks.ts';
import { scalpNeedleApi } from './needleActions.ts';
import { useSelectedHairDay } from './HairTabs.tsx';
import './needleStrings.ts';
import '../skincare/moreStrings.ts';

interface ScalpGuide extends Guide { minoxidil?: L[]; good?: L[]; evidence?: Evidence[] }
const G = scalpGuide as unknown as ScalpGuide;

/** How the studies did it, minoxidil timing and what to know: all folded, each line sourced in "Why?". */
function ScalpGuideCard() {
  const { t } = useTranslation();
  return (
    <Card className="rt-guide ui-stack" data-testid="hair-needle-guide">
      <div className="ui-card__title">{t('skin.treat.guideMore')}</div>
      {!!G.steps?.length && <Fold title={t('hair.needle.stepsTitle')} testId="hair-needle-steps"><Steps items={G.steps} /></Fold>}
      <Block title={t('hair.needle.minoxidilTitle')} items={G.minoxidil ?? []} testId="hair-needle-minoxidil" />
      <Block title={t('hair.needle.goodTitle')} items={G.good ?? []} />
      <Why evidence={G.evidence ?? []} testId="hair-needle-why" />
    </Card>
  );
}

/** Hair care › Microneedling: scalp microneedling for hair growth (sessions in hairLog, apart from the face sessions). */
export function HairNeedlingTab() {
  const { t } = useTranslation();
  const hair = useHair();
  const [selectedDay, setSelectedDay] = useSelectedHairDay(hair.today);
  const log = useLog('hairLog');
  const sessions = scalpSessionsOf(log.items);
  const last = sessions[0];
  return (
    <>
      <DaySwitcher day={selectedDay} today={hair.today} onChange={setSelectedDay} data-testid="hair-needling-day" />
      <SortableStack pageId="haircare.needling" className="rt-cols" testId="hair-needling-tab" items={[
        { id: 'needling', node: <NeedleCard today={selectedDay} actualToday={hair.today} sessions={sessions} api={scalpNeedleApi} testId="hair-needle" /> },
        { id: 'redness', node: <RednessCard today={selectedDay} sessions={sessions} api={scalpNeedleApi} /> },
        { id: 'sessions', node: <SessionsCard sessions={sessions} today={hair.today} selectedDate={selectedDay} last={last} api={scalpNeedleApi} /> },
        { id: 'depths', node: <NeedleDepths depth={last?.depth} guide={G} note={t('hair.needle.note')} /> },
        { id: 'guide', node: <ScalpGuideCard /> },
      ]} />
    </>
  );
}
