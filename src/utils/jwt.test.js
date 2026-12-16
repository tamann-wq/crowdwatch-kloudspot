import { describe, expect, it } from 'vitest';
import { decodeJwt, getExpiryMs, isTokenExpired } from './jwt';

// Unsigned fixture tokens built in the test — not real credentials.
// Real JWT segments are base64url of UTF-8 bytes.
const b64 = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const token = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.signature`;

describe('jwt helpers', () => {
  it('decodes claims including non-ASCII names', () => {
    const t = token({ sub: '1', name: 'Zoë Ångström', role: 'user', exp: 2_000_000_000 });
    expect(decodeJwt(t)).toMatchObject({ name: 'Zoë Ångström', role: 'user' });
    expect(getExpiryMs(decodeJwt(t))).toBe(2_000_000_000_000);
  });
  it('rejects malformed tokens', () => {
    expect(decodeJwt('not-a-token')).toBeNull();
    expect(decodeJwt('a.b.c')).toBeNull();
    expect(decodeJwt(null)).toBeNull();
    expect(isTokenExpired('garbage')).toBe(true);
  });
  it('treats tokens as expired at (or within 10s of) exp', () => {
    const now = 1_800_000_000_000;
    expect(isTokenExpired(token({ exp: now / 1000 + 3600 }), now)).toBe(false);
    expect(isTokenExpired(token({ exp: now / 1000 + 5 }), now)).toBe(true);
    expect(isTokenExpired(token({ exp: now / 1000 - 1 }), now)).toBe(true);
  });
});
