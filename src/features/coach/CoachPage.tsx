import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Mic, RotateCcw, Send, SlidersHorizontal, Sparkles, Square } from 'lucide-react';
import { Button, Card, CloseButton, SectionHeader, SortableStack, SwitchRow } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import { AI_DOMAINS, buildWellBeeContext, loadAiScope, saveAiScope, type AiDomain, type AiScope, type WellBeeSnapshot } from '../../lib/ai/context.ts';
import { COACH_ACTIONS_PROMPT, executeCoachActions, extractCoachActions } from '../../lib/ai/coachActions.ts';
import { appendDictation } from '../../lib/speech/text.ts';
import { useDictation } from '../sleep/useDictation.ts';
import { useToast } from '../../lib/log';
import '../scanner/strings.ts';
import '../sleep/dreamStrings.ts';
import './strings.ts';
import './coach.css';

const ProductPhotoScannerSheet = lazy(() => import('../scanner/ProductPhotoScannerSheet.tsx'));

interface ChatMsg {
  id: string;
  role: 'user' | 'model' | 'error';
  text: string;
  logged?: string[];
}

const CHAT_KEY = 'wellbee:ai-chat';
const API_KEY_STORAGE = 'wellbee:gemini-api-key';
import { callGeminiGenerateContent } from '../../lib/ai/geminiFetch.ts';

async function copyMessageText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fallback below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function renderInline(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i} className="coach-code">{part.slice(1, -1)}</code>;
    return part;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flushBullets = (key: string) => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={key} className="coach-list">
        {bullets.map((b, idx) => <li key={idx}>{renderInline(b)}</li>)}
      </ul>,
    );
    bullets = [];
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) { flushBullets(`ul-${i}`); return; }
    if (/^[-*•]\s+/.test(line)) {
      bullets.push(line.replace(/^[-*•]\s+/, ''));
      return;
    }
    flushBullets(`ul-${i}`);
    if (/^#{1,4}\s+/.test(line)) {
      blocks.push(<h3 key={`h-${i}`} className="coach-h">{renderInline(line.replace(/^#{1,4}\s+/, ''))}</h3>);
    } else if (/^---+$/.test(line)) {
      blocks.push(<hr key={`hr-${i}`} className="coach-hr" />);
    } else {
      blocks.push(<p key={`p-${i}`} className="coach-p">{renderInline(line)}</p>);
    }
  });
  flushBullets('ul-end');
  return <div className="coach-md">{blocks}</div>;
}

async function callGeminiDirect(apiKey: string, systemPrompt: string, messages: { role: string; text: string }[]): Promise<string> {
  const contents = messages
    .filter((m) => m.text.trim())
    .slice(-24)
    .map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));
  const data = await callGeminiGenerateContent(apiKey, {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents,
    generationConfig: { temperature: 0.65, maxOutputTokens: 2048 },
  }) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const reply = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  if (!reply) throw new Error('Model returned an empty response.');
  return reply;
}

function loadChat(): ChatMsg[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    const parsed = raw ? (JSON.parse(raw) as ChatMsg[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function CoachPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const [scope, setScope] = useState<AiScope>(() => loadAiScope());
  const [messages, setMessages] = useState<ChatMsg[]>(() => loadChat());
  const [draft, setDraft] = useState('');
  const dictation = useDictation((piece) => setDraft((cur) => appendDictation(cur, piece)));
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [aiScanOpen, setAiScanOpen] = useState(false);
  const [hasServerKey, setHasServerKey] = useState(false);
  const [apiKey, setApiKey] = useState(() => {
    try { return localStorage.getItem(API_KEY_STORAGE) ?? ''; } catch { return ''; }
  });
  const [snapshot, setSnapshot] = useState<WellBeeSnapshot | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearHold = () => {
    if (holdTimerRef.current) { clearTimeout(holdTimerRef.current); holdTimerRef.current = null; }
    holdStartRef.current = null;
  };

  const copyMsg = (text: string) => {
    void copyMessageText(text).then((ok) => {
      if (ok) {
        try { navigator.vibrate?.(15); } catch { /* ignore */ }
        useToast.getState().show(t('coach.copied'));
      }
    });
  };

  const refreshContext = useCallback(async (sc: AiScope) => {
    const snap = await buildWellBeeContext(sc, lang);
    setSnapshot(snap);
    return snap;
  }, [lang]);

  useEffect(() => {
    void refreshContext(scope);
  }, [scope, refreshContext]);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hasServerKey?: boolean } | null) => { if (d?.hasServerKey) setHasServerKey(true); })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-40))); } catch { /* ignore */ }
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [messages, busy]);

  const toggleDomain = (d: AiDomain, val: boolean) => {
    const next = { ...scope, [d]: val };
    setScope(next);
    saveAiScope(next);
  };

  const saveKey = (val: string) => {
    setApiKey(val);
    try {
      if (val.trim()) localStorage.setItem(API_KEY_STORAGE, val.trim());
      else localStorage.removeItem(API_KEY_STORAGE);
    } catch { /* ignore */ }
  };

  const sendText = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    if (!hasServerKey && !apiKey.trim()) {
      setMessages((m) => [...m, { id: `e-${Date.now()}`, role: 'error', text: t('coach.noKeyErr') }]);
      setSheetOpen(true);
      return;
    }
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text: clean };
    const nextMsgs = [...messages.filter((m) => m.role !== 'error'), userMsg];
    setMessages(nextMsgs);
    setDraft('');
    setBusy(true);
    try {
      const snap = await refreshContext(scope);
      const fullSystemPrompt = `${snap.systemPrompt}\n\n${COACH_ACTIONS_PROMPT}`;
      const cleanMsgs = nextMsgs.map((m) => ({ role: m.role, text: m.text }));
      let reply = '';
      if (apiKey.trim()) {
        try {
          reply = await callGeminiDirect(apiKey.trim(), fullSystemPrompt, cleanMsgs);
        } catch (directErr) {
          const res = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-gemini-key': apiKey.trim() },
            body: JSON.stringify({ systemPrompt: fullSystemPrompt, messages: cleanMsgs }),
          });
          const data = (await res.json().catch(() => ({}))) as { reply?: string; message?: string };
          if (!res.ok || !data.reply) throw directErr;
          reply = data.reply;
        }
      } else {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ systemPrompt: fullSystemPrompt, messages: cleanMsgs }),
        });
        const data = (await res.json().catch(() => ({}))) as { reply?: string; message?: string; error?: string };
        if (!res.ok || !data.reply) {
          if (data.error === 'NO_API_KEY') setSheetOpen(true);
          throw new Error(data.message || 'Could not reach AI.');
        }
        reply = data.reply;
      }
      const { cleanText, actions } = extractCoachActions(reply);
      let logged: string[] = [];
      if (actions.length) {
        logged = await executeCoachActions(actions).catch(() => []);
        if (logged.length) {
          useToast.getState().show(lang === 'hr' ? `Spremljeno: ${logged.join(' · ')}` : `Saved: ${logged.join(' · ')}`);
          void refreshContext(scope);
        }
      }
      setMessages((m) => [...m, { id: `m-${Date.now()}`, role: 'model', text: cleanText || reply, ...(logged.length ? { logged } : {}) }]);
    } catch (err) {
      setMessages((m) => [...m, { id: `e-${Date.now()}`, role: 'error', text: err instanceof Error ? err.message : 'Network error.' }]);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendText(draft);
  };

  const activeCount = AI_DOMAINS.filter((d) => scope[d]).length;
  const quickPrompts = ['review', 'vitamins', 'pantry', 'patterns', 'routines'] as const;

  return (
    <div className="coach-page" data-testid="coach-page">
      <SectionHeader title={t('coach.title')} />
      <SortableStack
        pageId="coach"
        className="ui-stack"
        testId="coach-stack"
        items={[
          {
            id: 'chat',
            node: (
              <Card className="coach-card" data-testid="coach-card">
                <div className="coach-head">
                  <div className="coach-head__left">
                    <span className="coach-avatar" aria-hidden="true">
                      <Sparkles className="nav-icon" />
                    </span>
                    <div className="coach-head__meta">
                      <span className="coach-sub" data-testid="coach-context-count">
                        {t('coach.seeingCount', { n: activeCount, records: snapshot?.totalRecords ?? 0 })}
                      </span>
                    </div>
                  </div>
                  <div className="coach-head__actions">
                    <Button type="button" variant="secondary" size="sm" onClick={() => setAiScanOpen(true)} data-testid="coach-scan-btn">
                      <Camera className="nav-icon" aria-hidden="true" />
                      {t('coach.photoBtn')}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => setSheetOpen(true)} data-testid="coach-scope-btn">
                      <SlidersHorizontal className="nav-icon" aria-hidden="true" />
                      {t('coach.contextBtn')}
                    </Button>
                    <Button type="button" variant="secondary" size="sm" disabled={messages.length === 0} onClick={() => setMessages([])} data-testid="coach-clear">
                      <RotateCcw className="nav-icon" aria-hidden="true" />
                      {t('coach.newChat')}
                    </Button>
                  </div>
                </div>

                <div className="coach-thread" ref={threadRef} data-testid="coach-thread" aria-live="polite">
                  {messages.length === 0 ? (
                    <div className="coach-empty">
                      <span className="coach-empty__badge" aria-hidden="true">
                        <Sparkles className="nav-icon" />
                      </span>
                      <p className="coach-empty__title">{t('coach.emptyTitle')}</p>
                      <p className="coach-empty__body">{t('coach.emptyBody')}</p>
                      <div className="coach-prompts" data-testid="coach-prompts">
                        {quickPrompts.map((k) => (
                          <button
                            key={k}
                            type="button"
                            className="coach-prompt-card"
                            disabled={busy}
                            onClick={() => void sendText(t(`coach.prompts.${k}`))}
                            data-testid={`coach-prompt-${k}`}
                          >
                            {t(`coach.prompts.${k}`)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`coach-msg coach-msg--${m.role === 'error' ? 'err' : m.role}`}
                        onClick={m.role === 'user' ? () => copyMsg(m.text) : undefined}
                        onPointerDown={m.role === 'model' ? (e) => {
                          clearHold();
                          holdStartRef.current = { x: e.clientX, y: e.clientY };
                          holdTimerRef.current = setTimeout(() => {
                            clearHold();
                            copyMsg(m.text);
                          }, 450);
                        } : undefined}
                        onPointerMove={m.role === 'model' ? (e) => {
                          const s = holdStartRef.current;
                          if (s && (Math.abs(e.clientX - s.x) > 10 || Math.abs(e.clientY - s.y) > 10)) clearHold();
                        } : undefined}
                        onPointerUp={m.role === 'model' ? clearHold : undefined}
                        onPointerCancel={m.role === 'model' ? clearHold : undefined}
                        onPointerLeave={m.role === 'model' ? clearHold : undefined}
                      >
                        {m.role === 'model' ? <FormattedReply text={m.text} /> : m.text}
                        {m.logged && m.logged.length > 0 && (
                          <div className="coach-logged" data-testid="coach-logged">
                            ✓ {m.logged.join(' · ')}
                          </div>
                        )}
                        {m.role === 'error' && (
                          <div className="coach-msg__action">
                            <Button type="button" size="sm" variant="primary" onClick={() => setSheetOpen(true)} data-testid="coach-err-key">
                              {t('coach.addApiKey')}
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  {busy && <div className="coach-msg coach-msg--model coach-msg--thinking">{t('coach.thinking')}</div>}
                </div>

                <form className="coach-composer" onSubmit={onSubmit} data-no-drag>
                  <textarea
                    className="coach-composer__in"
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendText(draft);
                      }
                    }}
                    placeholder=""
                    aria-label={t('coach.askPh')}
                    data-testid="coach-input"
                  />
                  <button
                    type="button"
                    className={`coach-mic-btn${dictation.listening ? ' coach-mic-btn--on' : ''}`}
                    aria-pressed={dictation.listening}
                    aria-label={dictation.listening ? t('sleep.voice.stop') : t('sleep.voice.mic')}
                    onClick={() => void dictation.toggle()}
                    data-testid="coach-mic"
                  >
                    {dictation.listening ? <Square className="nav-icon" aria-hidden="true" /> : <Mic className="nav-icon" aria-hidden="true" />}
                  </button>
                  <button
                    type="submit"
                    className="coach-send-btn"
                    disabled={busy || !draft.trim()}
                    aria-label={t('coach.send')}
                    data-testid="coach-send"
                  >
                    <Send className="nav-icon" aria-hidden="true" />
                  </button>
                </form>
              </Card>
            ),
          },
        ]}
      />

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} labelledBy="coach-sheet-title">
        <div className="sheet__body ui-stack" data-testid="coach-scope-sheet">
          <div className="sheet__head">
            <h2 id="coach-sheet-title" className="ui-card__title">{t('coach.sheetTitle')}</h2>
            <CloseButton onClick={() => setSheetOpen(false)} />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="coach-api-key">{t('coach.apiKeyLabel')}</label>
            {hasServerKey && <p className="coach-key-ok">{t('coach.serverKeyOk')}</p>}
            <input
              id="coach-api-key"
              type="password"
              className="ui-input field__input"
              value={apiKey}
              onChange={(e) => saveKey(e.target.value)}
              placeholder={t('coach.apiKeyPh')}
              autoComplete="off"
              data-testid="coach-api-key"
            />
            <span className="ui-muted">{t('coach.apiKeyHint')}</span>
          </div>

          <div className="field">
            <span className="field__label">{t('coach.dataSection')}</span>
            <div className="coach-scope-list">
              {AI_DOMAINS.map((d) => (
                <SwitchRow
                  key={d}
                  label={`${t(`coach.domains.${d}`)} (${snapshot?.counts[d] ?? 0})`}
                  on={scope[d]}
                  onToggle={() => toggleDomain(d, !scope[d])}
                  testId={`coach-domain-${d}`}
                />
              ))}
            </div>
          </div>
        </div>
      </Sheet>
      {aiScanOpen && (
        <Suspense fallback={null}>
          <ProductPhotoScannerSheet
            open
            onClose={() => setAiScanOpen(false)}
            onSaved={() => { void refreshContext(scope); }}
          />
        </Suspense>
      )}
    </div>
  );
}
