import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { Card, DnaBadge, Segmented } from '../../components/ui';
import { DEFAULT_GOAL_GLASSES, MAX_GOAL_GLASSES, MIN_GOAL_GLASSES } from '../water/glasses';
import { useWaterGoal } from '../water/useWaterGoal';
import { useDnaTargetProfile } from '../dna/useDnaTargets';
import { dnaWaterGoal } from '../water/dnaGoal';
import '../water/strings';
import { lenText } from '../sleep/format';
import { useSleepGoal } from '../sleep/useSleepGoal';
import '../sleep/strings';
import { DEFAULTS as SLEEP_DEFAULTS, GOAL_MAX, GOAL_MIN, GOAL_STEP } from '../../lib/sleep';
import { GoalRows } from '../goals/GoalRows';
import { useSettings, type PregnancyMode } from '../../store/settings';
import './strings';

const MODES: { value: PregnancyMode; key: string }[] = [{ value: 'off', key: 'pregOff' }, { value: 'trying', key: 'pregTrying' }, { value: 'pregnant', key: 'pregPregnant' }];

interface TileProps { id: string; title: string; value: string; less: string; more: string; onLess: () => void; onMore: () => void; minDis: boolean; maxDis: boolean; rec: string; differs: boolean; onUseRec: () => void; badge?: React.ReactNode }

/** One goal as one compact row: name, then round - / + around the value. A one-tap "Use {value}" appears under the value only when yours differs from the recommendation (same row height either way). */
function GoalTile({ id, title, value, less, more, onLess, onMore, minDis, maxDis, rec, differs, onUseRec, badge }: TileProps) {
  const { t } = useTranslation();
  return (
    <div className="goal-row" data-testid={`goal-${id}`}>
      <div className="goal-row__title">{title}{badge}</div>
      <div className="goal-row__step">
        <button type="button" className="icon-btn" aria-label={less} disabled={minDis} onClick={onLess} data-testid={`${id}-goal-minus`}><Minus className="nav-icon" aria-hidden="true" /></button>
        <span className="goal-row__val">
          <span className="goal-row__n" data-testid={`${id}-goal`}>{value}</span>
          {differs && <button type="button" className="goal-row__use" onClick={onUseRec} data-testid={`${id}-goal-use`}>{t('customize.useShort', { value: rec })}</button>}
        </span>
        <button type="button" className="icon-btn" aria-label={more} disabled={maxDis} onClick={onMore} data-testid={`${id}-goal-plus`}><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
    </div>
  );
}

/** Customize > My goals: water and sleep (synced prefs), then her own goals with milestones. */
export function GoalsCard() {
  const { t } = useTranslation();
  const s = useSettings();
  const { glasses, manual, dna } = useWaterGoal();
  const dnaRec = dnaWaterGoal(useDnaTargetProfile());
  const waterRec = dnaRec ? dnaRec.glasses : DEFAULT_GOAL_GLASSES;
  const sleep = useSleepGoal();
  const sleepRec = SLEEP_DEFAULTS.targetMin;
  const wv = (n: number) => t('water.goalValue', { count: n });
  return (
    <Card className="ui-stack" data-testid="customize-goals">
      <div className="ui-card__title">{t('customize.goals')}</div>
      <div className="goals">
        <GoalTile id="water" title={t('customize.water')} value={wv(glasses)} less={t('water.goalLess')} more={t('water.goalMore')}
          onLess={() => s.setWaterGoalGlasses(glasses - 1)} onMore={() => s.setWaterGoalGlasses(glasses + 1)} minDis={glasses <= MIN_GOAL_GLASSES} maxDis={glasses >= MAX_GOAL_GLASSES}
          rec={wv(waterRec)} differs={manual && glasses !== waterRec} onUseRec={() => s.setWaterGoalGlasses(null)}
          badge={dna && !manual ? <DnaBadge markers={dna.markers} from={wv(dna.from)} to={wv(glasses)} /> : undefined} />
        <GoalTile id="sleep" title={t('customize.sleep')} value={lenText(t, sleep)} less={t('sleep.week.goalLess')} more={t('sleep.week.goalMore')}
          onLess={() => s.setSleepGoalMin(sleep - GOAL_STEP)} onMore={() => s.setSleepGoalMin(sleep + GOAL_STEP)} minDis={sleep <= GOAL_MIN} maxDis={sleep >= GOAL_MAX}
          rec={lenText(t, sleepRec)} differs={sleep !== sleepRec} onUseRec={() => s.setSleepGoalMin(null)} />
        <GoalRows />
      </div>
    </Card>
  );
}

/** Customize > Pregnancy: its own card (synced pref). */
export function PregnancyCard() {
  const { t } = useTranslation();
  const s = useSettings();
  return (
    <Card className="ui-stack" data-testid="customize-pregnancy">
      <div className="ui-card__title">{t('customize.pregnancy')}</div>
      <Segmented label={t('customize.pregnancy')} value={s.pregnancy} onChange={s.setPregnancy} options={MODES.map((m) => ({ value: m.value, label: t(`settings.${m.key}`) }))} />
    </Card>
  );
}
