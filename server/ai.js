import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

function readEnvKey(rootDir) {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  try {
    const raw = fs.readFileSync(path.join(rootDir, '.env'), 'utf8');
    const m = raw.match(/^\s*GEMINI_API_KEY\s*=\s*["']?([^"'\r\n#]+)["']?/m);
    return m ? m[1].trim() : '';
  } catch {
    return '';
  }
}

export function createAiRouter({ rootDir }) {
  const router = express.Router();
  router.use(express.json({ limit: '10mb' }));

  router.get('/status', (req, res) => {
    const hasServerKey = Boolean(readEnvKey(rootDir));
    res.json({ hasServerKey, model: MODEL });
  });

  router.post('/chat', async (req, res) => {
    const headerKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
    const apiKey = headerKey || readEnvKey(rootDir);
    if (!apiKey) {
      return res.status(400).json({ error: 'NO_API_KEY', message: 'Add your Gemini API key in AI Coach settings or .env (GEMINI_API_KEY).' });
    }

    const { messages, systemPrompt } = req.body ?? {};
    if (!Array.isArray(messages) || !messages.length) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Messages array is required.' });
    }

    const contents = messages
      .filter((m) => m && ((typeof m.text === 'string' && m.text.trim()) || (Array.isArray(m.images) && m.images.length > 0)))
      .slice(-24)
      .map((m) => {
        const parts = [];
        if (Array.isArray(m.images)) {
          for (const img of m.images.slice(0, 4)) {
            if (!img || typeof img.data !== 'string' || !img.data.trim()) continue;
            parts.push({
              inlineData: {
                mimeType: typeof img.mimeType === 'string' && img.mimeType.startsWith('image/') ? img.mimeType : 'image/jpeg',
                data: img.data,
              },
            });
          }
        }
        if (typeof m.text === 'string' && m.text.trim()) {
          parts.push({ text: m.text });
        }
        return {
          role: m.role === 'model' || m.role === 'assistant' ? 'model' : 'user',
          parts,
        };
      })
      .filter((m) => m.parts.length > 0);

    const payload = {
      ...(systemPrompt ? { systemInstruction: { parts: [{ text: String(systemPrompt) }] } } : {}),
      contents,
      generationConfig: {
        temperature: 0.65,
        maxOutputTokens: 2048,
      },
    };

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const msg = data?.error?.message || `Gemini API error (${upstream.status})`;
        return res.status(upstream.status).json({ error: 'UPSTREAM_ERROR', message: msg });
      }
      const reply = (data?.candidates?.[0]?.content?.parts ?? [])
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim();
      if (!reply) {
        return res.status(502).json({ error: 'EMPTY_REPLY', message: 'Model returned an empty response.' });
      }
      return res.json({ reply, model: MODEL });
    } catch (err) {
      return res.status(502).json({ error: 'NETWORK_ERROR', message: err instanceof Error ? err.message : 'Network error calling Gemini API.' });
    }
  });

  router.post('/scan-product', async (req, res) => {
    const headerKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
    const apiKey = headerKey || readEnvKey(rootDir);
    if (!apiKey) {
      return res.status(400).json({ error: 'NO_API_KEY', message: 'Add your Gemini API key in AI Coach settings or .env (GEMINI_API_KEY).' });
    }

    const { images, prompt } = req.body ?? {};
    if (!Array.isArray(images) || !images.length || images.length > 3) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Provide 1 to 3 product photos.' });
    }

    const parts = [];
    for (const img of images) {
      if (!img || typeof img.data !== 'string' || !img.data.trim()) continue;
      parts.push({
        inlineData: {
          mimeType: typeof img.mimeType === 'string' && img.mimeType.startsWith('image/') ? img.mimeType : 'image/jpeg',
          data: img.data,
        },
      });
    }
    if (!parts.length) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'No valid image data provided.' });
    }
    parts.push({ text: typeof prompt === 'string' && prompt.trim() ? prompt : 'Identify this product and return structured JSON.' });

    const payload = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.15,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
      },
    };

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const msg = data?.error?.message || `Gemini API error (${upstream.status})`;
        return res.status(upstream.status).json({ error: 'UPSTREAM_ERROR', message: msg });
      }
      const raw = (data?.candidates?.[0]?.content?.parts ?? [])
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim();
      if (!raw) {
        return res.status(502).json({ error: 'EMPTY_REPLY', message: 'Model returned an empty response.' });
      }
      return res.json({ raw, model: MODEL });
    } catch (err) {
      return res.status(502).json({ error: 'NETWORK_ERROR', message: err instanceof Error ? err.message : 'Network error calling Gemini API.' });
    }
  });

  router.post('/quick-log', async (req, res) => {
    const headerKey = typeof req.headers['x-gemini-key'] === 'string' ? req.headers['x-gemini-key'].trim() : '';
    const apiKey = headerKey || readEnvKey(rootDir);
    if (!apiKey) {
      return res.status(400).json({ error: 'NO_API_KEY', message: 'Add your Gemini API key in AI Coach settings or .env (GEMINI_API_KEY).' });
    }

    const { prompt } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Prompt is required.' });
    }

    const payload = {
      contents: [{ role: 'user', parts: [{ text: prompt.slice(0, 8000) }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
      },
    };

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const msg = data?.error?.message || `Gemini API error (${upstream.status})`;
        return res.status(upstream.status).json({ error: 'UPSTREAM_ERROR', message: msg });
      }
      const raw = (data?.candidates?.[0]?.content?.parts ?? [])
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('')
        .trim();
      if (!raw) {
        return res.status(502).json({ error: 'EMPTY_REPLY', message: 'Model returned an empty response.' });
      }
      return res.json({ raw, model: MODEL });
    } catch (err) {
      return res.status(502).json({ error: 'NETWORK_ERROR', message: err instanceof Error ? err.message : 'Network error calling Gemini API.' });
    }
  });

  return router;
}
