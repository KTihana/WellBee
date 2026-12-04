import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowUp,
  Check,
  Droplets,
  Footprints,
  KeyRound,
  Loader2,
  Mic,
  Moon,
  Pill,
  Scale,
  Smile,
  Sparkles,
  Square,
  Utensils,
} from 'lucide-react';
import { Button, Card } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { useToast } from '../../lib/log';
import { useStack } from '../supplements/hooks.ts';
import { slotOf } from '../../lib/supplements/stack.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import {
  getStoredGeminiKey,
  MissingAiKeyError,
  setStoredGeminiKey,
} from '../../lib/ai/productScanner.ts';
import { parseQuickLogWithAi, type QuickLogItem } from '../../lib/ai/quickLog.ts';
import { applyQuickLogItems } from '../../lib/ai/applyQuickLog.ts';
import './strings.ts';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function itemIcon(kind: QuickLogItem['kind']) {
  switch (kind) {
    case 'food': return Utensils;
    case 'water': return Droplets;
    case 'supplement': return Pill;
    case 'mood': return Smile;
    case 'steps': return Footprints;
    case 'weight': return Scale;
    case 'sleep': return Moon;
    case 'skincare':
    case 'teeth':
      return Sparkles;
  }
}

export function QuickLogCard({ day }: { day: DateKey }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const stack = useStack(day);

  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<QuickLogItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState(() => getStoredGeminiKey());

  const inputRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const latestTranscriptRef = useRef('');

  useEffect(() => {
    return () => {
      try { recRef.current?.abort(); } catch { /* ignore */ }
    };
  }, []);

  const runParse = async (rawInput: string, overrideKey?: string) => {
    const clean = rawInput.trim();
    if (!clean || parsing) return;
    setErr(null);
    setHint(null);
    setNeedsKey(false);
    setParsing(true);
    try {
      const supplements = stack.groups.flatMap((g) =>
        g.rows.map((r) => ({
          id: r.s.id,
          name: suppLabel(r.s.name),
          slot: slotOf(r.s),
        })),
      );
      const parsed = await parseQuickLogWithAi(
        clean,
        { supplements, hour: new Date().getHours(), lang },
        overrideKey ? { apiKey: overrideKey } : undefined,
      );
      if (!parsed.length) {
        setErr(t('today.qlog.nothingFound'));
        setItems([]);
        setSelected(new Set());
      } else {
        setItems(parsed);
        setSelected(new Set(parsed.map((it) => it.id)));
      }
    } catch (e) {
      if (e instanceof MissingAiKeyError) {
        setNeedsKey(true);
      } else {
        setErr(e instanceof Error ? e.message : t('today.qlog.error'));
      }
    } finally {
      setParsing(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (listening) {
      try { recRef.current?.stop(); } catch { /* ignore */ }
      setListening(false);
    }
    void runParse(text);
  };

  const toggleVoice = () => {
    setErr(null);
    setHint(null);
    if (listening) {
      try { recRef.current?.stop(); } catch { /* ignore */ }
      setListening(false);
      return;
    }

    // Native Android APK speech recognition via MainActivity bridge
    const nativeBridge = (window as unknown as {
      WellBeeNative?: { startSpeech?: (locale: string) => void };
      __wellbeeSpeechResult?: (spoken: string) => void;
      __wellbeeSpeechError?: (code: string) => void;
    }).WellBeeNative;
    if (nativeBridge?.startSpeech) {
      const prefix = text.trim() ? `${text.trim()} ` : '';
      const w = window as unknown as {
        __wellbeeSpeechResult?: (spoken: string) => void;
        __wellbeeSpeechError?: (code: string) => void;
      };
      w.__wellbeeSpeechResult = (spoken: string) => {
        setListening(false);
        const combined = `${prefix}${spoken}`.trim();
        if (combined) {
          setText(combined);
          void runParse(combined);
        }
      };
      w.__wellbeeSpeechError = (code: string) => {
        setListening(false);
        if (code !== 'cancelled') {
          setHint(t('today.qlog.voiceFallback'));
          inputRef.current?.focus();
        }
      };
      setListening(true);
      nativeBridge.startSpeech(lang === 'hr' ? 'hr-HR' : 'en-US');
      return;
    }

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setHint(t('today.qlog.voiceFallback'));
      inputRef.current?.focus();
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = lang === 'hr' ? 'hr-HR' : 'en-US';
      rec.continuous = false;
      rec.interimResults = true;
      const prefix = text.trim() ? `${text.trim()} ` : '';
      latestTranscriptRef.current = prefix;

      rec.onresult = (ev) => {
        let spoken = '';
        for (let i = 0; i < ev.results.length; i++) {
          spoken += ev.results[i][0]?.transcript ?? '';
        }
        const combined = `${prefix}${spoken}`.trim();
        latestTranscriptRef.current = combined;
        setText(combined);
      };

      rec.onerror = (ev) => {
        setListening(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setErr(t('today.qlog.micDenied'));
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setHint(t('today.qlog.voiceFallback'));
        }
      };

      rec.onend = () => {
        setListening(false);
        const finalText = latestTranscriptRef.current.trim();
        if (finalText) {
          void runParse(finalText);
        }
      };

      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setHint(t('today.qlog.voiceFallback'));
      inputRef.current?.focus();
    }
  };

  const toggleItem = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const saveSelected = async () => {
    const chosen = items.filter((it) => selected.has(it.id));
    if (!chosen.length || saving) return;
    setSaving(true);
    setErr(null);
    try {
      const count = await applyQuickLogItems(chosen, day);
      useToast.getState().show(t('today.qlog.loggedToast', { count }));
      setItems([]);
      setSelected(new Set());
      setText('');
    } catch {
      setErr(t('today.qlog.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const saveKeyAndRetry = () => {
    const clean = keyDraft.trim();
    if (!clean) return;
    setStoredGeminiKey(clean);
    setNeedsKey(false);
    void runParse(text, clean);
  };

  const formatItem = (it: QuickLogItem): string => {
    switch (it.kind) {
      case 'food': {
        const meal = t(`food.meal.${it.meal}`, { defaultValue: it.meal });
        return it.kcal > 0 ? `${meal}: ${it.name} (~${it.kcal}\u00A0kcal)` : `${meal}: ${it.name}`;
      }
      case 'water':
        return t('today.qlog.item.water', { ml: it.ml });
      case 'supplement':
        return it.label;
      case 'mood': {
        const m = t(`today.mood.level.${it.mood}`);
        return it.stressLevel
          ? t('today.qlog.item.moodStress', { mood: m, stress: it.stressLevel })
          : t('today.qlog.item.mood', { mood: m });
      }
      case 'steps':
        return t('today.qlog.item.steps', { n: it.steps.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB') });
      case 'weight':
        return t('today.qlog.item.weight', { kg: it.weightKg });
      case 'skincare':
        return t(it.when === 'am' ? 'today.qlog.item.skinAm' : 'today.qlog.item.skinPm');
      case 'teeth':
        return t(it.slot === 'morning' ? 'today.qlog.item.teethAm' : 'today.qlog.item.teethPm');
      case 'sleep': {
        const q = t(`today.sleep.level.${['awful', 'poor', 'okay', 'good', 'great'][it.quality - 1]}`);
        return it.hours != null
          ? t('today.qlog.item.sleepHours', { quality: q, h: it.hours })
          : t('today.qlog.item.sleep', { quality: q });
      }
    }
  };

  const selectedCount = items.filter((it) => selected.has(it.id)).length;

  return (
    <Card className="qlog ui-stack" data-testid="quick-log">
      <div className="qlog__head">
        <div className="qlog__title-row">
          <Sparkles className="nav-icon" aria-hidden="true" />
          <div className="ui-card__title">{t('today.qlog.title')}</div>
        </div>
        {listening && (
          <span className="qlog__live" role="status" data-testid="quick-log-listening">
            {t('today.qlog.listening')}
          </span>
        )}
      </div>

      <form className="qlog__bar" onSubmit={handleSubmit}>
        <button
          type="button"
          className="qlog__icon-btn"
          data-listening={listening ? '' : undefined}
          onClick={toggleVoice}
          aria-label={listening ? t('today.qlog.stopVoice') : t('today.qlog.startVoice')}
          aria-pressed={listening}
          data-testid="quick-log-mic"
        >
          {listening ? <Square className="nav-icon" aria-hidden="true" /> : <Mic className="nav-icon" aria-hidden="true" />}
        </button>

        <input
          ref={inputRef}
          type="text"
          className="qlog__input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('today.qlog.placeholder')}
          aria-label={t('today.qlog.title')}
          disabled={parsing || saving}
          data-testid="quick-log-input"
        />

        <button
          type="submit"
          className="qlog__icon-btn qlog__icon-btn--send"
          disabled={!text.trim() || parsing || saving}
          aria-label={t('today.qlog.parse')}
          data-testid="quick-log-send"
        >
          {parsing ? <Loader2 className="nav-icon qlog__spin" aria-hidden="true" /> : <ArrowUp className="nav-icon" aria-hidden="true" />}
        </button>
      </form>

      {hint && <p className="qlog__msg ui-muted">{hint}</p>}
      {err && <p className="qlog__msg qlog__msg--err" role="alert">{err}</p>}

      {needsKey && (
        <div className="qlog__key" data-testid="quick-log-key">
          <div className="qlog__key-head">
            <KeyRound className="nav-icon" aria-hidden="true" />
            <span>{t('today.qlog.needKey')}</span>
          </div>
          <div className="qlog__key-row">
            <input
              type="password"
              className="qlog__input"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="AIza…"
              aria-label="Gemini API key"
            />
            <Button size="sm" variant="primary" onClick={saveKeyAndRetry} disabled={!keyDraft.trim()}>
              {t('today.qlog.saveKey')}
            </Button>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <div className="qlog__review" data-testid="quick-log-review">
          <div className="qlog__chips">
            {items.map((it) => {
              const Icon = itemIcon(it.kind);
              const on = selected.has(it.id);
              return (
                <button
                  key={it.id}
                  type="button"
                  className="qlog__chip"
                  aria-pressed={on}
                  onClick={() => toggleItem(it.id)}
                  data-testid={`quick-log-chip-${it.kind}`}
                >
                  <Icon className="nav-icon" aria-hidden="true" />
                  <span>{formatItem(it)}</span>
                  {on && <Check className="nav-icon qlog__chip-check" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <div className="qlog__actions">
            <Button
              size="sm"
              variant="primary"
              onClick={() => void saveSelected()}
              disabled={!selectedCount || saving}
              data-testid="quick-log-confirm"
            >
              {saving ? t('today.qlog.saving') : t('today.qlog.logAll', { count: selectedCount })}
            </Button>
            <Button
              size="sm"
              onClick={() => { setItems([]); setSelected(new Set()); setErr(null); }}
              disabled={saving}
              data-testid="quick-log-cancel"
            >
              {t('today.qlog.clear')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
