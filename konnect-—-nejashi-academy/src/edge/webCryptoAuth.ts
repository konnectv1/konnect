// Web-standards cryptographic helpers shared by Cloudflare Pages Functions and static browser fallback.
// Zero Node-specific dependencies so this runs cleanly on Cloudflare Workers and modern browsers.

// Salted PBKDF2-SHA256 digests when environment overrides are unset
const DEFAULT_TEACHER_PBKDF2_DIGEST =
  '6a30e226ad956e28dd5c788c8f819e8a:83fb09b434903436c46ffc8dab37e13bf376a879e0126f2101d3d23de309ff6d';
const DEFAULT_ADMIN_PBKDF2_DIGEST =
  '2a0baf621466d14822a1cbb89d5d7dff:1de860fbe10d11d2a21d8f6de29006babe3c6f78064b6be1909d098f8388ec5c';

export const VIDEO_MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
};

const encoder = new TextEncoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualStrings(aStr: string, bStr: string): boolean {
  const a = encoder.encode(aStr);
  const b = encoder.encode(bStr);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function randomHexWeb(byteLength = 16): string {
  const buf = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

async function derivePbkdf2Hex(secret: string, salt: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    key,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function hashPasswordWeb(secret: string): Promise<string> {
  const salt = randomHexWeb(16);
  const dk = await derivePbkdf2Hex(secret, salt);
  return `${salt}:${dk}`;
}

export async function verifyPasswordWeb(candidate: string, digest: string): Promise<boolean> {
  const parts = digest.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualHex = await derivePbkdf2Hex(candidate, salt);
  return timingSafeEqualStrings(actualHex, expectedHex);
}

export async function verifyRoleAccessCodeWeb(
  role: 'teacher' | 'admin',
  code: string,
  envOverride?: string
): Promise<boolean> {
  if (envOverride && envOverride.trim().length > 0) {
    return timingSafeEqualStrings(code, envOverride.trim());
  }
  const digest =
    role === 'teacher' ? DEFAULT_TEACHER_PBKDF2_DIGEST : DEFAULT_ADMIN_PBKDF2_DIGEST;
  return verifyPasswordWeb(code, digest);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64UrlToString(b64url: string): string {
  const padLen = (4 - (b64url.length % 4)) % 4;
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function hmacSha256Base64Url(payload: string, secret: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return toBase64Url(new Uint8Array(sig));
}

export async function signHmacTokenWeb(uid: string, secret: string): Promise<string> {
  const payloadJson = JSON.stringify({
    uid,
    iat: Date.now(),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  const payload = toBase64Url(encoder.encode(payloadJson));
  const sig = await hmacSha256Base64Url(payload, secret);
  return `${payload}.${sig}`;
}

export async function verifyHmacTokenWeb(token: string, secret: string): Promise<string | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = await hmacSha256Base64Url(payload, secret);
  if (!timingSafeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(fromBase64UrlToString(payload)) as { uid: string; exp: number };
    if (!parsed.uid || Date.now() > parsed.exp) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export function sanitizeVideoFilename(rawName: string): { base: string; ext: string; mime: string } | null {
  const cleanBase = rawName
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!cleanBase) return null;
  const dotIdx = cleanBase.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const ext = cleanBase.slice(dotIdx).toLowerCase();
  const mime = VIDEO_MIME_BY_EXT[ext];
  if (!mime) return null;
  return { base: cleanBase, ext, mime };
}
