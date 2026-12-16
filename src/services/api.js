import axios from 'axios';
import { API_BASE_URL } from '../config/env';
import { tokenStorage } from '../utils/tokenStorage';

/** Normalised error thrown by every service call. Never contains request bodies or tokens. */
export class ApiError extends Error {
  constructor({ message, status = null, code = null, isSessionError = false }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.isSessionError = isSessionError;
  }
  get isForbidden() {
    return this.status === 403 && !this.isSessionError;
  }
  get isNetworkError() {
    return this.status === null && this.code !== 'ERR_CANCELED';
  }
  get isCanceled() {
    return this.code === 'ERR_CANCELED';
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
});

// AuthContext registers this so the API layer can end the session without importing React.
let onSessionInvalid = null;
export const setSessionInvalidHandler = (handler) => {
  onSessionInvalid = handler;
};

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token && !config.skipAuth) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/**
 * Session failures (verified against staging):
 *   401 "Missing Authorization header"  → no/blank token
 *   403 "Invalid or expired token"      → bad or expired JWT
 * Any OTHER 403 (e.g. "You are not authorised to run simulation") is a permission
 * error and must NOT log the user out.
 */
const SESSION_403 = /invalid or expired token/i;

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) {
      return Promise.reject(new ApiError({ message: 'Request cancelled', code: 'ERR_CANCELED' }));
    }
    const { response, config = {} } = error;
    if (!response) {
      return Promise.reject(
        new ApiError({
          message:
            error.code === 'ECONNABORTED'
              ? 'The server took too long to respond. Please try again.'
              : 'Unable to reach the server. Check your connection and try again.',
          code: error.code ?? 'ERR_NETWORK',
        }),
      );
    }

    const { status, data } = response;
    const serverMessage = (data && (data.errorMessage || data.message)) || '';
    const isSessionError =
      !config.skipAuth && (status === 401 || (status === 403 && SESSION_403.test(serverMessage)));

    if (isSessionError) onSessionInvalid?.();

    return Promise.reject(
      new ApiError({
        message: serverMessage || `Request failed (${status})`,
        status,
        code: error.code,
        isSessionError,
      }),
    );
  },
);

export default api;
