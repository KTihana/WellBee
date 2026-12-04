import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { refill, removeProduct, saveProduct } from './actions.ts';
import SuppSheet, { type Editing } from './SuppSheet.tsx';

/** The supplement sheet wired to its actions, for screens that only edit (Today): one place for save / remove / new pack. */
export function SuppEditor({ editing, onClose }: { editing: Editing | null; onClose: () => void }) {
  const profile = useDnaTargetProfile();
  return (
    <SuppSheet editing={editing} suggest={profile?.lists['supplements.suggest'] ?? []} avoid={profile?.lists['supplements.avoid'] ?? []} onClose={onClose}
      onSave={(p, f) => { onClose(); void saveProduct(p, f); }} onRemove={(p) => { onClose(); void removeProduct(p.records); }} onRefill={(p) => void refill(p.primary)} />
  );
}
