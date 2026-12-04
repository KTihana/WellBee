import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, KeyRound, Send, Sparkles, Wand2 } from 'lucide-react';
import { Button, Chip, Disclosure, SwitchRow } from '../../components/ui';
import type { Dream } from '../../lib/db/entities.ts';
import { getStoredGeminiKey, MissingAiKeyError, setStoredGeminiKey } from '../../lib/ai/productScanner.ts';
import {
  askDreamFollowUp,
  DREAM_LENSES,
  interpretDream,
  loadWakingPref,
  saveWakingPref,
  tidyDream,
  type DreamInterpretation,
  type DreamLens,
  type DreamTidyResult,
} from '../../lib/ai/dreamAi.ts';
import './dreamAiStrings.ts';
import '../scanner/strings.ts';
import './dreamAi.css';

interface Props {
  dream: Pick<Dream, 'title' | 'text' | 'date' | 'lucid' | 'vivid' | 'tags'>;
  onAppendReflection: (block: string) => void;
  onApplyTidy: (tidy: DreamTidyResult) => void;
}

export function DreamAiReflect({ dream, onAppendReflection, onApplyTidy }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';

  const [open, setOpen] = useState(true);
  const [lens, setLens] = useState<DreamLens>('jungian');
  const [wakingOn, setWakingOn] = useState(() => loadWakingPref());
  const [busy, setBusy] = useState<'interpret' | 'tidy' | 'qa' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState(() => getStoredGeminiKey());
  const [result, setResult] = useState<DreamInterpretation | null>(null);
  const [tidy, setTidy] = useState<DreamTidyResult | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [qaInput, setQaInput] = useState('');
  const [qaItems, setQaItems] = useState<{ q: string; a: string }[]>([]);

  const toggleWaking = () => {
    const next = !wakingOn;
    setWakingOn(next);
    saveWakingPref(next);
  };

  const handleErr = (e: unknown) => {
    if (e instanceof MissingAiKeyError) setNeedsKey(true);
    else setErr(e instanceof Error ? e.message : t('scanner.errGeneric'));
  };

  const runInterpret = async () => {
    if (!dream.text.trim()) { setErr(t('dreamAi.noText')); return; }
    setBusy('interpret');
    setErr(null);
    setSavedNotice(false);
    try {
      const res = await interpretDream(dream, lens, lang, wakingOn);
      setResult(res);
      setNeedsKey(false);
    } catch (e) {
      handleErr(e);
    } finally {
      setBusy(null);
    }
  };

  const runTidy = async () => {
    if (!dream.text.trim()) { setErr(t('dreamAi.noText')); return; }
    setBusy('tidy');
    setErr(null);
    try {
      const res = await tidyDream(dream.text, dream.title ?? '', lang);
      setTidy(res);
      setNeedsKey(false);
    } catch (e) {
      handleErr(e);
    } finally {
      setBusy(null);
    }
  };

  const runQa = async (qText: string) => {
    const q = qText.trim();
    if (!q || !dream.text.trim() || busy) return;
    setBusy('qa');
    setErr(null);
    try {
      const a = await askDreamFollowUp(dream, lens, q, lang);
      setQaItems((cur) => [...cur, { q, a }]);
      setQaInput('');
      setNeedsKey(false);
    } catch (e) {
      handleErr(e);
    } finally {
      setBusy(null);
    }
  };

  const saveInterpretation = () => {
    if (!result) return;
    const lines = [
      `[${t(`dreamAi.lens.${result.lens}`)}] ${result.headline}`,
      result.summary,
      ...result.symbols.map((s) => `• ${s.symbol}: ${s.meaning}`),
      ...(result.wakingLink ? [result.wakingLink] : []),
      ...(result.reflectionQuestion ? [`? ${result.reflectionQuestion}`] : []),
    ];
    onAppendReflection(lines.join('\n'));
    setSavedNotice(true);
  };

  return (
    <div className="dai" data-testid="dream-ai-panel">
      <Disclosure open={open} onToggle={() => setOpen(!open)} testId="dream-ai-toggle">
        {t('dreamAi.sectionTitle')}
      </Disclosure>

      {open && (
        <>
          <div className="ui-chips" role="group" aria-label={t('dreamAi.lensLabel')}>
            {DREAM_LENSES.map((l) => (
              <Chip key={l} active={lens === l} onClick={() => setLens(l)} data-testid={`dream-lens-${l}`}>
                {t(`dreamAi.lens.${l}`)}
              </Chip>
            ))}
          </div>

          <SwitchRow
            label={t('dreamAi.wakingToggle')}
            on={wakingOn}
            onToggle={toggleWaking}
            testId="dream-ai-waking"
          />

          <div className="dai__actions">
            <Button type="button" variant="primary" disabled={!!busy} onClick={() => void runInterpret()} data-testid="dream-ai-interpret">
              <Sparkles className="nav-icon" aria-hidden="true" />
              {busy === 'interpret' ? t('dreamAi.interpreting') : t('dreamAi.interpretBtn')}
            </Button>
            <Button type="button" disabled={!!busy} onClick={() => void runTidy()} data-testid="dream-ai-tidy">
              <Wand2 className="nav-icon" aria-hidden="true" />
              {busy === 'tidy' ? t('dreamAi.tidying') : t('dreamAi.tidyBtn')}
            </Button>
          </div>

          {needsKey && (
            <div className="dai__card" data-testid="dream-ai-key">
              <span className="dai__headline" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <KeyRound className="nav-icon" aria-hidden="true" />
                {t('scanner.keyTitle')}
              </span>
              <p className="dai__sub">{t('scanner.keyHint')}</p>
              <div className="dai__qa-row">
                <input
                  type="password"
                  className="ui-input"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder={t('scanner.keyPlaceholder')}
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!keyDraft.trim()}
                  onClick={() => { setStoredGeminiKey(keyDraft.trim()); setNeedsKey(false); void runInterpret(); }}
                >
                  {t('scanner.keySave')}
                </Button>
              </div>
            </div>
          )}

          {err && <p className="dai__sub" role="alert">{err}</p>}

          {tidy && (
            <div className="dai__card" data-testid="dream-ai-tidy-card">
              {tidy.title && <p className="dai__headline">{tidy.title}</p>}
              <p className="dai__body">{tidy.cleanedText}</p>
              {tidy.tags.length > 0 && (
                <div className="ui-chips">
                  {tidy.tags.map((tg) => <span key={tg} className="dai__badge">#{tg}</span>)}
                </div>
              )}
              <Button type="button" size="sm" variant="primary" onClick={() => { onApplyTidy(tidy); setTidy(null); }} data-testid="dream-ai-apply-tidy">
                <Check className="nav-icon" aria-hidden="true" />
                {t('dreamAi.applyTidy')}
              </Button>
            </div>
          )}

          {result && (
            <div className="dai__card" data-testid="dream-ai-result">
              <p className="dai__headline">{result.headline}</p>
              <p className="dai__body">{result.summary}</p>

              {result.symbols.length > 0 && (
                <>
                  <span className="dai__label">{t('dreamAi.symbolsHead')}</span>
                  <ul className="dai__sym-list">
                    {result.symbols.map((s, i) => (
                      <li key={i} className="dai__sym-row">
                        <span className="dai__sym-head">{s.symbol}</span>
                        <span className="dai__sub">{s.meaning}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {result.wakingLink && (
                <>
                  <span className="dai__label">{t('dreamAi.wakingHead')}</span>
                  <p className="dai__body">{result.wakingLink}</p>
                </>
              )}

              {result.reflectionQuestion && (
                <>
                  <span className="dai__label">{t('dreamAi.questionHead')}</span>
                  <p className="dai__body"><em>{result.reflectionQuestion}</em></p>
                </>
              )}

              <Button type="button" size="sm" onClick={saveInterpretation} data-testid="dream-ai-save-note">
                <Check className="nav-icon" aria-hidden="true" />
                {savedNotice ? t('dreamAi.savedNote') : t('dreamAi.saveToNote')}
              </Button>

              <span className="dai__label">{t('dreamAi.qaTitle')}</span>
              <div className="ui-chips">
                {(['symbol', 'shadow', 'dialogue'] as const).map((k) => (
                  <Chip key={k} onClick={() => void runQa(t(`dreamAi.qaStarters.${k}`))}>
                    {t(`dreamAi.qaStarters.${k}`)}
                  </Chip>
                ))}
              </div>

              {qaItems.length > 0 && (
                <div className="dai__qa-list">
                  {qaItems.map((it, idx) => (
                    <div key={idx} className="dai__qa-item">
                      <span className="dai__sub"><strong>{it.q}</strong></span>
                      <span className="dai__body">{it.a}</span>
                      <Button type="button" size="sm" onClick={() => onAppendReflection(`Q: ${it.q}\n${it.a}`)}>
                        {t('dreamAi.saveToNote')}
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="dai__qa-row">
                <input
                  className="ui-input"
                  value={qaInput}
                  onChange={(e) => setQaInput(e.target.value)}
                  placeholder={t('dreamAi.qaPh')}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void runQa(qaInput); } }}
                  data-testid="dream-ai-qa-input"
                />
                <Button type="button" size="sm" variant="primary" disabled={!qaInput.trim() || !!busy} onClick={() => void runQa(qaInput)}>
                  <Send className="nav-icon" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
