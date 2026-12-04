import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { HAIR_BODY } from '../../lib/hair/catalog.ts';
import { eligible, effective, insertByRank } from '../../lib/hair/suggest.ts';
import { sparesOf, swapIn } from '../../lib/routine/spares.ts';
import { addToShelf } from '../products/actions.ts';
import { ReadyCard, ReadyQuestion, type ReadyGroup } from '../routine/ReadyCard.tsx';
import { saveRoutine, setHairType } from './actions.ts';
import type { Hair } from './hooks.ts';
import { hairSub, stepLabel } from './labels.ts';
import './strings.ts';

const AddProductSheet = lazy(() => import('../products/AddProductSheet.tsx'));
/** The one optional question as a small chip row, only while it is unanswered (it is under More on the Plan tab afterwards). The hair type sets how often to wash. */
export function HairTypeQuestion({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  if (hair.hairType) return null;
  return <ReadyQuestion prefix="hair" label={t('hair.edit.hairType')} value={hair.hairType} options={HAIR_BODY.map((v) => ({ value: v, label: t(`hair.hairType.${v}`) }))} onPick={(v) => void setHairType(v)} />;
}

const PICKABLE = ['shampoo', 'conditioner', 'mask', 'oil', 'scalp', 'leaveIn', 'heat', 'styling', 'dry'];

/**
 * The empty-shelf card of Hair care: the Wash day built from her shelf (the heat step only when she uses heat, the mask about once a week by itself), missing
 * shampoo / conditioner with Add, spares with a one-tap swap, the one hair-type question (it sets how often to wash). No confirm button: the normal routine card takes over once there is a product.
 */
export function HairReady({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState<{ type?: string } | null>(null);
  const list = effective(hair.products, 'wash', hair.saved.wash, hair.ranOut);
  const steps = hair.steps({ date: hair.today, kind: 'wash', mask: false, oil: false });
  const groups: ReadyGroup[] = [{
    id: 'wash',
    rows: steps.map((s, i) => s.product
      ? { id: s.product.id, label: s.product.name, sub: hairSub(s.product, t) }
      : { id: `miss:${s.key}:${i}`, label: stepLabel(s, t), ...(PICKABLE.includes(s.key) ? { onAdd: () => setAdding({ type: s.key }) } : {}) }),
    spares: sparesOf(hair.products, list, (p) => eligible(p.type, 'wash')).map((sp) => ({ id: sp.product.id, label: sp.product.name, onSwap: () => void saveRoutine('wash', swapIn(list, sp, insertByRank), hair.saved.wash, hair.products) })),
  }];
  return (
    <>
      <ReadyCard prefix="hair" built={hair.products.length} groups={groups} onAdd={() => setAdding({})}
        question={<HairTypeQuestion hair={hair} />} />
      {adding && <Suspense fallback={null}><AddProductSheet kind="hair" type={adding.type} open onClose={() => setAdding(null)} onAddShelf={(d) => addToShelf('hair', d)} onAdded={() => undefined} /></Suspense>}
    </>
  );
}
