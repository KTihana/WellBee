import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Card, SortableStack, SwipeRow } from '../../components/ui';
import type { HistoryKind, HistoryRecord } from '../../lib/db/health-entities.ts';
import { useLog } from '../../lib/log';
import { HISTORY_KINDS, historyLabel, historyWhenText, whenText, ofHistoryKind } from '../../lib/medicalHistory.ts';
import { useProfile } from '../setup/profileStore.ts';
import { migrateProfileAllergies, removeRecord } from './actions.ts';
import { HistorySheet } from './HistorySheet.tsx';
import './strings.ts';
import './health.css';

/** Health > My history: records filled once and kept up to date. Allergies come from the profile (moved here once), so there is one list. */
export default function HistoryPage() {
  const { items, loading } = useLog('medicalHistory');
  const profile = useProfile((s) => s.profile);
  const migrated = useRef(false);
  const [sheet, setSheet] = useState<{ kind: HistoryKind; entry?: HistoryRecord } | null>(null);
  useEffect(() => {
    if (loading || migrated.current || !profile) return;
    migrated.current = true;
    void migrateProfileAllergies(profile.allergies ?? [], items);
  }, [loading, profile]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <SortableStack pageId="history" className="page-grid settings-grid settings-flow" testId="history-page"
        items={HISTORY_KINDS.map((k) => ({ id: k, node: <KindCard kind={k} items={items} onOpen={(entry) => setSheet({ kind: k, entry })} /> }))} />
      <HistorySheet open={!!sheet} onClose={() => setSheet(null)} kind={sheet?.kind ?? 'diagnosis'} entry={sheet?.entry} />
    </>
  );
}

function KindCard({ kind, items, onOpen }: { kind: HistoryKind; items: HistoryRecord[]; onOpen: (e?: HistoryRecord) => void }) {
  const { t, i18n } = useTranslation();
  const [revealed, setRevealed] = useState<string | null>(null);
  const list = ofHistoryKind(items, kind);
  const meta = (r: HistoryRecord) => (kind === 'allergy' ? [r.reaction ? ((['rash', 'hives', 'swelling', 'breathing', 'stomach', 'anaphylaxis'] as string[]).includes(r.reaction) ? t(`tracker.react.${r.reaction}`) : r.reaction) : '', r.severity ? t(`tracker.sev.${r.severity}`) : ''].filter(Boolean).join(' · ') : kind === 'diagnosis' ? historyWhenText(r, i18n.language) : whenText(r.when, i18n.language));
  return (
    <Card className="ui-stack labs__card" data-testid={`history-${kind}`}>
      <div className="labs__head">
        <h2 className="ui-card__title">{t(`tracker.h.${kind}`)}</h2>
        <button type="button" className="labs__add" onClick={() => onOpen()} aria-label={`${t('tracker.h.add')}: ${t(`tracker.h.${kind}`)}`} data-testid={`history-${kind}-add`}><Plus className="nav-icon" aria-hidden="true" /></button>
      </div>
      {list.length === 0 ? <p className="ui-empty">{t('tracker.h.empty')}</p> : (
        <ul className="labs__hist">
          {list.map((r) => {
            const itemLabel = historyLabel(r, (k, o) => t(k, o as never) as unknown as string);
            const title = kind === 'family' ? `${r.relative ? t(`tracker.rel.${r.relative}`) : ''}${r.relative && itemLabel ? ': ' : ''}${itemLabel}` : itemLabel;
            return (
              <li key={r.id}>
                <SwipeRow id={r.id} revealed={revealed === r.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeRecord(r); }} label={title} testId="history-item">
                  <button type="button" className="labs__row" onClick={() => onOpen(r)} data-testid="history-row"><span>{title}</span><b>{meta(r)}</b></button>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
