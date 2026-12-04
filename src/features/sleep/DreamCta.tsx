import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, Square } from 'lucide-react';
import { DictationStatus } from './DictationBar.tsx';
import type { useDictation } from './useDictation.ts';
import './dreamStrings.ts';

type Dictation = ReturnType<typeof useDictation>;

/** A bookmark ribbon over the top edge of the page with a mic on it: one tap records at once; while recording it pulses and shows the elapsed time, loading shows its progress; tap again to stop. */
export function DreamMic({ dictation: d, testId }: { dictation: Dictation; testId: string }) {
  const { t } = useTranslation();
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!d.listening) { setSecs(0); return; }
    const h = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(h);
  }, [d.listening]);
  const note = d.listening ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : d.loading ? `${d.progress}%` : '';
  return (
    <span className="jpage__ribbon-wrap">
      <button type="button" className="jpage__ribbon" aria-pressed={d.listening} aria-label={d.listening ? t('sleep.voice.stop') : t('sleep.voice.mic')} data-busy={d.loading || undefined} onClick={() => void d.toggle()} data-testid={testId}>
        <svg className="jpage__ribbon-bg" viewBox="0 0 44 56" preserveAspectRatio="none" aria-hidden="true"><path vectorEffect="non-scaling-stroke" d="M0 12Q0 0 12 0H32Q44 0 44 12V50Q44 56 39 52.8L24.5 43.6Q22 42 19.5 43.6L5 52.8Q0 56 0 50Z" /></svg>
        {d.listening ? <Square className="nav-icon" fill="currentColor" aria-hidden="true" /> : <Mic className="nav-icon" aria-hidden="true" />}
        {note && <span className="jpage__ribbon-note" aria-hidden="true">{note}</span>}
      </button>
    </span>
  );
}

/** Off the page: the voice status line (loading, listening, a friendly reason it is unavailable). */
export function DreamCta({ dictation }: { dictation: Dictation }) {
  const { t } = useTranslation();
  return (
    <div className="dd__cta">
      <DictationStatus d={dictation} />
    </div>
  );
}
