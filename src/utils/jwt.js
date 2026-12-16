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


export const getExpiryMs = (payload) => (typeof payload?.exp === 'number' ? payload.exp * 1000 : null);


export function isTokenExpired(token, now = Date.now()) {
  const expiry = getExpiryMs(decodeJwt(token));
  if (expiry === null) return !decodeJwt(token);
  return expiry - CLOCK_SKEW_MS <= now;
}
