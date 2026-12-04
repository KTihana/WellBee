import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Button, CloseButton, Segmented, SwitchRow } from '../../components/ui';
import type { Dream } from '../../lib/db/entities.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import {
  analyzeDreamSymbols,
  generateDreamDigest,
  loadWakingPref,
  saveWakingPref,
  type DreamDigestResult,
  type DreamSymbolEntry,
} from '../../lib/ai/dreamAi.ts';
import './dreamAiStrings.ts';
import './dreamAi.css';

type Tab = 'symbols' | 'digest';

export function DreamInsightsSheet({ open, onClose, dreams }: { open: boolean; onClose: () => void; dreams: readonly Dream[] }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const [tab, setTab] = useState<Tab>('symbols');
  const [wakingOn, setWakingOn] = useState(() => loadWakingPref());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [symbols, setSymbols] = useState<DreamSymbolEntry[] | null>(null);
  const [digest, setDigest] = useState<DreamDigestResult | null>(null);

  const liveDreams = dreams.filter((d) => !d.deletedAt && d.text.trim());

  const runSymbols = async () => {
    if (!liveDreams.length || busy) return;
    setBusy(true);
    setErr(null);
    try {
      setSymbols(await analyzeDreamSymbols(liveDreams, lang));
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('scanner.errGeneric'));
    } finally {
      setBusy(false);
    }
  };

  const runDigest = async () => {
    if (!liveDreams.length || busy) return;
    setBusy(true);
    setErr(null);
    try {
      setDigest(await generateDreamDigest(liveDreams, lang, wakingOn));
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('scanner.errGeneric'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} labelledBy="dream-insights-title">
      <div className="sheet__body ui-stack" data-testid="dream-insights-sheet">
        <div className="sheet__head">
          <h2 id="dream-insights-title" className="ui-card__title">{t('dreamAi.insightsTitle')}</h2>
          <CloseButton onClick={onClose} />
        </div>

        <Segmented<Tab>
          label={t('dreamAi.insightsTitle')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'symbols', label: t('dreamAi.tabSymbols'), testId: 'dream-tab-symbols' },
            { value: 'digest', label: t('dreamAi.tabDigest'), testId: 'dream-tab-digest' },
          ]}
        />

        {liveDreams.length === 0 ? (
          <p className="ui-muted">{t('dreamAi.needDreams')}</p>
        ) : tab === 'symbols' ? (
          <div className="ui-stack">
            <Button type="button" variant="primary" block disabled={busy} onClick={() => void runSymbols()} data-testid="dream-scan-symbols">
              <Sparkles className="nav-icon" aria-hidden="true" />
              {busy ? t('dreamAi.scanning') : t('dreamAi.scanSymbols')}
            </Button>
            {err && <p className="dai__sub" role="alert">{err}</p>}
            {symbols && (
              <ul className="dai__sym-list" data-testid="dream-symbols-list">
                {symbols.map((s, i) => (
                  <li key={i} className="dai__sym-row">
                    <div className="dai__sym-head">
                      <span>{s.symbol}</span>
                      <span className="dai__badge">{t('dreamAi.occurrences', { count: s.occurrences })}</span>
                    </div>
                    <p className="dai__body">{s.personalPattern}</p>
                    {s.jungianNote && <p className="dai__sub">{s.jungianNote}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="ui-stack">
            <SwitchRow
              label={t('dreamAi.wakingToggle')}
              on={wakingOn}
              onToggle={() => { const next = !wakingOn; setWakingOn(next); saveWakingPref(next); }}
            />
            <Button type="button" variant="primary" block disabled={busy} onClick={() => void runDigest()} data-testid="dream-gen-digest">
              <Sparkles className="nav-icon" aria-hidden="true" />
              {busy ? t('dreamAi.scanning') : t('dreamAi.genDigest')}
            </Button>
            {err && <p className="dai__sub" role="alert">{err}</p>}
            {digest && (
              <div className="dai__card" data-testid="dream-digest-card">
                <p className="dai__headline">{digest.headline}</p>
                <p className="dai__body">{digest.emotionalArc}</p>
                {digest.recurringThemes.length > 0 && (
                  <>
                    <span className="dai__label">{t('dreamAi.themesHead')}</span>
                    <div className="ui-chips">
                      {digest.recurringThemes.map((th, i) => <span key={i} className="dai__badge">{th}</span>)}
                    </div>
                  </>
                )}
                {digest.wakingParallels && (
                  <>
                    <span className="dai__label">{t('dreamAi.wakingHead')}</span>
                    <p className="dai__body">{digest.wakingParallels}</p>
                  </>
                )}
                {digest.gentlePrompt && (
                  <>
                    <span className="dai__label">{t('dreamAi.questionHead')}</span>
                    <p className="dai__body"><em>{digest.gentlePrompt}</em></p>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
