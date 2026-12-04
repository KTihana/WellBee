import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { startDictation, type Session } from '../../lib/speech/dictation.ts';
import { prepareVoice, useVoice, voiceCached, voiceSupported, type VoiceLang } from '../../lib/speech/engine.ts';

export type VoiceNote = 'denied' | 'unsupported' | 'missing' | 'failed' | 'ready';

/**
 * One-tap dictation for a text box. Tap = listen, tap again = stop. The first time, the tap only starts the one-off model download
 * (she keeps typing); from then on a tap starts listening at once. The microphone is asked for only when listening starts.
 */
export function useDictation(onPiece: (piece: string) => void) {
  const { i18n } = useTranslation();
  const [lang, setLang] = useState<VoiceLang>(i18n.language.startsWith('hr') ? 'hr' : 'en');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<VoiceNote | null>(null);
  const voice = useVoice();
  const langRef = useRef(lang); langRef.current = lang;
  const pieceRef = useRef(onPiece); pieceRef.current = onPiece;
  const session = useRef<Session | null>(null);
  const starting = useRef(false);

  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; void session.current?.stop(); session.current = null; }; }, []);

  const stop = async () => {
    const s = session.current; session.current = null; setListening(false);
    await s?.stop();
  };

  const begin = async () => {
    starting.current = true;
    try {
      session.current = await startDictation({ lang: () => langRef.current, onText: (t) => pieceRef.current(t), onBusy: setBusy });
      setListening(true);
    } catch (e) {
      setNote(e === 'denied' ? 'denied' : 'unsupported');
    } finally { starting.current = false; }
    if (!session.current && useVoice.getState().status === 'error') setNote(useVoice.getState().error === 'missing' ? 'missing' : 'failed');
  };

  /** Tap = record at once (the first time the model loads quietly first, progress is shown inline, then recording starts); tap again = stop. */
  const toggle = async () => {
    if (listening) { await stop(); return; }
    if (starting.current || voice.status === 'loading' && !voiceCached()) return;
    setNote(null);
    if (!voiceSupported()) { setNote('unsupported'); return; }
    if (!voiceCached() && voice.status !== 'ready') {
      starting.current = true;
      try { await prepareVoice(); } catch { starting.current = false; setNote(useVoice.getState().error === 'missing' ? 'missing' : 'failed'); return; }
      starting.current = false;
    }
    if (!alive.current) return;
    await begin();
  };

  return { lang, setLang, listening, busy, note, loading: voice.status === 'loading', progress: voice.progress, cached: voiceCached(), toggle };
}
