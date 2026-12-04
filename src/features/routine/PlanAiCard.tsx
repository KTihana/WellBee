import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUp, Check, KeyRound, Sparkles } from 'lucide-react';
import { Button, Card, Chip } from '../../components/ui';
import { useToast } from '../../lib/log';
import { getStoredGeminiKey, MissingAiKeyError, setStoredGeminiKey } from '../../lib/ai/productScanner.ts';
import { applyPlanActions, askPlanAi, type PlanAiResponse, type PlanDomain } from '../../lib/ai/planAi.ts';
import { dayKey } from '../water/water.ts';
import '../scanner/strings.ts';
import './planAiStrings.ts';
import './planAi.css';

export function PlanAiCard({ domain }: { domain: PlanDomain }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const today = dayKey();

  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState(() => getStoredGeminiKey());
  const [res, setRes] = useState<PlanAiResponse | null>(null);
  const [selected, setSelected] = useState<boolean[]>([]);

  const chips = t(`planAi.chips.${domain}`, { returnObjects: true }) as string[];

  const ask = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const out = await askPlanAi(domain, q, today, lang);
      setRes(out);
      setSelected(out.actions.map(() => true));
      setText('');
      setNeedsKey(false);
    } catch (e) {
      if (e instanceof MissingAiKeyError) setNeedsKey(true);
      else setErr(e instanceof Error ? e.message : t('scanner.errGeneric'));
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(text);
  };

  const pickedActions = res ? res.actions.filter((_, i) => selected[i]) : [];

  const handleApply = async () => {
    if (!pickedActions.length || applying) return;
    setApplying(true);
    try {
      const n = await applyPlanActions(pickedActions);
      if (n > 0) {
        useToast.getState().show(t('planAi.applied'));
        setRes(null);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('log.error'));
    } finally {
      setApplying(false);
    }
  };

  return (
    <Card className="pai" data-testid={`plan-ai-${domain}`}>
      <div className="pai__head">
        <Sparkles className="nav-icon" aria-hidden="true" />
        <h2 className="ui-card__title">{t('planAi.title')}</h2>
      </div>

      <form className="pai__bar" onSubmit={onSubmit}>
        <input
          className="pai__input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={busy ? t('planAi.thinking') : t(`planAi.ph.${domain}`)}
          aria-label={t('planAi.title')}
          disabled={busy}
          data-testid={`plan-ai-input-${domain}`}
        />
        <button
          type="submit"
          className="pai__send"
          disabled={!text.trim() || busy}
          aria-label={t('planAi.send')}
          data-testid={`plan-ai-send-${domain}`}
        >
          <ArrowUp className="nav-icon" aria-hidden="true" />
        </button>
      </form>

      {!res && Array.isArray(chips) && (
        <div className="ui-chips">
          {chips.map((c) => (
            <Chip key={c} onClick={() => void ask(c)} disabled={busy}>
              {c}
            </Chip>
          ))}
        </div>
      )}

      {needsKey && (
        <div className="pai__reply">
          <p className="pai__text" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontWeight: 600 }}>
            <KeyRound className="nav-icon" aria-hidden="true" />
            {t('scanner.keyTitle')}
          </p>
          <div className="pai__actions">
            <input
              type="password"
              className="ui-input"
              style={{ flex: 1, minWidth: 0 }}
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder={t('scanner.keyPlaceholder')}
            />
            <Button
              type="button"
              size="sm"
              variant="primary"
              disabled={!keyDraft.trim()}
              onClick={() => { setStoredGeminiKey(keyDraft.trim()); setNeedsKey(false); }}
            >
              {t('scanner.keySave')}
            </Button>
          </div>
        </div>
      )}

      {err && <p className="ui-muted" role="alert">{err}</p>}

      {res && (
        <div className="pai__reply" data-testid={`plan-ai-reply-${domain}`}>
          <p className="pai__text">{res.reply}</p>
          {res.actions.length > 0 && (
            <div className="ui-chips">
              {res.actions.map((a, idx) => (
                <Chip
                  key={`${a.type}-${idx}`}
                  active={selected[idx]}
                  onClick={() => setSelected((cur) => cur.map((v, i) => (i === idx ? !v : v)))}
                >
                  {a.label}
                </Chip>
              ))}
            </div>
          )}
          <div className="pai__actions">
            {pickedActions.length > 0 && (
              <Button type="button" size="sm" variant="primary" disabled={applying} onClick={() => void handleApply()} data-testid={`plan-ai-apply-${domain}`}>
                <Check className="nav-icon" aria-hidden="true" />
                {pickedActions.length === 1 ? t('planAi.applyOne') : t('planAi.apply', { count: pickedActions.length })}
              </Button>
            )}
            <Button type="button" size="sm" onClick={() => setRes(null)}>
              {t('planAi.dismiss')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
