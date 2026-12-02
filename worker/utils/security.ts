export interface WorkerEnv {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  FIREBASE_PROJECT_ID?: string;
  TTS_PROVIDER?: string;
  TTS_SERVICE_URL?: string;
  TTS_SERVICE_TOKEN?: string;
  GOOGLE_CLOUD_TTS_API_KEY?: string;
  GOOGLE_CLOUD_TTS_VOICE_FAMILY?: string;
  ALLOWED_ORIGINS?: string;
  APP_URL?: string;
  NODE_ENV?: string;
}

const rateBuckets = new Map<string, number[]>();

export function enforceRateLimit(key: string, maxRequestsPerMin = 40): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (rateBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (recent.length >= maxRequestsPerMin) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 500) {
    const first = rateBuckets.keys().next().value;
    if (first) rateBuckets.delete(first);
  }
  return true;
}

export function sanitizeInputString(value: unknown, maxLen = 4000): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\u0000/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function redactPotentialCredentials(text: string): string {
  if (!text) return '';
  return text
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]{20,}/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/GEMINI_API_KEY\s*[:=]\s*\S+/gi, 'GEMINI_API_KEY=[REDACTED]');
}

export function deidentifyClinicalText(text: string): string {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL_REDACTED]')
    .replace(/(?:\+?\d{1,3}[\s-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[PHONE_REDACTED]')
    .replace(/\b(?:MRN|Patient\s*ID)\s*[:#]?\s*[A-Z0-9-]{4,}\b/gi, '[MRN_REDACTED]');
}

export function getCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin');
  if (!origin) return {};
  const requestOrigin = new URL(request.url).origin;
  const allowed = new Set<string>([requestOrigin]);
  if (env.APP_URL) allowed.add(env.APP_URL.trim());
  if (env.ALLOWED_ORIGINS) {
    env.ALLOWED_ORIGINS.split(',').forEach((o) => {
      const t = o.trim();
      if (t) allowed.add(t);
    });
  }
  if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
    allowed.add(origin);
  }
  if (!allowed.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

export function buildApiHeaders(
  request: Request,
  env: WorkerEnv,
  extra: Record<string, string> = {}
): Headers {
  const headers = new Headers({
    'Cache-Control': 'no-store, private',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...getCorsHeaders(request, env),
    ...extra,
  });
  return headers;
}

export function jsonResponse(
  request: Request,
  env: WorkerEnv,
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: buildApiHeaders(request, env, {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    }),
  });
}

// Lightweight WebCrypto Firebase ID Token Verification (RS256 against Google SecureToken JWK)
let cachedJwks: { keys: JsonWebKey[]; fetchedAt: number } | null = null;

function base64UrlToUint8Array(b64u: string): Uint8Array {
  const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
  const b64 = (b64u + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function decodeJwtPart<T>(part: string): T {
  const bytes = base64UrlToUint8Array(part);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

async function getFirebaseJwks(): Promise<JsonWebKey[]> {
  if (cachedJwks && Date.now() - cachedJwks.fetchedAt < 3600_000) {
    return cachedJwks.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) throw new Error('Unable to fetch Firebase public keys.');
  const json = (await res.json()) as { keys: JsonWebKey[] };
  cachedJwks = { keys: json.keys || [], fetchedAt: Date.now() };
  return cachedJwks.keys;
}

export async function verifyOptionalFirebaseAuth(
  request: Request,
  projectId: string
): Promise<{ uid: string; emailVerified?: boolean } | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = decodeJwtPart<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeJwtPart<{
      iss?: string;
      aud?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email_verified?: boolean;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (payload.iat && payload.iat > nowSec + 300) return null;
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (!payload.sub) return null;

    const jwks = await getFirebaseJwks();
    const jwk = jwks.find((k: any) => k.kid === header.kid);
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const sigBytes = base64UrlToUint8Array(parts[2]);
    const dataBytes = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      sigBytes as BufferSource,
      dataBytes as BufferSource
    );
    if (!valid) return null;
    return { uid: payload.sub, emailVerified: payload.email_verified };
  } catch {
    return null;
  }
}
