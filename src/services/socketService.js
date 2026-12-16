import { io } from 'socket.io-client';
import { SOCKET_URL } from '../config/env';

export const SOCKET_EVENTS = {
  ALERT: 'alert',
  LIVE_OCCUPANCY: 'live_occupancy',
};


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

export const isSocketAuthError = (err) => /auth/i.test(err?.message ?? '');
