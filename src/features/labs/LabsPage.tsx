import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Sparkles } from 'lucide-react';
import { Button, Card, SeeLink, SortableStack } from '../../components/ui';
import type { LabReport } from '../../lib/db/entities.ts';
import { LAB_TESTS } from '../../lib/labs/tests.ts';
import { useLog } from '../../lib/log';
import { ofKind } from '../../lib/readings.ts';
import { LabDetail } from './LabDetail.tsx';
import { LabRow, useEntries } from './LabRows.tsx';
import { LabSheet } from './LabSheet.tsx';
import '../scanner/strings.ts';
import './strings.ts';

const ProductPhotoScannerSheet = lazy(() => import('../scanner/ProductPhotoScannerSheet.tsx'));

type SheetState = { test?: string; report?: LabReport } | null;
const NONE: string[] = [], GLUCOSE = ['glucose'];

/** Health > Labs: one compact row per test (out-of-range first); tap for the full view in a sheet. Fasting glucose lives in Check-ups > Blood sugar when you track it there. */
export default function LabsPage() {
  const { t } = useTranslation();
  const { items: reports, loading } = useLog('labs');
  const readings = useLog('homeReadings').items;
  const sugarThere = ofKind(readings, 'glucose').length > 0;
  const [sheet, setSheet] = useState<SheetState>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [aiScan, setAiScan] = useState(false);
  const entries = useEntries(reports, LAB_TESTS, sugarThere ? GLUCOSE : NONE);
  const shown = entries.find((e) => e.test.id === open);
  const linkGlucose = sugarThere && reports.some((r) => r.results.some((x) => x.analyte === 'glucose'));
  return (
    <>
      <SortableStack pageId="labs" className="page-grid settings-grid settings-flow" testId="labs-page" items={[
        ...(entries.length === 0 ? [{ id: 'add', node: <Card className="ui-stack" data-testid="lab-add-card"><Button variant="primary" block onClick={() => setSheet({})} data-testid="lab-add"><Plus className="nav-icon" aria-hidden="true" />{t('labs.add')}</Button><Button block onClick={() => setAiScan(true)} data-testid="lab-ai-scan"><Sparkles className="nav-icon" aria-hidden="true" />{t('scanner.labBtn')}</Button></Card> }] : []),
        ...(!loading && entries.length === 0 ? [{ id: 'empty', node: <Card><p className="ui-muted labs__empty">{t('labs.empty')}</p></Card> }] : []),
        ...(entries.length ? [{ id: 'tests', node: (
          <Card className="ui-stack labs__list" data-testid="lab-list">
            <Button variant="primary" block onClick={() => setSheet({})} data-testid="lab-add"><Plus className="nav-icon" aria-hidden="true" />{t('labs.add')}</Button>
            <Button block onClick={() => setAiScan(true)} data-testid="lab-ai-scan"><Sparkles className="nav-icon" aria-hidden="true" />{t('scanner.labBtn')}</Button>
            {entries.map((e) => <LabRow key={e.test.id} entry={e} onOpen={() => setOpen(e.test.id)} />)}
            {linkGlucose && <SeeLink to="/health/checkups" data-testid="lab-glucose-link">{t('labs.glucoseLink')}</SeeLink>}
          </Card>) }] : []),
      ]} />
      <LabDetail entry={shown} reports={reports} onClose={() => setOpen(null)} onAdd={(test) => { setOpen(null); setSheet({ test }); }} onEdit={(r) => { setOpen(null); setSheet({ report: r }); }} />
      <LabSheet open={!!sheet} onClose={() => setSheet(null)} test={sheet?.test} report={sheet?.report} />
      {aiScan && <Suspense fallback={null}><ProductPhotoScannerSheet open initialMode="lab" onClose={() => setAiScan(false)} /></Suspense>}
    </>
  );
}
