import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { startDictation, type Session } from '../../lib/speech/dictation.ts';
import {
  getWebSpeechCtor,
  hasNativeSpeech,
  prepareVoice,
  useVoice,
  voiceCached,
  voiceSupported,
  type VoiceLang,
  type WebSpeechRecognitionLike,
} from '../../lib/speech/engine.ts';

export type VoiceNote = 'denied' | 'unsupported' | 'missing' | 'failed' | 'ready';

/**
 * One-tap dictation for any text box (Dream Diary, Journal, Nutrition, Mind, AI Coach).
 * Uses:
 *  1) Native Android APK speech recognition (`WellBeeNative.startSpeech`) when running in Android WebView.
 *  2) Built-in Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) in browsers.
 *  3) Local Whisper worker fallback if neither native nor Web Speech API is available.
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
  const webRec = useRef<WebSpeechRecognitionLike | null>(null);
  const starting = useRef(false);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      try { webRec.current?.stop(); } catch { /* ignore */ }
      webRec.current = null;
      void session.current?.stop();
      session.current = null;
    };
  }, []);

  const stop = async () => {
    if (webRec.current) {
      const r = webRec.current;
      webRec.current = null;
      setListening(false);
      try { r.stop(); } catch { /* ignore */ }
      return;
    }
    const s = session.current;
    session.current = null;
    setListening(false);
    await s?.stop();
  };

  const startNative = (): boolean => {
    if (!hasNativeSpeech()) return false;
    const w = window as unknown as {
      WellBeeNative?: { startSpeech?: (locale: string) => void };
      __wellbeeSpeechResult?: (spoken: string) => void;
      __wellbeeSpeechError?: (code: string) => void;
    };
    if (!w.WellBeeNative?.startSpeech) return false;
    w.__wellbeeSpeechResult = (spoken: string) => {
      if (!alive.current) return;
      setListening(false);
      const clean = spoken.trim();
      if (clean) pieceRef.current(clean);
    };
    w.__wellbeeSpeechError = (code: string) => {
      if (!alive.current) return;
      setListening(false);
      if (code === 'unavailable' && startWebSpeech()) return;
      if (code === 'denied') setNote('denied');
      else if (code !== 'cancelled') setNote('failed');
    };
    setListening(true);
    w.WellBeeNative.startSpeech(langRef.current === 'hr' ? 'hr-HR' : 'en-US');
    return true;
  };

  const startWebSpeech = (): boolean => {
    const Ctor = getWebSpeechCtor();
    if (!Ctor) return false;
    try {
      const rec = new Ctor();
      rec.lang = langRef.current === 'hr' ? 'hr-HR' : 'en-US';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        if (!alive.current) return;
        const start = ev.resultIndex ?? 0;
        let spoken = '';
        for (let i = start; i < ev.results.length; i++) {
          const item = ev.results[i];
          if (item?.isFinal !== false) {
            const t = item?.[0]?.transcript?.trim();
            if (t) spoken += (spoken ? ' ' : '') + t;
          }
        }
        if (spoken) pieceRef.current(spoken);
      };
      rec.onerror = (ev) => {
        if (!alive.current) return;
        webRec.current = null;
        setListening(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') setNote('denied');
        else if (ev.error !== 'no-speech' && ev.error !== 'aborted') setNote('failed');
      };
      rec.onend = () => {
        if (!alive.current) return;
        webRec.current = null;
        setListening(false);
      };
      webRec.current = rec;
      setListening(true);
      rec.start();
      return true;
    } catch {
      webRec.current = null;
      setListening(false);
      return false;
    }
  };

  const beginWhisper = async () => {
    starting.current = true;
    try {
      session.current = await startDictation({ lang: () => langRef.current, onText: (t) => pieceRef.current(t), onBusy: setBusy });
      setListening(true);
    } catch (e) {
      setNote(e === 'denied' ? 'denied' : 'unsupported');
    } finally { starting.current = false; }
    if (!session.current && useVoice.getState().status === 'error') setNote(useVoice.getState().error === 'missing' ? 'missing' : 'failed');
  };

  /** Tap = listen at once; tap again = stop. */
  const toggle = async () => {
    if (listening) { await stop(); return; }
    if (starting.current) return;
    setNote(null);

    if (startNative()) return;
    if (startWebSpeech()) return;

    if (voice.status === 'loading' && !voiceCached()) return;
    if (!voiceSupported()) { setNote('unsupported'); return; }
    if (!voiceCached() && voice.status !== 'ready') {
      starting.current = true;
      try { await prepareVoice(); } catch { starting.current = false; setNote(useVoice.getState().error === 'missing' ? 'missing' : 'failed'); return; }
      starting.current = false;
    }
    if (!alive.current) return;
    await beginWhisper();
  };

  return { lang, setLang, listening, busy, note, loading: voice.status === 'loading', progress: voice.progress, cached: voiceCached(), toggle };
}
