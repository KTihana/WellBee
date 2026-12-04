import { mindForReport } from '../../lib/mind/care.ts';
import { mindSections } from '../../lib/mindReport.ts';
import '../mind/careStrings.ts';
import { useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Chip, Disclosure, Segmented } from '../../components/ui';
import { PdfSheet } from '../pdf/PdfSheet.tsx';
import { usePdfLang } from '../pdf/lang.ts';
import { AREAS, getInstalledOn, loadDetail, loadInclude, loadPeriod, saveDetail, periodRange, saveInclude, savePeriod, type AreaId, type Include, type ReportPeriod, type Detail } from './areas.ts';
import { buildReportDoc, doctorFileName } from './reportDoc.ts';
import { useReportData } from './useReportData.ts';
import '../health/strings.ts';
import { trackerSections, trackerSummary } from '../../lib/trackersReport.ts';
import '../peptides/strings.ts';
import { peptidesForReport, peptideSummary } from '../../lib/peptides.ts';
import '../teeth/strings.ts';
import { teethForReport } from '../../lib/teeth.ts';
import { teethSections, teethSummary } from '../../lib/teethReport.ts';
import './strings.ts';

const KINDS = ['m1', 'm3', 'm12', 'all', 'custom'] as const;

/**
 * The doctor report: one card on Health > Review. Tap it for the sheet: period, one switch per area (smart defaults, remembered), the language
 * of the file, a live preview and Download. The PDF is made on this device; nothing is uploaded.
 */
export function ReportCard() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Card className="ui-stack docrep" data-testid="report-card">
      <h2 className="ui-card__title">{t('report.card')}</h2>
      <Button variant="primary" block onClick={() => setOpen(true)} data-testid="report-open"><FileDown className="nav-icon" aria-hidden="true" />{t('report.cardGo')}</Button>
      {open && <ReportSheet onClose={() => setOpen(false)} />}
    </Card>
  );
}

function ReportSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { lang, setLang, t: ft } = usePdfLang();
  const [period, setPeriodState] = useState<ReportPeriod>(loadPeriod);
  const [include, setIncludeState] = useState<Include>(loadInclude);
  const [detail, setDetailState] = useState<Detail>(loadDetail);
  const [moreInclude, setMoreInclude] = useState(false);
  const setDetail = (d: Detail) => { setDetailState(d); saveDetail(d); };
  const data = useReportData(lang);
  const setPeriod = (p: ReportPeriod) => { setPeriodState(p); savePeriod(p); };
  const setInclude = (id: AreaId, on: boolean) => { const n = { ...include, [id]: on }; setIncludeState(n); saveInclude(n); };
  const installedOn = getInstalledOn(data.today);
  const range = periodRange(period, data.today, data.earliest, installedOn);
  const teethRep = useMemo(() => teethForReport(range, data.teethData), [data.teethData, range.from, range.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const doc = useMemo(() => buildReportDoc({ ...data, range, extra: [...trackerSections(data.trackers, range, ft as never, lang), { id: 'peptides', blocks: peptidesForReport(data.peptideData, range, ft as never, lang) }, { id: 'teeth', blocks: teethSections(teethRep, ft as never, lang, detail === 'full') }, ...mindSections(mindForReport(data.mindRows, data.mood, data.model, range), ft as never, lang)], extraSummary: [...trackerSummary(data.trackers, range, include, ft as never, lang, data.body), ...(include.peptides ? peptideSummary(data.peptideData, range, ft as never, lang) : []), ...teethSummary(teethRep, include, ft as never)] }, include, ft as never, lang, detail), [data, teethRep, range.from, range.to, include, ft, lang, detail]); // eslint-disable-line react-hooks/exhaustive-deps
  const custom = period.kind === 'custom' ? period : { kind: 'custom' as const, from: range.from, to: range.to };
  const controls = (
    <>
      <Segmented<ReportPeriod['kind']> label={t('report.period')} value={period.kind} onChange={(k) => setPeriod(k === 'custom' ? custom : { kind: k })}
        options={KINDS.map((k) => ({ value: k, label: t(`report.s${k}`), testId: `report-${k}` }))} />
      {period.kind === 'custom' && (
        <div className="pdfsheet__dates">
          <label className="field"><span className="field__label">{t('report.from')}</span><input type="date" className="field__input" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setPeriod({ ...custom, from: e.target.value })} data-testid="report-from" /></label>
          <label className="field"><span className="field__label">{t('report.to')}</span><input type="date" className="field__input" value={custom.to} min={custom.from} max={data.today} onChange={(e) => e.target.value && setPeriod({ ...custom, to: e.target.value })} data-testid="report-to" /></label>
        </div>
      )}
      <Disclosure open={moreInclude} onToggle={() => setMoreInclude((v) => !v)} testId="report-include-more">{t('report.include')}</Disclosure>
      {moreInclude && (
        <div className="pdfsheet__incl" role="group" aria-label={t('report.include')} data-testid="report-include">
          <div className="ui-chips">
            {AREAS.filter((a) => (a.id !== 'peptides' || data.peptideData.doses.length > 0) && (a.id !== 'teeth' || data.teethData.ticks.length > 0) && (!a.id.startsWith('mind') || data.mindRows.length > 0)).map((a) => <Chip key={a.id} active={include[a.id]} onClick={() => setInclude(a.id, !include[a.id])} data-testid={`report-inc-${a.id}`}>{t(`report.area.${a.id}`)}</Chip>)}
          </div>
        </div>
      )}
    </>
  );
  return <PdfSheet open onClose={onClose} title={t('report.sheet')} fileName={doctorFileName(data.today, detail)} doc={doc} controls={controls} lang={lang} onLang={setLang} detail={detail} onDetail={setDetail} />;
}
