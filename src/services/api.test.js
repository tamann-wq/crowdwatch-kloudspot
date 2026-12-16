import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api, { ApiError, setSessionInvalidHandler } from './api';
import { tokenStorage } from '../utils/tokenStorage';

/** Replace the HTTP layer with a fake adapter that returns the given status/body. */
function respond(status, data) {
  api.defaults.adapter = (config) =>
    status === 'network'
      ? Promise.reject(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK', config }))
      : status < 400
        ? Promise.resolve({ status, data, headers: {}, config, statusText: 'OK' })
        : Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), { config, response: { status, data, headers: {}, config } }));
}

describe('api client error handling', () => {
  let onInvalid;
  beforeEach(() => {
    onInvalid = vi.fn();
    setSessionInvalidHandler(onInvalid);
    tokenStorage.set('fixture.token.value', false);
  });
  afterEach(() => {
    setSessionInvalidHandler(null);
    tokenStorage.clear();
  });

  it('attaches the Bearer token', async () => {
    let seen;
    api.defaults.adapter = (config) => {
      seen = config.headers.Authorization;
      return Promise.resolve({ status: 200, data: [], headers: {}, config });
    };
    await api.get('/api/sites');
    expect(seen).toBe('Bearer fixture.token.value');
  });

  it('403 "Invalid or expired token" ends the session', async () => {
    respond(403, { message: 'Invalid or expired token' });
    const err = await api.get('/api/sites').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.isSessionError).toBe(true);
    expect(onInvalid).toHaveBeenCalledTimes(1);
  });

  it('401 "Missing Authorization header" ends the session', async () => {
    respond(401, { message: 'Missing Authorization header' });
    const err = await api.get('/api/sites').catch((e) => e);
    expect(err.isSessionError).toBe(true);
    expect(onInvalid).toHaveBeenCalledTimes(1);
  });

  it('a permission 403 does NOT end the session', async () => {
    respond(403, { message: 'You are not authorised to run simulation' });
    const err = await api.get('/api/sim/start').catch((e) => e);
    expect(err.isSessionError).toBe(false);
    expect(err.isForbidden).toBe(true);
    expect(err.message).toBe('You are not authorised to run simulation');
    expect(onInvalid).not.toHaveBeenCalled();
  });

  it('401 on login (skipAuth) is a credentials error, not a session error', async () => {
    respond(401, { errorMessage: 'Invalid credentials' });
    const err = await api.post('/api/auth/login', {}, { skipAuth: true }).catch((e) => e);
    expect(err.status).toBe(401);
    expect(err.isSessionError).toBe(false);
    expect(err.message).toBe('Invalid credentials');
    expect(onInvalid).not.toHaveBeenCalled();
  });

  it('network failures become a readable network error', async () => {
    respond('network');
    const err = await api.get('/api/sites').catch((e) => e);
    expect(err.isNetworkError).toBe(true);
    expect(err.message).toMatch(/unable to reach the server/i);
  });
});
