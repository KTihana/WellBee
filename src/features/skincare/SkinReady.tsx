import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SkinType } from '../../lib/db/entities.ts';
import { activeDays, previewSteps } from '../../lib/skin/ready.ts';
import { basicGone, eligible, effective, insertByRank } from '../../lib/skin/suggest.ts';
import { sparesOf, swapIn } from '../../lib/routine/spares.ts';
import { addToShelf } from '../products/actions.ts';
import { daysText } from '../routine/dates.ts';
import { ReadyCard, ReadyQuestion, type ReadyGroup } from '../routine/ReadyCard.tsx';
import { useProfile } from '../setup/profileStore.ts';
import '../setup/strings.ts';
import { saveRoutine } from './actions.ts';
import { stepSub } from './dayRows.tsx';
import type { Skin } from './hooks.ts';
import './strings.ts';

const AddProductSheet = lazy(() => import('../products/AddProductSheet.tsx'));
const SKIN_TYPES: readonly SkinType[] = ['dry', 'normal', 'oily', 'combination', 'sensitive'];

/** The one optional question as a small chip row, only while it is unanswered (it is under More on the Plan tab afterwards). Sensitive skin starts actives slowly. */
export function SkinTypeQuestion() {
  const { t } = useTranslation();
  const skinType = useProfile((s) => s.profile?.skinType);
  const loaded = useProfile((s) => s.loaded);
  if (!loaded || skinType) return null;
  return <ReadyQuestion prefix="skin" label={t('setup.skinType')} value={skinType} options={SKIN_TYPES.map((v) => ({ value: v, label: t(`setup.skin.${v}`) }))} onPick={(v) => void useProfile.getState().save({ skinType: v })} />;
}const KEY = { cleanser: 'cleanse', moisturiser: 'moisturise', spf: 'spf' } as const;

/**
 * The empty-shelf card of Skin care: her shelf as a Morning and Evening routine together, each active with the days the plan gives it, missing basics with Add,
 * spares with a one-tap swap and the one skin-type question. No confirm button: the normal routine card takes over once there is a product.
 */
export function SkinReady({ skin }: { skin: Skin }) {
  const { t, i18n } = useTranslation();
  const [adding, setAdding] = useState<{ type?: string } | null>(null);
  const plan = skin.nights(skin.today, 7);
  const lists = { am: effective(skin.routineProducts, 'am', skin.saved.am, skin.ranOut), pm: effective(skin.routineProducts, 'pm', skin.saved.pm, skin.ranOut) };
  const groups: ReadyGroup[] = (['am', 'pm'] as const).map((w) => ({
    id: w, label: t(`skin.sched.${w}`),
    rows: previewSteps(lists[w], w, (ty) => basicGone(ty, skin.saved[w], skin.products)).map((s) => {
      if (!s.product) return { id: `miss:${w}:${s.type}`, label: t(`skin.step.${KEY[s.type as keyof typeof KEY]}.name`), onAdd: () => setAdding({ type: s.type }) };
      const days = activeDays(plan, s.type);
      return { id: s.product.id, label: s.product.name, sub: [stepSub(s.product, t), days.length ? daysText(days, i18n.language, '') : ''].filter(Boolean).join(' · ') };
    }),
    spares: sparesOf(skin.routineProducts, lists[w], (p) => eligible(p, w)).map((sp) => ({ id: sp.product.id, label: sp.product.name, onSwap: () => void saveRoutine(w, swapIn(lists[w], sp, insertByRank), skin.saved[w], skin.products) })),
  }));
  const built = new Set([...lists.am, ...lists.pm].map((p) => p.id)).size;
  return (
    <>
      <ReadyCard prefix="skin" built={built} groups={groups} onAdd={() => setAdding({})}
        question={<SkinTypeQuestion />} />
      {adding && <Suspense fallback={null}><AddProductSheet kind="skin" type={adding.type} open onClose={() => setAdding(null)} onAddShelf={(d) => addToShelf('skin', d)} onAdded={() => undefined} /></Suspense>}
    </>
  );
}
