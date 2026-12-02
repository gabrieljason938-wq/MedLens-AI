import { redactPotentialCredentials, type WorkerEnv } from '../utils/security';

export interface ClassifiedGeminiError {
  status: number;
  code: string;
  userMessage: string;
  retryableWithFallback: boolean;
}

export function getGeminiModelCandidates(env: WorkerEnv): string[] {
  return Array.from(
    new Set(
      [
        env.GEMINI_MODEL?.trim(),
        'gemini-3.5-flash-lite',
        'gemini-3.5-flash',
        'gemini-3.6-flash',
        'gemini-4-hydrogen',
      ].filter((m): m is string => Boolean(m))
    )
  );
}

export function isGeminiConfigured(env: WorkerEnv): boolean {
  const k = (env.GEMINI_API_KEY || '').trim();
  return Boolean(k && k !== 'MY_GEMINI_API_KEY' && k !== 'your_gemini_api_key_here');
}

export function classifyGeminiError(statusHint: number, rawMessage: string): ClassifiedGeminiError {
  const lower = redactPotentialCredentials(rawMessage).toLowerCase();
  if (lower.includes('not configured')) {
    return {
      status: 503,
      code: 'GEMINI_KEY_MISSING',
      userMessage: 'AI service is not configured on the server.',
      retryableWithFallback: false,
    };
  }
  if (statusHint === 401 || statusHint === 403 || lower.includes('api_key_invalid')) {
    return {
      status: 502,
      code: 'GEMINI_KEY_INVALID',
      userMessage: 'AI service authentication failed on the server.',
      retryableWithFallback: false,
    };
  }
  if (statusHint === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'GEMINI_QUOTA_EXCEEDED',
      userMessage: 'AI service quota temporarily reached. Please try again shortly.',
      retryableWithFallback: true,
    };
  }
  if (statusHint === 404 || statusHint === 503 || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      code: 'GEMINI_MODEL_UNAVAILABLE',
      userMessage: 'AI model is temporarily experiencing high demand. Please retry shortly.',
      retryableWithFallback: true,
    };
  }
  if (lower.includes('abort') || lower.includes('timeout')) {
    return {
      status: 504,
      code: 'GEMINI_TIMEOUT',
      userMessage: 'AI service took too long to respond. Please try again.',
      retryableWithFallback: true,
    };
  }
  return {
    status: statusHint >= 400 && statusHint < 600 ? statusHint : 500,
    code: 'GEMINI_REQUEST_FAILED',
    userMessage: 'AI request could not be completed safely.',
    retryableWithFallback: false,
  };
}

export async function callGeminiGenerateContent(
  env: WorkerEnv,
  body: Record<string, unknown>
): Promise<{ text: string; model: string }> {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (!isGeminiConfigured(env)) {
    throw { status: 503, message: 'GEMINI_API_KEY is not configured.' };
  }

  let lastErr: { status: number; message: string } = { status: 503, message: 'Unavailable' };
  for (const model of getGeminiModelCandidates(env)) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 28000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: ac.signal,
          body: JSON.stringify(body),
        }
      );
      clearTimeout(timer);

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        lastErr = { status: res.status, message: errText };
        const classified = classifyGeminiError(res.status, errText);
        if (!classified.retryableWithFallback) {
          throw lastErr;
        }
        continue;
      }

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text =
        json.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      return { text, model };
    } catch (err: any) {
      clearTimeout(timer);
      const status = typeof err?.status === 'number' ? err.status : 503;
      const message = err?.message || String(err);
      lastErr = { status, message };
      const classified = classifyGeminiError(status, message);
      if (!classified.retryableWithFallback) {
        throw lastErr;
      }
    }
  }
  throw lastErr;
}

export async function callGeminiStream(
  env: WorkerEnv,
  body: Record<string, unknown>
): Promise<{ response: Response; model: string }> {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (!isGeminiConfigured(env)) {
    throw { status: 503, message: 'GEMINI_API_KEY is not configured.' };
  }

  let lastErr: { status: number; message: string } = { status: 503, message: 'Unavailable' };
  for (const model of getGeminiModelCandidates(env)) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 20000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: ac.signal,
          body: JSON.stringify(body),
        }
      );
      clearTimeout(timer);

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => '');
        lastErr = { status: res.status, message: errText };
        const classified = classifyGeminiError(res.status, errText);
        if (!classified.retryableWithFallback) {
          throw lastErr;
        }
        continue;
      }

      return { response: res, model };
    } catch (err: any) {
      clearTimeout(timer);
      const status = typeof err?.status === 'number' ? err.status : 503;
      const message = err?.message || String(err);
      lastErr = { status, message };
      const classified = classifyGeminiError(status, message);
      if (!classified.retryableWithFallback) {
        throw lastErr;
      }
    }
  }
  throw lastErr;
}
