import { useTranslation } from 'react-i18next';
import { Mic, Square } from 'lucide-react';
import { Segmented } from '../../components/ui';
import type { VoiceLang } from '../../lib/speech/engine.ts';
import { useDictation } from './useDictation.ts';
import './dreamStrings.ts';

type Dictation = ReturnType<typeof useDictation>;

/** Mic + EN/HR pair for the label row above the dream text. */
export function DictationControls({ d }: { d: Dictation }) {
  const { t } = useTranslation();
  return (
    <div className="dictation">
      <Segmented<VoiceLang> className="dictation__lang" label={t('sleep.voice.lang')} value={d.lang} onChange={d.setLang} testId="voice-lang"
        options={[{ value: 'en', label: 'EN', testId: 'voice-lang-en' }, { value: 'hr', label: 'HR', testId: 'voice-lang-hr' }]} />
      <button type="button" className="icon-btn dictation__mic" aria-pressed={d.listening} aria-label={d.listening ? t('sleep.voice.stop') : t('sleep.voice.mic')} data-busy={d.loading || undefined} onClick={() => void d.toggle()} data-testid="voice-mic">
        {d.listening ? <Square className="nav-icon" fill="currentColor" aria-hidden="true" /> : <Mic className="nav-icon" aria-hidden="true" />}
      </button>
    </div>
  );
}

/** One calm status line under the text: download progress, listening, or a friendly reason voice is not available. */
export function DictationStatus({ d }: { d: Dictation }) {
  const { t } = useTranslation();
  const line = d.loading ? `${t('sleep.voice.preparing', { pct: d.progress })}${d.cached ? '' : ` · ${t('sleep.voice.once')}`}`
    : d.listening ? t(d.busy ? 'sleep.voice.writing' : 'sleep.voice.listening')
    : d.note ? t(`sleep.voice.${d.note}`) : '';
  if (!line) return null;
  return <p className="ui-muted dictation__status" role="status" aria-live="polite" data-testid="voice-status">{line}</p>;
}
