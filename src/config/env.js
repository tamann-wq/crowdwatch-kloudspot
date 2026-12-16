
const required = (key) => {
  const value = import.meta.env[key];
  if (!value) throw new Error(`Missing required env var ${key}. Copy .env.example to .env.local.`);
  return value.replace(/\/+$/, '');
};

export const API_BASE_URL = required('VITE_API_BASE_URL');
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL?.replace(/\/+$/, '') || API_BASE_URL;
