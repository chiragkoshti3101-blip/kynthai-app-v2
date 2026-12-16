import crypto from 'crypto';

// Video-call tokens are short-lived HMAC-signed payloads. The signing key
// is derived from the server secret with scrypt (a slow KDF) rather than
// using the raw secret directly as an HMAC key.
let cachedKey: { secret: string; key: Buffer } | null = null;

function signingKey(): Buffer | null {
  const secret = process.env.VIDEO_TOKEN_SECRET;
  if (!secret) return null;
  if (cachedKey?.secret !== secret) {
    cachedKey = { secret, key: crypto.scryptSync(secret, 'kynthai-video-token-v1', 32) };
  }
  return cachedKey.key;
}

export function signVideoToken(payload: Record<string, unknown>): string | null {
  const key = signingKey();
  if (!key) return null;
  const payloadJson = JSON.stringify(payload);
  const signature = crypto.createHmac('sha256', key).update(payloadJson).digest('hex');
  return `${Buffer.from(payloadJson).toString('base64url')}.${signature}`;
}

export function verifyVideoToken(
  token: string,
): { uid: string; name: string; room: string; exp: number } | null {
  const key = signingKey();
  if (!key) return null;
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig || token.split('.').length !== 2) return null;
  try {
    const payload = Buffer.from(payloadB64, 'base64url').toString('utf-8');
    const expectedSig = crypto.createHmac('sha256', key).update(payload).digest('hex');
    if (sig.length !== expectedSig.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    const data = JSON.parse(payload);
    if (typeof data.uid !== 'string' || typeof data.name !== 'string' || typeof data.room !== 'string' || typeof data.exp !== 'number' || !Number.isFinite(data.exp) || Date.now() >= data.exp) return null;
    return data;
  } catch {
    return null;
  }
}
