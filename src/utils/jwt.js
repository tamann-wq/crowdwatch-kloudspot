/**
 * Minimal JWT payload decoding. This does NOT verify the signature — that is the
 * server's job. We only read claims (name, email, role, exp) for UI purposes.
 */
const CLOCK_SKEW_MS = 10_000;

export function decodeJwt(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

/** Epoch ms at which the token expires, or null if it carries no `exp`. */
export const getExpiryMs = (payload) => (typeof payload?.exp === 'number' ? payload.exp * 1000 : null);

/** True if the token is missing, malformed or past (or within skew of) its expiry. */
export function isTokenExpired(token, now = Date.now()) {
  const expiry = getExpiryMs(decodeJwt(token));
  if (expiry === null) return !decodeJwt(token); // no exp claim → rely on the server
  return expiry - CLOCK_SKEW_MS <= now;
}
