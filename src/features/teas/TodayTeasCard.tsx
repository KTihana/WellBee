import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CloudSun, Moon, Plus, Sun, Sunrise, X } from 'lucide-react';
import { Button, Card, Chip, SeeLink } from '../../components/ui';
import { useLog } from '../../lib/log';
import { useSectionOn } from '../../lib/sections';
import type { InventoryItem } from '../../lib/db/entities.ts';
import { inferTeaMeta } from '../../lib/teas/catalog.ts';
import { isTeaFoodEntry } from '../../lib/teas/interactions.ts';
import { recommendTeasForSlot, type TeaDaySlot } from '../../lib/teas/recommend.ts';
import { useStack } from '../supplements/hooks.ts';
import { useSleepWindow } from '../sleep/hooks.ts';
import { dayKey, timeKey } from '../water/water.ts';
import { useNow } from '../today/useNow';
import { removeEntry } from '../nutrition/actions.ts';
import { teaColorFor, TeaSwatch } from './TeaCupIcon.tsx';
import { brewTeaCup } from './actions.ts';
import './strings.ts';

const SLOT_ICON: Record<TeaDaySlot, typeof Sunrise> = {
  morning: Sunrise,
  noon: Sun,
  afternoon: CloudSun,
  evening: Moon,
};

export function TodayTeasCard({ day }: { day?: string }) {
  const { t } = useTranslation();
  const nutritionOn = useSectionOn('nutrition');
  const now = useNow();
  const date = day ?? dayKey(now);
  const nowTime = timeKey(now);

  const inv = useLog('inventory');
  const food = useLog('foodLog', { date });
  const { rows: suppRows } = useStack(date);
  const { window: sleepWin } = useSleepWindow();
  const [showAll, setShowAll] = useState(false);

  const activeSupps = useMemo(() => suppRows.map((r) => r.s), [suppRows]);

  const teas = useMemo(
    () =>
      inv.items
        .filter((i) => i.kind === 'tea')
        .sort((a, b) => {
          const fa = a.tea?.favorite ? 0 : 1;
          const fb = b.tea?.favorite ? 0 : 1;
          return fa - fb || a.name.localeCompare(b.name);
        }),
    [inv.items],
  );

  const dayCups = useMemo(
    () =>
      food.items
        .filter((f) => isTeaFoodEntry(f))
        .sort((a, b) => (b.time ?? '').localeCompare(a.time ?? '')),
    [food.items],
  );

  const rec = useMemo(
    () =>
      recommendTeasForSlot(teas, {
        hour: now.getHours(),
        timeHHMM: nowTime,
        caffeineCutoff: sleepWin.caffeine.time,
        limit: 3,
      }),
    [teas, now, nowTime, sleepWin.caffeine.time],
  );

  if (!nutritionOn) return null;

  const SlotIcon = SLOT_ICON[rec.slot];
  const pickIds = new Set(rec.picks.map((p) => p.id));
  const otherTeas = teas.filter((x) => !pickIds.has(x.id));
  const visibleOthers = showAll ? otherTeas : otherTeas.slice(0, 6);

  const logCup = (item: InventoryItem) => {
    void brewTeaCup(item, { date, supplements: activeSupps });
  };

  return (
    <Card className="ui-stack" data-testid="today-teas">
      <div className="tea-head">
        <div className="ui-card__title">{t('tea.todayCard.title')}</div>
        <div className="tea-today__right">
          {dayCups.length > 0 && (
            <span className="tea-head__meta" data-testid="today-teas-count">
              {t('tea.todayCard.cups', { count: dayCups.length })}
            </span>
          )}
          <SeeLink to="/nutrition/teas">{t('tea.todayCard.shelfLink')}</SeeLink>
        </div>
      </div>

      {/* Time-of-day recommendation box */}
      <div className="tea-rec" data-testid="today-teas-rec" data-slot={rec.slot}>
        <div className="tea-rec__head">
          <SlotIcon className="nav-icon" aria-hidden="true" />
          <span className="tea-rec__title">{t(`tea.todayCard.for.${rec.slot}`)}</span>
        </div>
        <p className="tea-rec__hint">
          {rec.caffeineFreeOnly && rec.slot !== 'evening'
            ? t('tea.todayCard.hintCutoff', { time: sleepWin.caffeine.time })
            : t(`tea.todayCard.hint.${rec.slot}`)}
        </p>
        {rec.picks.length > 0 ? (
          <div className="ui-chips" data-testid="today-teas-picks">
            {rec.picks.map((item) => {
              const tp = (item.tea ?? inferTeaMeta(item.name)).teaType;
              return (
                <Chip
                  key={item.id}
                  onClick={() => logCup(item)}
                  data-testid="today-tea-pick"
                >
                  <TeaSwatch color={teaColorFor(item.name, tp)} />
                  {item.name}
                </Chip>
              );
            })}
          </div>
        ) : (
          <p className="ui-muted tea-rec__empty">
            {teas.length === 0 ? t('tea.todayCard.emptyShelf') : t('tea.todayCard.noMatch')}
          </p>
        )}
      </div>

      {/* Quick-select any other tea from shelf */}
      {otherTeas.length > 0 && (
        <div className="tea-today__pick">
          <span className="tea-today__sub">{t('tea.todayCard.moreFromShelf')}</span>
          <div className="ui-chips">
            {visibleOthers.map((item) => (
              <Chip key={item.id} onClick={() => logCup(item)} data-testid="today-tea-chip">
                <Plus className="nav-icon" aria-hidden="true" />
                {item.name}
              </Chip>
            ))}
            {otherTeas.length > 6 && (
              <Chip onClick={() => setShowAll((v) => !v)}>
                {showAll ? t('tea.todayCard.showLess') : t('tea.todayCard.showMore', { count: otherTeas.length - 6 })}
              </Chip>
            )}
          </div>
        </div>
      )}

      {/* Cups had on this day */}
      {dayCups.length > 0 && (
        <ul className="inv__list" data-testid="today-teas-list">
          {dayCups.map((cup) => (
            <li key={cup.id} className="tea-cup-row">
              <span className="tea-cup-row__name">
                {cup.time ? <span className="tea-cup-row__time">{cup.time}</span> : null}
                <span>{cup.name}</span>
              </span>
              <Button size="sm" onClick={() => void removeEntry(cup.id)} aria-label={t('tea.remove')}>
                <X className="nav-icon" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
