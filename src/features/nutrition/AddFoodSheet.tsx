import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, Camera, Check, ChevronLeft, Mic, Minus, Plus, ScanBarcode, Search, Square, Star, UtensilsCrossed } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, FavoriteStar, Segmented } from '../../components/ui';
import type { MealSlot } from '../../lib/db/entities.ts';
import { getFood, search, type Food } from '../../lib/foods';
import { nutrientsFor } from '../../lib/foods/totals.ts';
import { pushRecent } from '../../lib/search/recent.ts';
import { useSettings } from '../../store/settings';
import { useAskOnce } from '../setup/profileStore.ts';
import { EAT_OUT_SIZES, EAT_OUT_SOURCED, MEALS, dayKeyOf, eatingOutEntry, eatingOutEstimate, mealForHour, timeKeyOf } from './diary.ts';
import { logFood, logFoods } from './actions.ts';
import { defaultGrams, displayFood, entryFromFood, foodName, portionChoices, type Lang } from './foodEntry.ts';
import { useFavourites } from './favourites.ts';
import { useDictation } from '../sleep/useDictation.ts';
import { voiceSupported } from '../../lib/speech/engine.ts';
import { photoSupported } from '../../lib/vision/engine.ts';
import { photoEntries } from './photoSuggest.ts';
import { fallbackQuery, PhotoPicks, PhotoStatus, usePhotoPicks } from './PhotoPicks.tsx';
import { parseSpokenFood, type SpokenItem } from './speechFood.ts';
import { useRecentFood } from './hooks.ts';
import { CURATED_PIECES, amountText, defaultUnit, gramsToPieces, pieceInfo, piecesToGrams, type PieceInfo, type Unit } from './pieces.ts';
import { useFoodUi } from './ui.ts';
import QuickCalories from './QuickCalories.tsx';
import OwnFood from './OwnFood.tsx';
import { ownProduct, type OwnFoodInput } from './ownFood.ts';
import { cacheProduct, searchOwnFoods } from '../../lib/barcode/cache.ts';
import { productToFood } from '../../lib/barcode/product.ts';
import { rankFoods, subtitleFor } from './searchRank.ts';
import { COMFORT_FOOD_IDS, COMFORT_PRESETS, logComfortPreset } from './comfortFoods.ts';
import './foodFitStrings.ts';
import { quickEntry } from './quickAdd.ts';
import { entryFromRecent, rankRecents } from './recents.ts';
import ScanCard from './ScanCard.tsx';
import UnknownProduct from './UnknownProduct.tsx';
import './strings.ts';
import './scanStrings.ts';
import './photoStrings.ts';
import './diaryStrings.ts';
import '../scanner/strings.ts';

const ScanSheet = lazy(() => import('./ScanSheet.tsx'));
const ProductPhotoScannerSheet = lazy(() => import('../scanner/ProductPhotoScannerSheet.tsx'));

type Step = { kind: 'search' } | { kind: 'portion'; food: Food; scanned?: boolean } | { kind: 'out' } | { kind: 'quick' } | { kind: 'own' } | { kind: 'ask' } | { kind: 'unknown'; code: string; offline: boolean };
const LONG_PRESS_MS = 500;
const QUICK_GRAMS = [30, 50, 100, 150];

/** Add food sheet: search (recent and favourites first) -> portion -> Add. "Ate out" lives behind a quiet secondary button. */
export default function AddFoodSheet() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'hr' ? 'hr' : 'en';
  const ui = useFoodUi();
  const ref = useRef<HTMLDialogElement>(null);
  const [meal, setMeal] = useState<MealSlot>(ui.meal ?? mealForHour(new Date().getHours()));
  const date = ui.date ?? dayKeyOf();
  const [step, setStep] = useState<Step>({ kind: 'search' });
  const [q, setQ] = useState('');
  const [why, setWhy] = useState(false);
  const [hits, setHits] = useState<Food[] | null>(null);
  const [suggested, setSuggested] = useState<Food[]>([]);
  const recent = useRecentFood(dayKeyOf());
  const favs = useFavourites();
  // Say what you ate: the on-device dictation fills the search box (hidden where voice cannot work: no mic, plain http, no WebAssembly)
  const dictRef = useRef<ReturnType<typeof useDictation> | null>(null);
  const lastGramsRef = useRef<Map<string, number>>(new Map());
  const [heard, setHeard] = useState<Heard[]>([]);
  // Pieces of one utterance are collected for a moment, then parsed together; later pieces are ignored until the mic is tapped again.
  const spoken = useRef<{ buf: string; timer?: number; committed: boolean }>({ buf: '', committed: false });
  const dict = useDictation((piece) => {
    const sp = spoken.current;
    if (sp.committed) return;
    sp.buf = `${sp.buf} ${piece}`.trim();
    window.clearTimeout(sp.timer);
    sp.timer = window.setTimeout(() => {
      sp.committed = true;
      if (dictRef.current?.listening) void dictRef.current.toggle();
      const items = parseSpokenFood(sp.buf, lang);
      void resolveHeard(items, lastGramsRef.current, lang).then((rows) => { if (rows.length) setHeard(rows); else if (items[0]) setQ(items[0].query); });
    }, 1500);
  });
  dictRef.current = dict;
  const canTalk = voiceSupported();
  const canPhoto = photoSupported();
  const photoInput = useRef<HTMLInputElement>(null);
  const photo = usePhotoPicks(lang, () => lastGramsRef.current);
  const press = useRef<{ timer?: number; fired: boolean }>({ fired: false });
  const [scanning, setScanning] = useState(false);
  const [aiMealOpen, setAiMealOpen] = useState(false);
  const online = useSettings((s) => s.onlineBarcode);
  const askOnline = useAskOnce('barcodeOnline');

  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);

  // Recent and favourites for the empty search: favourites first, then most recently logged, then everyday comfort staples.
  useEffect(() => {
    let alive = true;
    const order: string[] = [...favs.ids];
    for (const e of [...recent].sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')))) {
      if (e.foodRef?.kind === 'food' && !order.includes(e.foodRef.id)) order.push(e.foodRef.id);
    }
    for (const id of COMFORT_FOOD_IDS) {
      if (!order.includes(id)) order.push(id);
    }
    void Promise.all(order.slice(0, 16).map((id) => getFood(id))).then((fs) => { if (alive) setSuggested(fs.filter((f): f is Food => !!f)); });
    return () => { alive = false; };
  }, [recent, favs.ids]);

  useEffect(() => {
    const term = q.trim();
    if (!term) { setHits(null); return; }
    let alive = true;
    const id = window.setTimeout(() => { void Promise.all([search(term, 80), searchOwnFoods(term).catch(() => [])]).then(([r, own]) => {
      // her own foods, favourites, then the plain everyday item, other basic foods, branded products last; near-identical names once
      if (alive) setHits(rankFoods([...own.map(productToFood), ...r.map((h) => h.food)], term, lang, favs.ids, 30));
    }); }, 120);
    return () => { alive = false; window.clearTimeout(id); };
  }, [q, lang, favs.ids]);

  const close = () => ref.current?.close();
  const lastGrams = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of [...recent].sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))) if (e.foodRef?.kind === 'food' && e.grams > 0) m.set(e.foodRef.id, e.grams);
    lastGramsRef.current = m;
    return m;
  }, [recent]);
  /** Last unit and piece count she used per food (from her recent entries): repeats open the way she logged them. */
  const lastUnit = useMemo(() => {
    const m = new Map<string, { unit: Unit; pieces?: number }>();
    for (const e of [...recent].sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))) if (e.foodRef?.kind === 'food' && e.grams > 0) m.set(e.foodRef.id, e.unit === 'piece' ? { unit: 'piece', pieces: e.pieces } : { unit: 'g' });
    return m;
  }, [recent]);

  const addHeard = (i: number) => {
    const h = heard[i];
    if (!h || h.done) return;
    void logFood(entryFromFood(h.food, h.grams, meal, date, timeKeyOf(), foodName(h.food, lang), undefined, 'voice', h.pieces));
    setHeard((cur) => cur.map((x, k) => (k === i ? { ...x, done: true } : x)));
  };
  const addPhoto = (i: number) => {
    const p = photo.state?.picks[i];
    if (!p || photo.state?.done[i]) return;
    void logFoods(photoEntries(p, meal, date, timeKeyOf(), lang), t('food.added', { name: p.name }));
    photo.markDone(i);
  };
  /** Save the typed food on this device (it then shows in search and recents) and log it to this meal with Undo. */
  const addOwn = async (i: OwnFoodInput) => {
    const { draft, grams } = ownProduct(i);
    try { await cacheProduct(draft); } catch { /* it still logs this time */ }
    const food = productToFood(draft);
    void logFood(entryFromFood(food, grams, meal, date, timeKeyOf(), foodName(food, lang), undefined, 'manual'));
    close();
  };
  const startScan = () => { if (askOnline.pending) setStep({ kind: 'ask' }); else setScanning(true); };
  const answerOnline = (yes: boolean) => {
    if (yes) useSettings.getState().setOnlineBarcode(true);
    void askOnline.answer({});
    setScanning(true);
  };
  // Recents of every kind (foods, recipes, ate out, Just calories) for this meal come first when browsing; while typing, catalogue matches come first so 1-piece/standard portions aren't hidden by a previous multi-piece log.
  const recents = useMemo(() => rankRecents(recent, meal, q), [recent, meal, q]);
  const recentFoodIds = new Set(recents.flatMap((r) => (r.entry.foodRef?.kind === 'food' ? [r.entry.foodRef.id] : [])));
  const rows = hits ?? suggested.filter((f) => !recentFoodIds.has(f.id));
  const mealName = t(`food.meal.${meal}`);

  const press1 = (food: Food) => ({
    onPointerDown: () => { const p = press.current; p.fired = false; window.clearTimeout(p.timer); p.timer = window.setTimeout(() => { p.fired = true; void favs.toggle(food.id); }, LONG_PRESS_MS); },
    onPointerUp: () => window.clearTimeout(press.current.timer),
    onPointerLeave: () => window.clearTimeout(press.current.timer),
    onPointerCancel: () => window.clearTimeout(press.current.timer),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: () => { if (press.current.fired) { press.current.fired = false; return; } if (q.trim()) void pushRecent(q); setStep({ kind: 'portion', food }); },
  });

  return (
    <>
    <dialog ref={ref} className={`sheet${step.kind === 'search' ? ' sheet--tall' : ''}`} aria-labelledby="addfood-title" onClose={ui.hide} data-testid="add-food"
      onClick={(e) => { if (e.target === ref.current) close(); }}>
      <div className="sheet__body addfood">
        <div className="sheet__head">
          <div className="addfood__title">
            {step.kind !== 'search' && <Button size="sm" onClick={() => setStep({ kind: 'search' })} aria-label={t('food.sheet.back')}><ChevronLeft className="nav-icon" aria-hidden="true" /></Button>}
            <h2 id="addfood-title" className="ui-card__title">{step.kind === 'out' ? t('food.out.title') : step.kind === 'quick' ? t('food.quick.title') : step.kind === 'own' ? t('food.ownTitle') : step.kind === 'portion' ? t('food.sheet.portion') : step.kind === 'ask' ? t('food.scan.title') : step.kind === 'unknown' ? t('food.scan.newTitle') : t('food.sheet.title')}</h2>
          </div>
          <CloseButton onClick={close} />
        </div>

        <Segmented label={t('food.sheet.meals')} value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m, label: t(`food.meal.${m}`) }))} />

        {step.kind === 'search' && (
          <>
            <div className="addfood__top">
              <div className="addfood__searchrow">
                <div className="addfood__search">
                  <Search className="search__icon addfood__searchicon" aria-hidden="true" />
                  <input className="ui-input addfood__input" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('food.sheet.placeholder')}
                    aria-label={t('food.sheet.search')} data-testid="food-search" autoComplete="off" autoCorrect="off" spellCheck={false} />
                </div>
                {canTalk && (
                  <button type="button" className="icon-btn" aria-pressed={dict.listening} aria-label={dict.listening ? t('food.voice.stop') : t('food.voice.mic')} data-busy={dict.loading || undefined} onClick={() => { spoken.current = { buf: '', committed: false }; void dict.toggle(); }} data-testid="food-mic">
                    {dict.listening ? <Square className="nav-icon" fill="currentColor" aria-hidden="true" /> : <Mic className="nav-icon" aria-hidden="true" />}
                  </button>
                )}
                <button type="button" className="icon-btn" aria-label={t('food.photo.button')} onClick={() => setAiMealOpen(true)} data-testid="food-photo">
                  <Camera className="nav-icon" aria-hidden="true" />
                </button>
                <button type="button" className="icon-btn" aria-label={t('food.scan.button')} onClick={startScan} data-testid="scan-btn"><ScanBarcode className="nav-icon" aria-hidden="true" /></button>
              </div>
              {canTalk && (dict.loading || dict.listening || dict.note) && (
                <p className="ui-muted" role="status" aria-live="polite" data-testid="food-voice-status">
                  {dict.loading ? t('food.voice.preparing', { pct: dict.progress }) : dict.listening ? t(dict.busy ? 'food.voice.writing' : 'food.voice.listening') : t(`food.voice.${dict.note}`)}
                </p>
              )}
              {canPhoto && <PhotoStatus busy={!!photo.state?.busy} note={photo.state?.note} />}
              {photo.state && !photo.state.busy && (
                <PhotoPicks picks={photo.state.picks} done={photo.state.done} onPick={addPhoto} onNone={() => { setQ(fallbackQuery(photo.state?.picks ?? [])); photo.clear(); }} />
              )}
              {heard.length > 0 && (
                <div className="addfood__list heard" data-testid="heard">
                  <div className="search__head addfood__head">{t('food.voice.heard')}</div>
                  {heard.map((h, i) => (
                    <button key={h.food.id} type="button" className="food-row" disabled={h.done} data-done={h.done || undefined} data-testid="heard-row" onClick={() => addHeard(i)}>
                      <span className="food-row__text">
                        <span className="food-row__name">{h.label} · {h.pieces ? h.pieces : `${Math.round(h.grams)} g`}</span>
                        <span className="ui-muted">{Math.round((h.food.nutrients.kcal ?? 0) * h.grams / 100)} {t('food.kcal')}</span>
                      </span>
                      {h.done ? <Check className="nav-icon" aria-hidden="true" /> : <Plus className="nav-icon" aria-hidden="true" />}
                    </button>
                  ))}
                  {heard.filter((h) => !h.done).length > 1 && <Button block onClick={() => heard.forEach((_, i) => addHeard(i))} data-testid="heard-all"><Plus className="nav-icon" aria-hidden="true" />{t('food.voice.addAll')}</Button>}
                </div>
              )}
            </div>
            <div className="addfood__list" data-testid="food-results">
              <div className="search__head addfood__head">{hits ? t('food.sheet.results') : t('food.sheet.recent')}</div>
              {hits && hits.length === 0 && recents.length === 0 && (
                <div className="addfood__nomatch" data-testid="no-match">
                  <p className="ui-muted addfood__empty">{t('food.sheet.none')}</p>
                  <Button block onClick={() => setStep({ kind: 'own' })} data-testid="add-own"><Plus className="nav-icon" aria-hidden="true" />{q.trim() ? t('food.own.cta', { name: q.trim().slice(0, 30) }) : t('food.own.ctaNoName')}</Button>
                </div>
              )}
              {!hits && recents.map((r) => (
                <button key={r.key} type="button" className="food-row" data-testid="recent-row" data-kind={r.entry.quick ? 'quick' : r.entry.source === 'eating-out' ? 'out' : r.entry.foodRef?.kind ?? 'food'}
                  onClick={() => { if (q.trim()) void pushRecent(q); void logFood(entryFromRecent(r.entry, meal, date, timeKeyOf())); close(); }}>
                  <span className="food-row__text">
                    <span className="food-row__name">{r.entry.name}</span>
                    <span className="ui-muted">{r.entry.quick || r.entry.source === 'eating-out' ? '' : `${amountText(r.entry, t)} · `}{Math.round(r.entry.kcal)} {t('food.kcal')}</span>
                  </span>
                  <Plus className="nav-icon" aria-hidden="true" />
                </button>
              ))}
              {rows.map((f) => (
                <button key={f.id} type="button" className="food-row" data-testid="food-row" {...press1(f)}>
                  <span className="food-row__text">
                    <span className="food-row__name">{displayFood(f, lang)}</span>
                    {subtitleFor(displayFood(f, lang), foodName(f, lang)) && <span className="ui-muted food-row__full">{subtitleFor(displayFood(f, lang), foodName(f, lang))}</span>}
                    <span className="ui-muted">{t('food.sheet.per100', { kcal: f.nutrients.kcal == null ? '?' : Math.round(f.nutrients.kcal) })}</span>
                  </span>
                  {favs.ids.includes(f.id) && <Star className="food-row__star" aria-label={t('food.sheet.fav')} />}
                </button>
              ))}
              {hits && recents.map((r) => (
                <button key={r.key} type="button" className="food-row" data-testid="recent-row" data-kind={r.entry.quick ? 'quick' : r.entry.source === 'eating-out' ? 'out' : r.entry.foodRef?.kind ?? 'food'}
                  onClick={() => { if (q.trim()) void pushRecent(q); void logFood(entryFromRecent(r.entry, meal, date, timeKeyOf())); close(); }}>
                  <span className="food-row__text">
                    <span className="food-row__name">{r.entry.name}</span>
                    <span className="ui-muted">{r.entry.quick || r.entry.source === 'eating-out' ? '' : `${amountText(r.entry, t)} · `}{Math.round(r.entry.kcal)} {t('food.kcal')}</span>
                  </span>
                  <Plus className="nav-icon" aria-hidden="true" />
                </button>
              ))}
              {!hits && rows.length + recents.length > 0 && <p className="ui-muted addfood__hint">{t('food.sheet.favHint')}</p>}
            </div>
            <div className="addfood__more">
              <Button block onClick={() => setStep({ kind: 'out' })} data-testid="ate-out"><UtensilsCrossed className="nav-icon" aria-hidden="true" />{t('food.sheet.ateOut')}</Button>
              <Button block onClick={() => setStep({ kind: 'quick' })} data-testid="just-calories"><Calculator className="nav-icon" aria-hidden="true" />{t('food.quick.button')}</Button>
            </div>
          </>
        )}

        {step.kind === 'portion' && (
          <Portion key={step.food.id} food={step.food} lang={lang} mealName={mealName} initial={defaultGrams(step.food, lastGrams.get(step.food.id))}
            last={lastUnit.get(step.food.id)} fav={favs.ids.includes(step.food.id)} onFav={() => void favs.toggle(step.food.id)}
            extra={step.scanned ? <ScanCard food={step.food} /> : undefined}
            onAdd={(grams, label, pieces) => { void logFood(entryFromFood(step.food, grams, meal, date, timeKeyOf(), foodName(step.food, lang), label, step.scanned ? 'barcode' : 'manual', pieces)); close(); }} />
        )}

        {step.kind === 'own' && (
          <OwnFood initialName={q.trim()} mealName={mealName} onAdd={(i) => void addOwn(i)} />
        )}

        {step.kind === 'quick' && (
          <QuickCalories initialName={q} mealName={mealName} onAdd={(q) => { void logFood(quickEntry(q, meal, date, timeKeyOf(), t('food.quick.fallback')), t('food.added', { name: q.name?.trim() || t('food.quick.fallback') })); close(); }} />
        )}

        {step.kind === 'ask' && (
          <div className="scan-ask" data-testid="scan-ask">
            <p className="ui-card__title">{t('food.scan.askTitle')}</p>
            <p className="ui-muted">{t('food.scan.askText')}</p>
            <Button variant="primary" block onClick={() => answerOnline(true)} data-testid="scan-ask-yes">{t('food.scan.askYes')}</Button>
            <Button block onClick={() => answerOnline(false)} data-testid="scan-ask-device">{t('food.scan.askDevice')}</Button>
          </div>
        )}

        {step.kind === 'unknown' && (
          <UnknownProduct key={step.code} code={step.code} offline={step.offline} onSaved={(food) => setStep({ kind: 'portion', food, scanned: true })} />
        )}

        {step.kind === 'out' && (
          <div className="out" data-testid="eat-out">
            <p className="ui-card__title">{t('food.out.popularTitle')}</p>
            <div className="out__sizes" data-testid="comfort-presets">
              {COMFORT_PRESETS.map((p) => (
                <button key={p.id} type="button" className="out__size" data-testid={`comfort-${p.id}`}
                  onClick={() => { void logComfortPreset(p, meal, date, lang); close(); }}>
                  <span className="out__text">
                    <span className="out__name">{lang === 'hr' ? p.name.hr : p.name.en}</span>
                    <span className="ui-muted">{lang === 'hr' ? p.portionLabel?.hr : p.portionLabel?.en}</span>
                  </span>
                  <span className="out__range">{p.kcal} {t('food.kcal')}</span>
                </button>
              ))}
            </div>
            <p className="ui-card__title" style={{ marginTop: 'var(--space-4, 1rem)' }}>{t('food.out.orSize')}</p>
            <div className="out__sizes">
              {EAT_OUT_SIZES.map((s) => {
                const est = eatingOutEstimate(meal, s);
                return (
                  <button key={s} type="button" className="out__size" data-testid={`out-${s}`}
                    onClick={() => { void logFood(eatingOutEntry(meal, s, date, timeKeyOf(), t('food.out.name'))); close(); }}>
                    <span className="out__letter">{s}</span>
                    <span className="out__text">
                      <span className="out__name">{t(`food.out.${s}`)}</span>
                      <span className="ui-muted">{t(`food.out.sizeHint.${s}`)}</span>
                    </span>
                    <span className="out__range">{t('food.out.range', { min: est.kcal[0], max: est.kcal[1], unit: t('food.kcal') })}</span>
                  </button>
                );
              })}
            </div>
            <p className="ui-muted">{t('food.out.note')}</p>
            <Disclosure open={why} onToggle={() => setWhy(!why)} testId="out-why">{t('food.out.why')}</Disclosure>
            {why && <p className="ui-muted" data-testid="out-why-text">{t(EAT_OUT_SOURCED[meal] ? 'food.out.whyText' : 'food.out.whyTextRough')}</p>}
          </div>
        )}
      </div>
      {scanning && (
        <Suspense fallback={null}>
          <ScanSheet online={online} onClose={() => setScanning(false)}
            onResult={(r) => {
              setScanning(false);
              setStep(r.kind === 'found' ? { kind: 'portion', food: r.food, scanned: true } : { kind: 'unknown', code: r.code, offline: r.reason === 'offline' });
            }} />
        </Suspense>
      )}
    </dialog>
    {aiMealOpen && (
      <Suspense fallback={null}>
        <ProductPhotoScannerSheet
          open={aiMealOpen}
          initialMode="meal"
          mealSlot={meal}
          date={date}
          onClose={() => setAiMealOpen(false)}
          onSaved={() => { setAiMealOpen(false); close(); }}
        />
      </Suspense>
    )}
    </>
  );
}

const QUICK_PIECES = [1, 2, 3];

/** A dictated food found in the database with its amount filled in (count -> pieces when the food has a piece weight; grams as said; else the usual portion). */
interface Heard { food: Food; grams: number; pieces?: number; /** short friendly name (her own words when they describe the food that is logged) */ label: string; done?: boolean }
async function resolveHeard(items: SpokenItem[], last: Map<string, number>, lang: Lang): Promise<Heard[]> {
  const out: Heard[] = [];
  for (const it of items) {
    // the search has no stemming ("eggs" misses "Egg, whole, cooked, scrambled"): search the singular form too
    const singular = it.query.split(' ').map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)).join(' ');
    const found = [...(await search(it.query, it.qty ? 40 : 12)), ...(singular !== it.query ? await search(singular, it.qty ? 40 : 12) : [])].map((h) => h.food);
    const hits = found.filter((f, i) => found.findIndex((x) => x.id === f.id) === i);
    // the plain food: among the best basic matches prefer one with a piece weight when a count was said, then the shortest name ("Bananas, raw" before "Bananas, dehydrated")
    const basic = hits.filter((f) => f.source !== 'off');
    const top = it.qty ? basic : basic.slice(0, 5);
    const pool = it.qty ? top.filter((f) => pieceInfo(f)) : [];
    const words = singular.split(' ');
    const matched = (f: Food) => words.filter((w) => f.en.toLowerCase().includes(w)).length;
    const food = [...(pool.length ? pool : top)].sort((x, y) => matched(y) - matched(x) || x.en.length - y.en.length)[0] ?? hits[0];
    if (!food || out.some((o) => o.food.id === food.id)) continue;
    const info = pieceInfo(food);
    // the label: her words ("Scrambled eggs") when every one of them is in the logged food's name, else the shortened database name
    const full = foodName(food, lang).toLowerCase();
    const said = singular.split(' ').every((w) => full.includes(w.slice(0, Math.max(4, w.length - 2))));
    const label = said ? it.query.charAt(0).toUpperCase() + it.query.slice(1) : displayFood(food, lang);
    if (it.grams && it.grams > 0) out.push({ food, grams: it.grams, label });
    else if (it.qty && info) out.push({ food, grams: piecesToGrams(it.qty, info.grams), pieces: it.qty, label });
    else out.push({ food, grams: Math.round(defaultGrams(food, last.get(food.id)) * (it.qty ?? 1)), label });
  }
  return out;
}

const LIQUID_RE = /\b(juice|sok|sokić|mlijeko|milk|tea|čaj|kava|coffee|water|voda|smoothie|kefir|napitak|drink|cola|soda|limunada|kompot|cedevita|nectar|nektar|cider|shake|broth|juha)\b|\b\d+\s*ml\b/i;
function isLiquidFood(food: Food): boolean {
  const hay = `${food.category ?? ''} ${foodName(food, 'en')} ${foodName(food, 'hr')} ${(food.portions ?? []).map((p) => p.label).join(' ')}`;
  return LIQUID_RE.test(hay);
}

function Portion({ food, lang, mealName, initial, last, fav, onFav, onAdd, extra }: {
  extra?: ReactNode; food: Food; lang: Lang; mealName: string; initial: number; last?: { unit: Unit; pieces?: number }; fav: boolean; onFav: () => void; onAdd: (grams: number, label?: string, pieces?: number) => void;
}) {
  const { t } = useTranslation();
  const liquid = useMemo(() => isLiquidFood(food), [food]);
  const unitSym = liquid ? 'ml' : 'g';
  const info0 = useMemo(() => pieceInfo(food), [food]);
  // A curated piece weight replaces a garbled label serving (Open Food Facts "1 pieces (100 g)").
  const choices = useMemo(() => portionChoices(food, t, lang).filter((c) => !(CURATED_PIECES[food.id] && c.portion.unit === 'serving')), [food, t, lang]);
  const info: PieceInfo | null = info0;
  const [unit, setUnit] = useState<Unit>(() => defaultUnit(info, last?.unit));
  const [pieces, setPieces] = useState('1');
  const [grams, setGrams] = useState(String(initial));
  const [label, setLabel] = useState<string | undefined>(() => choices.find((c) => Math.round(c.grams) === initial)?.label);
  const byPiece = unit === 'piece' && !!info;
  const pc = Number(pieces);
  const g = byPiece ? piecesToGrams(pc, info.grams) : Number(grams);
  const ok = g > 0 && g <= 5000 && (!byPiece || (pc > 0 && pc <= 99));
  const n = ok ? nutrientsFor(food, g) : null;
  const switchTo = (u: Unit) => {
    if (u === unit || !info) return;
    if (u === 'g') { if (pc > 0) { setGrams(String(piecesToGrams(pc, info.grams))); setLabel(undefined); } }
    else if (Number(grams) > 0) setPieces(String(gramsToPieces(Number(grams), info.grams)));
    setUnit(u);
  };
  const setCount = (v: number) => setPieces(String(Math.min(99, Math.max(0.5, v))));
  return (
    <div className="portion" data-testid="portion">
      <div className="portion__head">
        <div className="portion__name" title={foodName(food, lang)}>{displayFood(food, lang)}</div>
        <FavoriteStar on={fav} onToggle={onFav} testId="food-fav" />
      </div>
      {extra}
      {info && (
        <Segmented label={t('food.sheet.portion')} testId="unit-toggle" value={unit} onChange={switchTo} options={[{ value: 'g', label: liquid ? 'ml' : t('food.unitG'), testId: 'unit-g' }, { value: 'piece', label: t('food.unitPieces'), testId: 'unit-piece' }]} />
      )}
      {byPiece ? (
        <>
          <div className="ui-chips" role="group" aria-label={t('food.howMany')}>
            {[...new Set([...QUICK_PIECES, ...(pc > 0 && !QUICK_PIECES.includes(pc) ? [pc] : [])])].sort((a, b) => a - b).map((q) => (
              <Chip key={q} active={pc === q} onClick={() => setPieces(String(q))}>{q}</Chip>
            ))}
          </div>
          <div className="stepper" role="group" aria-label={t('food.howMany')}>
              <button type="button" className="stepper__btn" aria-label={t('food.pieceMinus')} disabled={!(pc > 0.5)} onClick={() => setCount(pc - 1)} data-testid="pieces-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
              <input id="portion-pieces" className="stepper__val" type="number" inputMode="decimal" min={0.5} max={99} step={0.5} value={pieces} data-testid="portion-pieces" onChange={(e) => setPieces(e.target.value)} />
              <button type="button" className="stepper__btn" aria-label={t('food.piecePlus')} disabled={pc >= 99} onClick={() => setCount(pc + 1)} data-testid="pieces-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
          </div>
        </>
      ) : (
        <>
          <div className="ui-chips" role="group" aria-label={t('food.sheet.portion')}>
            {choices.map((c) => (
              <Chip key={c.key} active={label === c.label && Math.round(g) === Math.round(c.grams)} onClick={() => { setGrams(String(Math.round(c.grams))); setLabel(c.label); }}>{c.label}</Chip>
            ))}
            {/* No household portions: quick gram amounts keep it one tap. Otherwise just a 100 g option. */}
            {[...new Set([...(choices.length ? [100] : (liquid ? [100, 200, 250, 330, 500] : QUICK_GRAMS)), ...(choices.some((c) => Math.round(c.grams) === initial) ? [] : [initial])])].sort((a, b) => a - b).map((q) => (
              <Chip key={`g${q}`} active={g === q && !(label && choices.some((c) => c.label === label))} onClick={() => { setGrams(String(q)); setLabel(undefined); }}>{q} {unitSym}</Chip>
            ))}
          </div>
          <div className="field">
            <label htmlFor="portion-grams" className="field__label">{liquid ? (lang === 'hr' ? 'Mililitri (ml)' : 'Millilitres (ml)') : t('food.sheet.grams')}</label>
            <input id="portion-grams" className="ui-input field__input" type="number" inputMode="decimal" min={1} max={5000} step={1} value={grams}
              data-testid="portion-grams" onChange={(e) => { setGrams(e.target.value); setLabel(undefined); }} />
          </div>
        </>
      )}
      <div className="portion__sum ui-muted">
        {byPiece && <div data-testid="portion-hint">{ok ? t('food.pieceHint', { amount: t('food.pieces', { count: pc }), grams: Math.round(g * 10) / 10 }) : '-'}</div>}
        <div data-testid="portion-sum">{n ? `${Math.round(n.kcal ?? 0)} ${t('food.kcal')}${n.protein != null ? ` · ${Math.round(n.protein * 10) / 10} g ${t('food.protein').toLowerCase()}` : ''}` : '-'}</div>
      </div>
      <Button variant="primary" block disabled={!ok} onClick={() => onAdd(g, byPiece ? undefined : label, byPiece ? pc : undefined)} data-testid="portion-add">{t('food.sheet.addTo', { meal: mealName })}</Button>
    </div>
  );
}
