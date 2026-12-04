import type { Dream } from '../db/entities.ts';
import { getStoredGeminiKey, MissingAiKeyError } from './productScanner.ts';

export type DreamLens = 'jungian' | 'neuroscience' | 'gestalt' | 'emotional';

export const DREAM_LENSES: readonly DreamLens[] = ['jungian', 'neuroscience', 'gestalt', 'emotional'] as const;

export interface DreamInterpretation {
  lens: DreamLens;
  headline: string;
  summary: string;
  symbols: { symbol: string; meaning: string }[];
  wakingLink: string;
  reflectionQuestion: string;
}

export interface DreamTidyResult {
  title: string;
  cleanedText: string;
  tags: string[];
}

export interface DreamSymbolEntry {
  symbol: string;
  occurrences: number;
  personalPattern: string;
  jungianNote: string;
}

export interface DreamDigestResult {
  headline: string;
  emotionalArc: string;
  recurringThemes: string[];
  wakingParallels: string;
  gentlePrompt: string;
}

export interface WakingContext {
  cyclePhase?: string;
  moodAvg?: string;
  stressAvg?: string;
  sleepAvgHours?: string;
  recentNotes?: string;
}

const MODEL = 'gemini-3.5-flash-lite';
const WAKING_PREF_KEY = 'wellbee:dream-ai-waking';

export function loadWakingPref(): boolean {
  try {
    return localStorage.getItem(WAKING_PREF_KEY) !== '0';
  } catch {
    return true;
  }
}

export function saveWakingPref(on: boolean): void {
  try {
    localStorage.setItem(WAKING_PREF_KEY, on ? '1' : '0');
  } catch {
    /* ignore */
  }
}

const LENS_INSTRUCTIONS: Record<DreamLens, string> = {
  jungian: [
    'Use Carl Jung\'s analytical / depth psychology:',
    '- Look for archetypal motifs (Shadow, Persona, Anima/Animus, Self, Wise Guide, Threshold/Transition) without forcing clichés.',
    '- Focus on compensation: what waking attitude, feeling, or neglected part of the psyche might this dream be balancing?',
    '- Treat symbols as personal first (invite the dreamer\'s own associations), never rigid fortune-telling.',
  ].join('\n'),
  neuroscience: [
    'Use modern sleep neuroscience & cognitive dream psychology (Matthew Walker, William Domhoff Continuity Hypothesis, Antti Revonsuo Threat Simulation):',
    '- Explain how REM sleep processes emotional memory (amygdala–prefrontal integration), daytime residue, and emotional rehearsal.',
    '- Keep it grounded, scientific, warm, and jargon-free — no mystical claims.',
  ].join('\n'),
  gestalt: [
    'Use Fritz Perls\' Gestalt dream approach ("every person, object, and setting in the dream is a part of you"):',
    '- Explore what the main characters, obstacles, or spaces might represent as aspects of the dreamer\'s own inner state.',
    '- End with a short 1-sentence dialogue prompt ("If the [symbol] could speak to you, what would it say?").',
  ].join('\n'),
  emotional: [
    'Use an emotional & somatic nervous-system lens:',
    '- Center the core feeling tone of the dream (urgency, awe, relief, being chased, searching, stillness) rather than literal plot.',
    '- Connect the dream\'s emotional arc gently to nervous-system regulation and waking feelings.',
  ].join('\n'),
};

export function buildInterpretPrompt(
  dream: Pick<Dream, 'title' | 'text' | 'date' | 'lucid' | 'vivid' | 'tags'>,
  lens: DreamLens,
  lang: 'en' | 'hr' = 'en',
  waking?: WakingContext | null,
): string {
  const langRule = lang === 'hr'
    ? 'Write ALL text fields in warm, natural, insightful Croatian.'
    : 'Write ALL text fields in warm, clear, insightful English.';
  const wakingBlock = waking
    ? `OPTIONAL WAKING-LIFE CONTEXT AROUND ${dream.date}: ${JSON.stringify(waking)}. Gently weave in any genuine connection (e.g. luteal phase vivid dreams, high stress, short sleep) into "wakingLink" (or "" if none fits).`
    : 'No waking-life context was shared; set "wakingLink" to "".';

  return [
    'You are a thoughtful, grounded dream-reflection companion in WellBee.',
    LENS_INSTRUCTIONS[lens],
    langRule,
    wakingBlock,
    'Never diagnose medical/psychiatric conditions and never use cheesy fortune-telling.',
    `DREAM (${dream.date}${dream.lucid ? ', lucid' : ''}${dream.vivid ? ', vivid' : ''}):`,
    dream.title ? `Title: ${dream.title}` : '',
    `Text: ${dream.text}`,
    dream.tags?.length ? `Tags: ${dream.tags.join(', ')}` : '',
    'Return ONLY valid JSON:',
    '{',
    '  "headline": "1 poetic, grounded 5-10 word insight title",',
    '  "summary": "2-4 warm, clear sentences interpreting the dream through this lens",',
    '  "symbols": [{ "symbol": "key image/motif", "meaning": "1 concise sentence in this lens" }],',
    '  "wakingLink": "1 sentence linking to waking context if provided and relevant, else empty string",',
    '  "reflectionQuestion": "1 thoughtful open-ended question for the dreamer"',
    '}',
  ].filter(Boolean).join('\n');
}

export function buildTidyPrompt(text: string, existingTitle: string, lang: 'en' | 'hr' = 'en'): string {
  return [
    'Clean up a sleepy or voice-dictated dream diary entry WITHOUT changing the dreamer\'s voice, meaning, or details.',
    'Only fix obvious speech-to-text typos, missing punctuation, and run-on sentences.',
    existingTitle ? `Keep or lightly polish the title "${existingTitle}".` : 'Suggest a short, evocative 2-5 word title.',
    'Extract 3 to 5 concise lowercase 1-2 word symbol/theme tags (e.g. "water", "train", "old home", "flying").',
    lang === 'hr' ? 'Keep the cleaned text, title, and tags in Croatian.' : 'Keep the cleaned text, title, and tags in English.',
    `RAW DREAM:\n${text}`,
    'Return ONLY valid JSON: { "title": "...", "cleanedText": "...", "tags": ["..."] }',
  ].join('\n');
}

export function buildSymbolsPrompt(dreams: readonly Dream[], lang: 'en' | 'hr' = 'en'): string {
  const sample = dreams
    .filter((d) => !d.deletedAt && d.text.trim())
    .slice(0, 30)
    .map((d) => `[${d.date}] ${d.title ? `${d.title}: ` : ''}${d.text.slice(0, 260)} (tags: ${d.tags.join(', ')})`)
    .join('\n');
  return [
    'Analyze this person\'s dream diary entries to build their Personal Symbol Dictionary (Jungian + cognitive motif tracking).',
    'Identify 4 to 8 recurring or emotionally significant symbols, places, characters, or themes across their dreams.',
    lang === 'hr' ? 'Write all fields in natural Croatian.' : 'Write all fields in clear English.',
    `DREAMS:\n${sample}`,
    'Return ONLY valid JSON: { "symbols": [{ "symbol": "...", "occurrences": number, "personalPattern": "how it shows up in their dreams", "jungianNote": "1 concise Jungian / psychological angle" }] }',
  ].join('\n');
}

export function buildDigestPrompt(dreams: readonly Dream[], lang: 'en' | 'hr' = 'en', waking?: WakingContext | null): string {
  const sample = dreams
    .filter((d) => !d.deletedAt && d.text.trim())
    .slice(0, 25)
    .map((d) => `[${d.date}${d.lucid ? ' lucid' : ''}${d.vivid ? ' vivid' : ''}] ${d.title ? `${d.title}: ` : ''}${d.text.slice(0, 220)}`)
    .join('\n');
  return [
    'Create a calm, insightful Monthly Dream Digest synthesizing the dreamer\'s recent dreams.',
    'Blend Jungian depth insight with grounded sleep/emotional science. No clichés or fortune-telling.',
    waking ? `Waking-life context this month: ${JSON.stringify(waking)}` : '',
    lang === 'hr' ? 'Write all fields in natural Croatian.' : 'Write all fields in clear English.',
    `RECENT DREAMS:\n${sample}`,
    'Return ONLY valid JSON:',
    '{ "headline": "short theme of the month", "emotionalArc": "2-3 sentences on the emotional tone and shifts", "recurringThemes": ["theme 1", "theme 2", "theme 3"], "wakingParallels": "1-2 sentences on sleep/stress/cycle parallels if any", "gentlePrompt": "1 reflective question to carry forward" }',
  ].filter(Boolean).join('\n');
}

function parseJson(raw: string): Record<string, unknown> {
  const stripped = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const a = stripped.indexOf('{');
  const b = stripped.lastIndexOf('}');
  const slice = a >= 0 && b > a ? stripped.slice(a, b + 1) : stripped;
  const parsed = JSON.parse(slice) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid JSON');
  return parsed as Record<string, unknown>;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function parseInterpretation(raw: string, lens: DreamLens): DreamInterpretation {
  const obj = parseJson(raw);
  const rawSyms = Array.isArray(obj.symbols) ? obj.symbols : [];
  const symbols = rawSyms
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x) => ({ symbol: str(x.symbol), meaning: str(x.meaning) }))
    .filter((x) => x.symbol && x.meaning)
    .slice(0, 6);
  return {
    lens,
    headline: str(obj.headline) || 'Dream reflection',
    summary: str(obj.summary),
    symbols,
    wakingLink: str(obj.wakingLink),
    reflectionQuestion: str(obj.reflectionQuestion),
  };
}

export function parseTidy(raw: string, fallbackText: string): DreamTidyResult {
  const obj = parseJson(raw);
  const tags = Array.isArray(obj.tags)
    ? obj.tags.map((x) => str(x).replace(/^#/, '').toLowerCase()).filter(Boolean).slice(0, 6)
    : [];
  return {
    title: str(obj.title),
    cleanedText: str(obj.cleanedText) || fallbackText,
    tags,
  };
}

export function parseSymbols(raw: string): DreamSymbolEntry[] {
  const obj = parseJson(raw);
  const list = Array.isArray(obj.symbols) ? obj.symbols : [];
  return list
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x) => ({
      symbol: str(x.symbol),
      occurrences: typeof x.occurrences === 'number' && x.occurrences > 0 ? Math.round(x.occurrences) : 1,
      personalPattern: str(x.personalPattern),
      jungianNote: str(x.jungianNote),
    }))
    .filter((x) => x.symbol && x.personalPattern)
    .slice(0, 10);
}

export function parseDigest(raw: string): DreamDigestResult {
  const obj = parseJson(raw);
  const themes = Array.isArray(obj.recurringThemes)
    ? obj.recurringThemes.map((x) => str(x)).filter(Boolean).slice(0, 6)
    : [];
  return {
    headline: str(obj.headline) || 'Monthly Dream Digest',
    emotionalArc: str(obj.emotionalArc),
    recurringThemes: themes,
    wakingParallels: str(obj.wakingParallels),
    gentlePrompt: str(obj.gentlePrompt),
  };
}

async function callGeminiText(prompt: string, json = true, systemPrompt?: string): Promise<string> {
  const key = getStoredGeminiKey();
  if (key) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: json ? 0.45 : 0.65,
              maxOutputTokens: 1536,
              ...(json ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        error?: { message?: string };
      };
      if (!res.ok) throw new Error(data.error?.message || `Gemini API error (${res.status})`);
      const out = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
      if (!out) throw new Error('Empty AI reply.');
      return out;
    } catch (directErr) {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-gemini-key': key },
        body: JSON.stringify({ systemPrompt: systemPrompt ?? '', messages: [{ role: 'user', text: prompt }] }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string; message?: string };
      if (!res.ok || !data.reply) throw directErr;
      return data.reply;
    }
  }

  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemPrompt: systemPrompt ?? '', messages: [{ role: 'user', text: prompt }] }),
  });
  const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string; message?: string };
  if (data.error === 'NO_API_KEY') throw new MissingAiKeyError();
  if (!res.ok || !data.reply) throw new Error(data.message || 'Could not reach AI.');
  return data.reply;
}

/** Gather opt-in waking-life context (Cycle, Stress, Mood, Sleep) around a dream date. */
export async function loadWakingContext(dreamDate: string): Promise<WakingContext | null> {
  const { logService } = await import('../log');
  const [moods, sleeps, periods] = await Promise.all([
    logService('moodLog').list().catch(() => []),
    logService('sleepLog').list().catch(() => []),
    logService('periods').list().catch(() => []),
  ]);
  const targetMs = new Date(`${dreamDate}T12:00:00`).getTime();
  const within7d = (d: string) => {
    const ms = new Date(`${d}T12:00:00`).getTime();
    return Number.isFinite(ms) && ms <= targetMs && targetMs - ms <= 7 * 86400000;
  };
  const recentMoods = moods.filter((m) => !m.deletedAt && within7d(m.date));
  const recentSleeps = sleeps.filter((s) => !s.deletedAt && within7d(s.date));
  const ctx: WakingContext = {};
  if (recentMoods.length) {
    const stressVals = recentMoods.map((m) => m.stress).filter((x): x is NonNullable<typeof x> => typeof x === 'number');
    if (stressVals.length) ctx.stressAvg = `${(stressVals.reduce((a, b) => a + b, 0) / stressVals.length).toFixed(1)}/4`;
    const moodVals = recentMoods.map((m) => m.mood).filter(Boolean);
    if (moodVals.length) ctx.moodAvg = moodVals.slice(-3).join(', ');
  }
  if (recentSleeps.length) {
    const mins = recentSleeps.map((s) => s.durationMin).filter((x): x is number => typeof x === 'number' && x > 0);
    if (mins.length) ctx.sleepAvgHours = `${(mins.reduce((a, b) => a + b, 0) / mins.length / 60).toFixed(1)} h`;
  }
  const latestPeriod = periods.filter((p) => !p.deletedAt && p.start <= dreamDate).sort((a, b) => b.start.localeCompare(a.start))[0];
  if (latestPeriod) {
    const dayNum = Math.floor((targetMs - new Date(`${latestPeriod.start}T12:00:00`).getTime()) / 86400000) + 1;
    if (dayNum >= 1 && dayNum <= 45) {
      const phase = dayNum <= 5 ? 'menstrual' : dayNum <= 13 ? 'follicular' : dayNum <= 16 ? 'ovulation' : 'luteal';
      ctx.cyclePhase = `${phase} (cycle day ${dayNum})`;
    }
  }
  return Object.keys(ctx).length ? ctx : null;
}

export async function interpretDream(
  dream: Pick<Dream, 'title' | 'text' | 'date' | 'lucid' | 'vivid' | 'tags'>,
  lens: DreamLens,
  lang: 'en' | 'hr',
  includeWaking: boolean,
): Promise<DreamInterpretation> {
  const waking = includeWaking ? await loadWakingContext(dream.date).catch(() => null) : null;
  const raw = await callGeminiText(buildInterpretPrompt(dream, lens, lang, waking), true);
  return parseInterpretation(raw, lens);
}

export async function tidyDream(text: string, existingTitle: string, lang: 'en' | 'hr'): Promise<DreamTidyResult> {
  const raw = await callGeminiText(buildTidyPrompt(text, existingTitle, lang), true);
  return parseTidy(raw, text);
}

export async function askDreamFollowUp(
  dream: Pick<Dream, 'title' | 'text' | 'date'>,
  lens: DreamLens,
  question: string,
  lang: 'en' | 'hr',
): Promise<string> {
  const sys = [
    'You are a warm, grounded Jungian & psychological dream reflection guide.',
    LENS_INSTRUCTIONS[lens],
    lang === 'hr' ? 'Reply concisely (3-5 sentences) in natural Croatian.' : 'Reply concisely (3-5 sentences) in warm English.',
  ].join('\n');
  const prompt = `DREAM (${dream.date}): ${dream.title ? `${dream.title} — ` : ''}${dream.text}\n\nUSER QUESTION: ${question}`;
  return callGeminiText(prompt, false, sys);
}

export async function analyzeDreamSymbols(dreams: readonly Dream[], lang: 'en' | 'hr'): Promise<DreamSymbolEntry[]> {
  const raw = await callGeminiText(buildSymbolsPrompt(dreams, lang), true);
  return parseSymbols(raw);
}

export async function generateDreamDigest(dreams: readonly Dream[], lang: 'en' | 'hr', includeWaking: boolean): Promise<DreamDigestResult> {
  const latestDate = dreams.find((d) => !d.deletedAt)?.date ?? new Date().toISOString().slice(0, 10);
  const waking = includeWaking ? await loadWakingContext(latestDate).catch(() => null) : null;
  const raw = await callGeminiText(buildDigestPrompt(dreams, lang, waking), true);
  return parseDigest(raw);
}
