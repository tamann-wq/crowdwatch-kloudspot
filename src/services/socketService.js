import { io } from 'socket.io-client';
import { SOCKET_URL } from '../config/env';

export const SOCKET_EVENTS = {
  ALERT: 'alert',
  LIVE_OCCUPANCY: 'live_occupancy',
};

/**
 * Socket.IO v4 client for the staging server (same host as the API, path /socket.io).
 * Verified: the server accepts the raw JWT in `auth.token` — NO "Bearer " prefix.
 * Created with autoConnect:false so callers attach listeners before connecting.
 */
export function createSocket(token) {
  return io(SOCKET_URL, {
    auth: { token },
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    randomizationFactor: 0.5,
    timeout: 15_000,
  });
}

/** Server middleware rejected the JWT (expired / invalid). Socket.IO will not auto-retry these. */
export const isSocketAuthError = (err) => /auth/i.test(err?.message ?? '');
