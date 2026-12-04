const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'] as const;

/**
 * Call Gemini generateContent directly from the device, automatically falling back across
 * flash models if one is rate-limited, overloaded (429/503), or unavailable.
 */
export async function callGeminiGenerateContent(
  apiKey: string,
  payload: Record<string, unknown>,
  preferredModels: readonly string[] = FALLBACK_MODELS,
): Promise<Record<string, unknown>> {
  let lastError = 'Gemini API error';
  for (const model of preferredModels) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
    if (res.ok) return data;
    lastError = data.error?.message || `Gemini API error (${res.status})`;
    const retryable = res.status === 404 || res.status === 429 || res.status === 500 || res.status === 503
      || /unavailable|overloaded|quota|rate|no longer available/i.test(lastError);
    if (!retryable) break;
  }
  throw new Error(lastError);
}
