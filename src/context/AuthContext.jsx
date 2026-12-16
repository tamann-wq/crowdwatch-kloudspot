import { useCallback, useEffect, useMemo, useState } from 'react';
import { setSessionInvalidHandler } from '../services/api';
import * as authService from '../services/authService';
import { decodeJwt, getExpiryMs, isTokenExpired } from '../utils/jwt';
import { tokenStorage } from '../utils/tokenStorage';
import { AuthContext } from './authContextObject';

const MAX_TIMEOUT = 2 ** 31 - 1;

const SESSION_NOTICES = {
  expired: 'Your session has expired. Please sign in again.',
  invalid: 'Your session is no longer valid. Please sign in again.',
};


function restoreToken() {
  const token = tokenStorage.get();
  if (token && !isTokenExpired(token)) return token;
  tokenStorage.clear();
  return null;
}

function toUser(token) {
  const claims = decodeJwt(token);
  if (!claims) return null;
  return {
    id: claims.sub ?? null,
    name: claims.name || claims.email || 'User',
    email: claims.email ?? '',
    role: claims.role ?? 'user',
    expiresAt: getExpiryMs(claims),
  };
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(restoreToken);
  const [notice, setNotice] = useState(null);

  const user = useMemo(() => (token ? toUser(token) : null), [token]);

  const logout = useCallback((reason) => {
    tokenStorage.clear();
    setToken(null);
    setNotice(reason ? SESSION_NOTICES[reason] ?? null : null);
  }, []);

  const login = useCallback(async ({ email, password, remember }) => {
    const newToken = await authService.login(email.trim(), password);
    if (!toUser(newToken) || isTokenExpired(newToken)) {
      throw new Error('The server returned an unusable session token.');
    }
    tokenStorage.set(newToken, remember);
    setNotice(null);
    setToken(newToken);
  }, []);

 
  useEffect(() => {
    setSessionInvalidHandler(() => logout('invalid'));
    return () => setSessionInvalidHandler(null);
  }, [logout]);


  useEffect(() => {
    if (!user?.expiresAt) return undefined;
    const ms = Math.max(0, user.expiresAt - Date.now());
    const id = setTimeout(() => logout('expired'), Math.min(ms, MAX_TIMEOUT));
    return () => clearTimeout(id);
  }, [user, logout]);

 
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== tokenStorage.KEY) return;
      const next = restoreToken();
      setToken(next);
      if (!next) setNotice(null);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo(
    () => ({ token, user, isAuthenticated: Boolean(user), notice, login, logout }),
    [token, user, notice, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
