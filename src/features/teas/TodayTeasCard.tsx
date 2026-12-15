import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ChevronRight, CloudSun, Moon, Plus, Sun, Sunrise, X } from 'lucide-react';
import { Card } from '../../components/ui';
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
import { teaColorFor } from './TeaCupIcon.tsx';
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
        limit: 2,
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
    <Card className="tea-today-card" data-testid="today-teas">
      <header className="tea-today__head">
        <div className="tea-today__title-col">
          <h2 className="tea-today__title">{t('tea.todayCard.title')}</h2>
          <span className="tea-today__cups" data-testid="today-teas-count">
            {t('tea.todayCard.cupsToday', { count: dayCups.length })}
          </span>
        </div>
        <Link to="/nutrition/teas" className="tea-today__shelf-btn" aria-label={t('tea.todayCard.shelfLink')}>
          <span>{t('tea.todayCard.shelfBtn')}</span>
          <ChevronRight className="nav-icon" aria-hidden="true" />
        </Link>
      </header>

      <div className="tea-today__rec" data-testid="today-teas-rec" data-slot={rec.slot}>
        <div className="tea-today__slot-row">
          <SlotIcon className="tea-today__slot-icon" aria-hidden="true" />
          <span className="tea-today__slot-label">{t(`tea.todayCard.slotLabel.${rec.slot}`)}</span>
          <span className="tea-today__slot-hint">
            {rec.caffeineFreeOnly && rec.slot !== 'evening'
              ? t('tea.todayCard.shortCutoff', { time: sleepWin.caffeine.time })
              : t(`tea.todayCard.shortHint.${rec.slot}`)}
          </span>
        </div>

        {rec.picks.length > 0 ? (
          <div className="tea-today__tiles" data-testid="today-teas-picks">
            {rec.picks.map((item) => {
              const meta = item.tea ?? inferTeaMeta(item.name);
              const color = teaColorFor(item.name, meta.teaType);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="tea-today__tile"
                  onClick={() => logCup(item)}
                  aria-label={`${t('tea.brewBtn')} ${item.name}`}
                  data-testid="today-tea-pick"
                >
                  <span className="tea-today__tile-top">
                    <span className="tea-today__swatch" style={{ background: color }} aria-hidden="true" />
                    <span className="tea-today__plus" aria-hidden="true">
                      <Plus className="nav-icon" />
                    </span>
                  </span>
                  <span className="tea-today__tile-text">
                    <span className="tea-today__tile-name">{item.name}</span>
                    <span className="tea-today__tile-caff">{t(`tea.caff.${meta.caffeine}`)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="ui-muted tea-rec__empty">
            {teas.length === 0 ? t('tea.todayCard.emptyShelf') : t('tea.todayCard.noMatch')}
          </p>
        )}
      </div>

      {otherTeas.length > 0 && (
        <div className="tea-today__shelf">
          <span className="tea-today__shelf-lbl">{t('tea.todayCard.yourShelf')}</span>
          <div className="tea-today__pills">
            {visibleOthers.map((item) => (
              <button
                key={item.id}
                type="button"
                className="tea-today__pill"
                onClick={() => logCup(item)}
                data-testid="today-tea-chip"
              >
                <Plus className="tea-today__pill-ico" aria-hidden="true" />
                <span>{item.name}</span>
              </button>
            ))}
            {otherTeas.length > 6 && (
              <button
                type="button"
                className="tea-today__pill"
                onClick={() => setShowAll((v) => !v)}
              >
                {showAll ? t('tea.todayCard.showLess') : t('tea.todayCard.showMore', { count: otherTeas.length - 6 })}
              </button>
            )}
          </div>
        </div>
      )}

      {dayCups.length > 0 && (
        <div className="tea-today__logged" data-testid="today-teas-list">
          {dayCups.map((cup) => (
            <div key={cup.id} className="tea-today__cup">
              <div className="tea-today__cup-meta">
                {cup.time ? <span className="tea-today__cup-time">{cup.time}</span> : null}
                <span className="tea-today__cup-name">{cup.name}</span>
              </div>
              <button
                type="button"
                className="tea-today__rm"
                aria-label={t('tea.removeCup', { name: cup.name })}
                onClick={() => void removeEntry(cup.id)}
                data-testid="today-tea-remove"
              >
                <X className="nav-icon" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
