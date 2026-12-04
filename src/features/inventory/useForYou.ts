import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { dietOf } from '../../lib/diet.ts';
import type { ProductInfo, ShoppingItem } from '../../lib/db/entities.ts';
import { brushDue } from '../../lib/teeth.ts';
import { loadCatalog } from '../../lib/products/catalog.ts';
import type { Catalog, CatalogKind, CatalogProduct } from '../../lib/products/types.ts';
import { hairGaps } from '../../lib/hair/recommend.ts';
import { usesHeat } from '../../lib/hair/routine.ts';
import { gaps, matches, ownsStrongActive } from '../../lib/skin/recommend.ts';
import { bleedingRecently, teethCareGaps } from '../../lib/teethRecommend.ts';
import { NEED_RANK, ranOutRecently, supplementRecs, type Need, type Reason, type Source, type SuppRec } from '../../lib/supplements/recommend.ts';
import { useLog } from '../../lib/log';
import { onShelf } from '../../lib/products/ranOut.ts';
import { useSettings } from '../../store/settings';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { SETTINGS_ID } from '../haircare/actions.ts';
import { SOURCES as HAIR_SOURCES } from '../haircare/SuggestCard.tsx';
import { usePeptides } from '../peptides/data.ts';
import { useProfile } from '../setup/profileStore.ts';
import { hiddenSuggestions, hideSuggestion } from '../skincare/recStore.ts';
import { SOURCES as SKIN_SOURCES } from '../skincare/SuggestCard.tsx';
import { draftFromCatalog } from '../products/draft.ts';
import { useUv } from '../skincare/uvStore.ts';
import { sourcesOf as teethSources } from '../teeth/SuggestCard.tsx';
import { useTeeth } from '../teeth/data.ts';
import { sinceOf } from '../teeth/rows.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';
import '../skincare/recStrings.ts';
import '../haircare/recStrings.ts';
import '../teeth/recStrings.ts';
import './forYouStrings.ts';

export type Section = 'supp' | 'skin' | 'hair' | 'teeth';
/** One row of "Suggested for you": what it is, why, and what "Add to list" puts on the list. */
export interface ForYouItem {
  id: string; section: Section; need: Need; kind: 'buy' | 'note';
  /** the type sentence ("Vitamin B12", "Interdental brushes") */
  title: string;
  /** the dose or one short hint under it */
  sub?: string;
  /** an optional catalog product that fits (skin, hair, teeth) */
  match?: { label: string; product: CatalogProduct };
  /** Why?: personal reasons, then the sources */
  reasons: string[];
  sources: Source[];
  /** the list entry "Add to list" makes */
  entry?: { name: string; note?: string; kind: 'supplement' | CatalogKind; product?: ProductInfo };
}

const HIDE_KEY = { supp: 'supp', skin: 'skin', hair: 'hair', teeth: 'teeth' } as const;
const BECAUSE = { skin: 'skin.rec.because', hair: 'hair.rec.because', teeth: 'teeth.rec.because' } as const;

const useCatalog = (kind: CatalogKind, on: boolean): Catalog | null => {
  const [c, setC] = useState<Catalog | null>(null);
  useEffect(() => { if (!on) return; let live = true; void loadCatalog(kind).then((x) => { if (live) setC(x); }).catch(() => undefined); return () => { live = false; }; }, [kind, on]);
  return c;
};

/**
 * Everything the app knows -> one list. Supplements come from her profile, labs and DNA; skin, hair and teeth reuse the Suggestions gap logic of their
 * Products tabs (same ids, same "Not for me" store). Sorted: health need, routine gap, nice to have. Items she owns, has listed, or ran out of within 30 days are left out.
 */
export function useForYou(): { items: ForYouItem[]; hide: (item: ForYouItem) => void; loading: boolean } {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const today = dayKeyOf(useNow());
  const profile = useProfile((s) => s.profile);
  const pregnancy = useSettings((s) => s.pregnancy);
  const dnaProfile = useDnaTargetProfile();
  const loc = useUv((s) => s.loc);
  const labs = useLog('labs'), stack = useLog('supplements'), list = useLog('shoppingList');
  const skinShelf = useLog('skinShelf'), hairShelf = useLog('hairShelf'), hairLog = useLog('hairLog');
  const teeth = useTeeth();
  const pep = usePeptides();
  const [hidden, setHidden] = useState(() => ({ supp: hiddenSuggestions('supp'), skin: hiddenSuggestions('skin'), hair: hiddenSuggestions('hair'), teeth: hiddenSuggestions('teeth') }));
  const skinCat = useCatalog('skin', true), hairCat = useCatalog('hair', true), teethCat = useCatalog('teeth', true);

  const items = useMemo<ForYouItem[]>(() => {
    const out: ForYouItem[] = [];
    const open = list.items.filter((i: ShoppingItem) => !i.checked);
    const listed = (kind: string) => open.filter((i) => i.kind === kind);
    const why = (r: Reason) => t(`forYou.reason.${r.key}`, r.v ?? {}) as string;

    /* ---- supplements ---- */
    const ev = (target: string) => (dnaProfile?.lists[target] ?? []).filter((e) => e.evidence !== 'preliminary').map((e) => e.value);
    const recs: SuppRec[] = supplementRecs({
      today, latitude: loc?.lat, diet: dietOf(profile), menstruates: !!profile && (!!profile.lastPeriodStart || !!profile.cycleLengthDays), pregnancy,
      saltNotIodised: profile?.saltNotIodised, goals: profile?.goals, labs: labs.items, dna: { suggest: ev('supplements.suggest'), avoid: ev('supplements.avoid'), watch: ev('labs.watch') },
      stack: stack.items, listed: listed('supplement').map((i) => i.name), peptides: pep.peptides.length > 0, dismissed: hidden.supp,
    });
    for (const r of recs) {
      const name = r.supp ? r.supp[lang] : r.id === 'ironTest' ? t('forYou.note.ironTest') : r.id === 'protein' ? t('forYou.note.protein') : t('forYou.note.preg', { name: r.v?.name ?? '' });
      const dose = r.supp ? (t(`forYou.dose.${r.id}`) as string) : undefined;
      out.push({
        id: r.id, section: 'supp', need: r.need, kind: r.kind, title: name as string, sub: dose, reasons: r.reasons.map(why), sources: r.sources,
        entry: r.supp ? { name: r.supp[lang], note: dose, kind: 'supplement' } : undefined,
      });
    }

    /* ---- skin ---- */
    const skinHave = onShelf(skinShelf.items);
    if (skinCat) {
      const pickPregnancy = ownsStrongActive(skinHave) ? 'trying' : pregnancy; // a second strong active is never suggested, not even inside a product match
      for (const g of gaps({ products: skinHave, skinType: profile?.skinType, dismissed: hidden.skin })) {
        if (listed('skin').some((i) => i.product?.type === g.type) || skinShelf.items.some((p) => p.type === g.type && !p.area && ranOutRecently(p.ranOutAt, today))) continue;
        const m = matches(g, skinCat.products, skinHave, pickPregnancy, 1)[0];
        out.push(careItem('skin', g.id, g.type, 'routine', SKIN_SOURCES[g.id], [t(`${BECAUSE.skin}.${g.id}`) as string], m));
      }
    }

    /* ---- hair ---- */
    if (hairCat) {
      const hairHave = onShelf(hairShelf.items);
      const heat = usesHeat(hairLog.items.find((e) => e.id === SETTINGS_ID), hairHave);
      for (const g of hairGaps({ products: hairHave, heat, dismissed: hidden.hair })) {
        if (listed('hair').some((i) => i.product?.type === g.type) || hairShelf.items.some((p) => p.type === g.type && ranOutRecently(p.ranOutAt, today))) continue;
        out.push(careItem('hair', g.id, g.type, 'routine', HAIR_SOURCES[g.id], [t(`${BECAUSE.hair}.${g.id}`) as string], matches(g, hairCat.products, hairHave, 'off', 1)[0]));
      }
    }

    /* ---- teeth ---- */
    if (teethCat && !teeth.loading) {
      const bleeding = bleedingRecently(teeth.ticks, today);
      const brushOld = teeth.products.some((p) => p.type === 'brush' && brushDue(sinceOf(p), today).status === 'due');
      for (const g of teethCareGaps({ products: teeth.products, dismissed: hidden.teeth, bleeding, brushOld })) {
        if (listed('teeth').some((i) => i.product?.type === g.type) || teeth.ranOut.some((p) => p.type === g.type && ranOutRecently(p.ranOutAt, today))) continue;
        const reasons = [...(g.health ? [t('forYou.reason.bleed') as string] : []), g.id === 'newBrush' ? t('forYou.reason.newBrush') as string : t(`${BECAUSE.teeth}.${g.id}`) as string];
        const sources = g.id === 'newBrush' ? [{ label: 'NHS: how to keep your teeth clean', url: 'https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/' }] : teethSources(g.id);
        out.push(careItem('teeth', g.id, g.type, g.health ? 'health' : 'routine', g.health ? [{ label: 'NHS: gum disease', url: 'https://www.nhs.uk/conditions/gum-disease/' }, ...sources] : sources, reasons, matches(g, teethCat.products, teeth.products as never, 'off', 1)[0]));
      }
    }
    return out.map((x, i) => ({ x, i })).sort((a, b) => NEED_RANK[a.x.need] - NEED_RANK[b.x.need] || a.i - b.i).map((r) => r.x);

    function careItem(section: Exclude<Section, 'supp'>, id: string, type: string, need: Need, sources: Source[], reasons: string[], m?: CatalogProduct): ForYouItem {
      const title = t(`forYou.type.${type}`) as string;
      const d = m ? draftFromCatalog(m) : null;
      return {
        id, section, need, kind: 'buy', title, reasons, sources,
        match: m && d ? { label: [m.brandName, m.name].filter(Boolean).join(' '), product: m } : undefined,
        entry: { name: d ? d.name : title, kind: section, product: d ? { ...d.info, type } : { type } },
      };
    }
  }, [t, lang, today, profile, pregnancy, dnaProfile, loc, labs.items, stack.items, list.items, skinShelf.items, hairShelf.items, hairLog.items, teeth, pep.peptides, hidden, skinCat, hairCat, teethCat]);

  const hide = (item: ForYouItem) => setHidden((h) => ({ ...h, [item.section]: hideSuggestion(item.id, HIDE_KEY[item.section]) }));
  return { items, hide, loading: labs.loading || stack.loading || list.loading };
}
