import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Button, Card, ConfirmSheet } from '../../components/ui';
import { repos } from '../../lib/db/repos.ts';
import type { DnaGenotypes } from '../../lib/db/entities.ts';
import { useToast } from '../../lib/log';
import { useDna } from '../../lib/dna/dnaStore.ts';
import { useLock } from '../lock/lockStore.ts';
import { removeWithPin } from './protectedActions.ts';
import { DnaImportButton, DnaImportStatus } from './DnaImport.tsx';
import './importStrings.ts';

type Summary = Pick<DnaGenotypes, 'format' | 'snpCount'>;
let known: Summary | null | undefined; // what the last read found (the genotypes themselves are not kept in memory)
/** Read the import summary ahead of time (WarmRunner), so Settings draws this card in its final shape at once. */
export async function warmDnaSummary(): Promise<void> {
  try { const x = await repos.dnaGenotypes.getMain(); known = x ? { format: x.format, snpCount: x.snpCount } : null; } catch { /* locked */ }
}

const fmtN = (n: number, lang: string) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-US');

/** Settings > DNA: add / replace / remove. Remove opens the shared confirm sheet (it cannot be undone); the PIN is asked when confirming. */
export function DnaSettingsCard() {
  const { t, i18n } = useTranslation();
  const unlocked = useLock((s) => s.status === 'unlocked');
  const importPhase = useDna((s) => s.import.phase);
  const profileStatus = useDna((s) => s.profileStatus);
  const [g, setG] = useState<Summary | null | undefined>(known);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!unlocked) { setG(null); return; }
    let live = true;
    void warmDnaSummary().then(() => { if (live) setG(known ?? null); });
    return () => { live = false; };
  }, [unlocked, importPhase, profileStatus]);

  const remove = async () => {
    if (!(await removeWithPin())) return; // cancelled at the PIN: nothing was removed
    setConfirm(false);
    known = null;
    setG(null);
    useToast.getState().show(t('dna.import.removed'));
  };
  return (
    <Card className="ui-stack" data-testid="dna-settings">
      <div className="ui-card__title">{t('dna.import.title')}</div>
      {g === undefined ? null : g ? (
        <>
          <p className="ui-muted settings-note" data-testid="dna-settings-state">
            {t('dna.import.added')}: {t('dna.import.addedMeta', { format: t(`dna.import.fmt.${g.format ?? 'unknown'}`, { defaultValue: t('dna.import.fmt.unknown') }), n: fmtN(g.snpCount, i18n.language) })}
          </p>
          <div className="dna-settings__actions">
            <DnaImportButton label={t('dna.import.replace')} variant="secondary" reason="replace" />
            <Button className="sheet__delete" onClick={() => setConfirm(true)} data-testid="dna-remove"><Trash2 className="nav-icon" aria-hidden="true" />{t('dna.import.removeShort')}</Button>
          </div>
          {confirm && (
            <ConfirmSheet testId="dna-remove-confirm" title={t('dna.import.removeTitle')} text={t('dna.import.removeText')} cancelLabel={t('dna.import.keep')}
              confirmLabel={t('dna.import.confirmRemove')} onCancel={() => setConfirm(false)} onConfirm={() => void remove()} />
          )}
        </>
      ) : (
        <>
          <p className="ui-muted settings-note">{t('dna.import.none')}</p>
          <div className="dna-settings__actions"><DnaImportButton /></div>
        </>
      )}
      <DnaImportStatus />
    </Card>
  );
}
