import api from './api';


export async function login(email, password) {
  const { data } = await api.post('/api/auth/login', { email, password }, { skipAuth: true });
  if (!data?.token) throw new Error('Login response did not include a token.');
  return data.token;
}
