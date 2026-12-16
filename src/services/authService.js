import api from './api';

/**
 * POST /api/auth/login → 200 { token } (no user object; claims live in the JWT).
 * skipAuth: never attach an old token, and a 401 here means bad credentials, not an expired session.
 */
export async function login(email, password) {
  const { data } = await api.post('/api/auth/login', { email, password }, { skipAuth: true });
  if (!data?.token) throw new Error('Login response did not include a token.');
  return data.token;
}
