import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CupSoda, Leaf, Plus, Sparkles, Timer, TriangleAlert, Droplets, X } from 'lucide-react';
import { Button, Card, Chip, Disclosure, FavoriteStar, SortableStack, SwipeRow, SwitchRow, Tick } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { useLog } from '../../lib/log';
import { useSleepWindow } from '../sleep/hooks.ts';
import type { InventoryItem, ShoppingItem, TeaType } from '../../lib/db/entities.ts';
import { cupsRemaining, formatSteep, inferTeaMeta, isTeaLow, TEA_DEFAULTS, TEA_TYPES } from '../../lib/teas/catalog.ts';
import { isTeaFoodEntry, stackTeaSummary, teaVitaminNotes, type TeaVitaminNote } from '../../lib/teas/interactions.ts';
import { useStack } from '../supplements/hooks.ts';
import { dayKey, timeKey } from '../water/water.ts';
import { afterCutoff } from '../../lib/caffeine.ts';
import { useNow } from '../today/useNow';
import { removeEntry } from '../nutrition/actions.ts';
import { SteepTimerBar, type ActiveTimer } from './SteepTimerBar.tsx';
import { TeaSheet, type TeaSheetDraft } from './TeaSheet.tsx';
import {
  addTea,
  addTeaToWishlist,
  brewTeaCup,
  buyTeaFromWishlist,
  getTeaCountsWater,
  moveTeaToWishlist,
  removeTea,
  removeTeaFromWishlist,
  setTeaCountsWater,
  toggleTeaFavorite,
  updateTea,
} from './actions.ts';
import '../scanner/strings.ts';
import './strings.ts';

const ProductPhotoScannerSheet = lazy(() => import('../scanner/ProductPhotoScannerSheet.tsx'));

type FilterKey = 'all' | 'fav' | 'caffFree' | TeaType;

function pillKeyFor(n: TeaVitaminNote): string {
  if (n.id === 'iron-space') return 'tea.pill.ironSpace';
  if (n.id === 'iron-boost' || n.id === 'iron-safe') return 'tea.pill.ironGood';
  if (n.id === 'minerals-space') return 'tea.pill.mineralsSpace';
  if (n.id === 'thyroid') return 'tea.pill.thyroid';
  if (n.id === 'mag-calm') return 'tea.pill.magCalm';
  return 'tea.pill.folate';
}

function unitText(unit: string, t: (k: string) => string): string {
  if (unit === 'bags') return t('tea.bagsUnit');
  if (unit === 'g') return t('tea.gUnit');
  return t('tea.pcsUnit');
}

export default function TeasPage() {
  const { t } = useTranslation();
  const now = useNow();
  const today = dayKey(now);
  const nowTime = timeKey(now);

  const inv = useLog('inventory');
  const list = useLog('shoppingList');
  const food = useLog('foodLog', { date: today });
  const { rows: suppRows } = useStack(today);
  const { window: sleepWin } = useSleepWindow();
  const caffeineCutoff = sleepWin.caffeine.time;
  const [whyOpen, setWhyOpen] = useState(false);

  const [quickName, setQuickName] = useState('');
  const [wishName, setWishName] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [ranOutItem, setRanOutItem] = useState<InventoryItem | null>(null);
  const [aiScan, setAiScan] = useState(false);
  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(null);
  const [countWater, setCountWater] = useState<boolean>(() => getTeaCountsWater());
  const [revealedWish, setRevealedWish] = useState<string | null>(null);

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

  const wishlist = useMemo(
    () => list.items.filter((i) => !i.checked && i.kind === 'tea'),
    [list.items],
  );

  const todayCups = useMemo(
    () =>
      food.items
        .filter((f) => isTeaFoodEntry(f))
        .sort((a, b) => (b.time ?? '').localeCompare(a.time ?? '')),
    [food.items],
  );

  const todayCaffeineMg = useMemo(
    () => Math.round(todayCups.reduce((s, f) => s + (f.nutrients?.caffeine ?? 0), 0)),
    [todayCups],
  );

  const isPastCutoff = afterCutoff(nowTime, caffeineCutoff);

  const presentTypes = useMemo(() => {
    const set = new Set<TeaType>();
    for (const x of teas) set.add((x.tea ?? inferTeaMeta(x.name)).teaType);
    return TEA_TYPES.filter((tp) => set.has(tp));
  }, [teas]);

  const filteredTeas = useMemo(() => {
    if (filter === 'all') return teas;
    if (filter === 'fav') return teas.filter((x) => x.tea?.favorite);
    if (filter === 'caffFree') return teas.filter((x) => (x.tea ?? inferTeaMeta(x.name)).caffeine === 'none');
    return teas.filter((x) => (x.tea ?? inferTeaMeta(x.name)).teaType === filter);
  }, [teas, filter]);

  const vitSummary = useMemo(() => stackTeaSummary(teas, activeSupps), [teas, activeSupps]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    void addTea({ name: quickName });
    setQuickName('');
  };

  const handleAddWish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishName.trim()) return;
    void addTeaToWishlist(wishName);
    setWishName('');
  };

  const handleBrew = async (item: InventoryItem) => {
    const res = await brewTeaCup(item, { countWater, supplements: activeSupps });
    if (res.ranOut) setRanOutItem(item);
  };

  const handleStartTimer = (item: InventoryItem) => {
    const meta = item.tea ?? inferTeaMeta(item.name);
    const sec = meta.steepSec ?? TEA_DEFAULTS[meta.teaType].steepSec;
    setActiveTimer({ item, totalSec: sec, startedAt: Date.now() });
  };

  const handleSaveSheet = (draft: TeaSheetDraft, existing: InventoryItem | null) => {
    setSheetOpen(false);
    setEditing(null);
    if (existing) {
      void updateTea(existing, {
        name: draft.name,
        brand: draft.brand || undefined,
        quantity: draft.quantity,
        unit: draft.unit,
        tea: draft.tea,
      });
    } else {
      void addTea({
        name: draft.name,
        brand: draft.brand || undefined,
        quantity: draft.quantity,
        unit: draft.unit,
        tea: draft.tea,
      });
    }
  };

  const toggleWaterSync = (next: boolean) => {
    setCountWater(next);
    setTeaCountsWater(next);
  };

  return (
    <>
      <SortableStack
        pageId="teas"
        testId="teas"
        className="inv teas"
        items={[
          {
            id: 'today',
            node: (
              <Card className="ui-stack" data-slot="1" data-testid="tea-today">
                <div className="tea-head">
                  <div className="ui-card__title">{t('tea.todayTitle')}</div>
                  {todayCups.length > 0 && (
                    <span className="tea-head__meta">
                      {t('tea.cupsToday', { count: todayCups.length })}
                      {todayCaffeineMg > 0 ? ` · ${t('tea.caffeineTotal', { mg: todayCaffeineMg })}` : ''}
                    </span>
                  )}
                </div>

                {activeTimer && (
                  <SteepTimerBar
                    timer={activeTimer}
                    onClose={() => setActiveTimer(null)}
                    onLogCup={(it) => void handleBrew(it)}
                  />
                )}

                {isPastCutoff && (
                  <div className="tea-cutoff" data-testid="tea-cutoff-note">
                    <Leaf className="nav-icon" aria-hidden="true" />
                    <span>{t('tea.afterCutoff', { time: caffeineCutoff })}</span>
                  </div>
                )}

                {todayCups.length === 0 ? (
                  <p className="ui-muted inv__none" data-testid="tea-today-empty">{t('tea.noCupsToday')}</p>
                ) : (
                  <ul className="inv__list" data-testid="tea-today-list">
                    {todayCups.map((cup) => (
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

                <SwitchRow
                  on={countWater}
                  onToggle={() => toggleWaterSync(!countWater)}
                  icon={<Droplets className="nav-icon" aria-hidden="true" />}
                  label={t('tea.countWater', { ml: 250 })}
                />
              </Card>
            ),
          },
          {
            id: 'add',
            node: (
              <Card className="ui-stack" data-slot="2" data-testid="tea-add">
                <div className="ui-card__title">{t('tea.addTitle')}</div>
                <form className="inv__add" onSubmit={handleQuickAdd}>
                  <input
                    className="ui-input"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    placeholder={t('tea.addPh')}
                    aria-label={t('tea.addTitle')}
                    autoComplete="off"
                    data-testid="tea-quick-input"
                  />
                  <Button type="submit" variant={quickName.trim() ? 'primary' : 'secondary'} disabled={!quickName.trim()} data-testid="tea-quick-add">
                    <Plus className="nav-icon" aria-hidden="true" />
                    {t('tea.addBtn')}
                  </Button>
                </form>
                <div className="inv__scans">
                  <Button onClick={() => setAiScan(true)} data-testid="tea-ai-scan">
                    <Sparkles className="nav-icon" aria-hidden="true" />
                    {t('tea.scanBtn')}
                  </Button>
                  <Button onClick={() => { setEditing(null); setSheetOpen(true); }} data-testid="tea-detailed-add">
                    <Plus className="nav-icon" aria-hidden="true" />
                    {t('tea.detailedAdd')}
                  </Button>
                </div>
              </Card>
            ),
          },
          {
            id: 'shelf',
            node: (
              <Card className="ui-stack" data-slot="3" data-testid="tea-shelf">
                <div className="tea-head">
                  <div className="ui-card__title">{t('tea.shelfTitle')}</div>
                  {teas.length > 0 && <span className="tea-head__meta">{teas.length}</span>}
                </div>

                {teas.length > 0 && (
                  <div className="ui-chips tea-filters" data-testid="tea-filters">
                    <Chip active={filter === 'all'} onClick={() => setFilter('all')}>{t('tea.filterAll')}</Chip>
                    {teas.some((x) => x.tea?.favorite) && (
                      <Chip active={filter === 'fav'} onClick={() => setFilter('fav')}>{t('tea.filterFav')}</Chip>
                    )}
                    {teas.some((x) => (x.tea ?? inferTeaMeta(x.name)).caffeine === 'none') && (
                      <Chip active={filter === 'caffFree'} onClick={() => setFilter('caffFree')}>{t('tea.filterCaffFree')}</Chip>
                    )}
                    {presentTypes.map((tp) => (
                      <Chip key={tp} active={filter === tp} onClick={() => setFilter(tp)}>
                        {t(`tea.type.${tp}`)}
                      </Chip>
                    ))}
                  </div>
                )}

                {filteredTeas.length === 0 ? (
                  <p className="ui-muted inv__none" data-testid="tea-shelf-empty">{t('tea.shelfEmpty')}</p>
                ) : (
                  <ul className="inv__list tea-list">
                    {filteredTeas.map((item) => {
                      const meta = item.tea ?? inferTeaMeta(item.name);
                      const d = TEA_DEFAULTS[meta.teaType];
                      const temp = meta.tempC ?? d.tempC;
                      const steep = formatSteep(meta.steepSec ?? d.steepSec);
                      const low = isTeaLow(item.quantity, item.unit);
                      const cups = cupsRemaining(item.quantity, item.unit, meta.perCupG ?? d.perCupG);
                      const notes = teaVitaminNotes(item, activeSupps);
                      const topNote = notes[0];
                      const subParts = [
                        item.brand,
                        meta.origin,
                        t(`tea.type.${meta.teaType}`),
                        t(`tea.form.${meta.form}`),
                      ].filter(Boolean);

                      return (
                        <li key={item.id} className="tea-item" data-testid="tea-item">
                          <div className="tea-item__top">
                            <FavoriteStar
                              on={!!meta.favorite}
                              onToggle={() => void toggleTeaFavorite(item)}
                            />
                            <button
                              type="button"
                              className="inv-row__main"
                              onClick={() => { setEditing(item); setSheetOpen(true); }}
                            >
                              <span className="inv-row__name">{item.name}</span>
                              <span className="inv-row__sub">
                                <span>{subParts.join(' · ')}</span>
                              </span>
                            </button>
                            <div className="tea-item__acts">
                              <Button
                                size="sm"
                                onClick={() => handleStartTimer(item)}
                                aria-label={`${t('tea.timer')} ${item.name}`}
                                data-testid="tea-timer-btn"
                              >
                                <Timer className="nav-icon" aria-hidden="true" />
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => void handleBrew(item)}
                                data-testid="tea-brew-btn"
                              >
                                <CupSoda className="nav-icon" aria-hidden="true" />
                                {t('tea.brew')}
                              </Button>
                            </div>
                          </div>

                          <div className="tea-item__pills">
                            <span className="tea-pill">{temp}°C · {steep}</span>
                            <span className="tea-pill">{t(`tea.caff.${meta.caffeine}`)}</span>
                            <span className={`tea-pill ${low ? 'tea-pill--warn' : ''}`}>
                              {item.quantity <= 0
                                ? t('tea.outOfStock')
                                : `${item.quantity}\u00A0${unitText(item.unit, t)}${cups ? ` (${t('tea.cupsLeft', { count: cups })})` : ''}`}
                              {low && item.quantity > 0 ? ` · ${t('tea.lowStock')}` : ''}
                            </span>
                            {topNote && (
                              <span className={`tea-pill tea-pill--${topNote.severity}`}>
                                {t(pillKeyFor(topNote))}
                              </span>
                            )}
                          </div>

                          {meta.tastingNotes && (
                            <p className="tea-item__notes">{meta.tastingNotes}</p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            ),
          },
          {
            id: 'vitamins',
            node: vitSummary.length > 0 ? (
              <Card className="ui-stack" data-slot="4" data-testid="tea-vitamins">
                <div className="ui-card__title">{t('tea.vitaminsTitle')}</div>
                <ul className="tea-vit-list">
                  {vitSummary.map((n) => (
                    <li key={n.id} className={`tea-vit-item tea-vit-item--${n.severity}`}>
                      {n.severity === 'space'
                        ? <TriangleAlert className="nav-icon" aria-hidden="true" />
                        : <Sparkles className="nav-icon" aria-hidden="true" />}
                      <span>{t(n.key, { names: n.supplements.join(', ') })}</span>
                    </li>
                  ))}
                </ul>
                <div>
                  <Disclosure open={whyOpen} onToggle={() => setWhyOpen((v) => !v)}>
                    {t('tea.vitaminsWhy')}
                  </Disclosure>
                  {whyOpen && <p className="ui-muted inv__none tea-sheet__more">{t('tea.vitaminsWhyBody')}</p>}
                </div>
              </Card>
            ) : null,
          },
          {
            id: 'wishlist',
            node: (
              <Card className="ui-stack" data-slot="5" data-testid="tea-wishlist">
                <div className="ui-card__title">{t('tea.wishlistTitle', { count: wishlist.length })}</div>
                <form className="inv__add" onSubmit={handleAddWish}>
                  <input
                    className="ui-input"
                    value={wishName}
                    onChange={(e) => setWishName(e.target.value)}
                    placeholder={t('tea.wishlistPh')}
                    aria-label={t('tea.wishlistTitle', { count: wishlist.length })}
                    autoComplete="off"
                    data-testid="tea-wish-input"
                  />
                  <Button type="submit" variant={wishName.trim() ? 'primary' : 'secondary'} disabled={!wishName.trim()} data-testid="tea-wish-add">
                    <Plus className="nav-icon" aria-hidden="true" />
                    {t('tea.addBtn')}
                  </Button>
                </form>
                {wishlist.length === 0 ? (
                  <p className="ui-muted inv__none" data-testid="tea-wish-empty">{t('tea.wishlistEmpty')}</p>
                ) : (
                  <ul className="inv__list">
                    {wishlist.map((w: ShoppingItem) => (
                      <li key={w.id}>
                        <SwipeRow
                          id={w.id}
                          revealed={revealedWish === w.id}
                          setRevealed={setRevealedWish}
                          onRemove={() => void removeTeaFromWishlist(w)}
                          label={w.name}
                          testId="tea-wish-item"
                        >
                          <div className="inv-tick">
                            <Tick
                              label={t('inv.bought', { name: w.name })}
                              checked={false}
                              onChange={() => void buyTeaFromWishlist(w)}
                              data-testid="tea-wish-tick"
                            />
                            <span className="inv-tick__name">
                              {w.name}
                              {w.note ? <span className="ui-muted"> · {w.note}</span> : null}
                            </span>
                          </div>
                        </SwipeRow>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ),
          },
        ]}
      />

      <TeaSheet
        open={sheetOpen}
        item={editing}
        supplements={activeSupps}
        onClose={() => { setSheetOpen(false); setEditing(null); }}
        onSave={handleSaveSheet}
        onRemove={(it) => { setSheetOpen(false); setEditing(null); void removeTea(it); }}
        onMoveToWishlist={(it) => { setSheetOpen(false); setEditing(null); void moveTeaToWishlist(it); }}
      />

      <Sheet open={!!ranOutItem} onClose={() => setRanOutItem(null)} labelledBy="tea-ranout-title">
        {ranOutItem && (
          <div className="sheet__body" data-testid="tea-ranout-sheet">
            <div className="sheet__head">
              <h2 id="tea-ranout-title" className="ui-card__title">{t('tea.ranOutAsk', { name: ranOutItem.name })}</h2>
            </div>
            <div className="tea-sheet__foot">
              <Button
                variant="primary"
                onClick={() => {
                  const cur = ranOutItem;
                  setRanOutItem(null);
                  void moveTeaToWishlist(cur);
                }}
              >
                {t('tea.ranOutAdd')}
              </Button>
              <Button
                onClick={() => {
                  const cur = ranOutItem;
                  setRanOutItem(null);
                  void removeTea(cur);
                }}
              >
                {t('tea.ranOutRemove')}
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      {aiScan && (
        <Suspense fallback={null}>
          <ProductPhotoScannerSheet open hintDomain="tea" onClose={() => setAiScan(false)} />
        </Suspense>
      )}
    </>
  );
}
