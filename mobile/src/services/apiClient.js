import axios from 'axios';
import { API_BASE_URL, API_ENDPOINTS } from '../config/api';
import { assertSecureApiUrl, isProductionBuild } from '../config/security';
import { isOnline } from './connectivity';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  saveSession,
} from './tokenStorage';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Client-App': 'toghinis-mobile',
  },
  maxRedirects: isProductionBuild() ? 0 : 5,
});

let refreshPromise = null;
const sessionExpiredListeners = new Set();

/** AuthContext s’abonne pour dispatcher LOGOUT quand le refresh JWT échoue. */
export function onSessionExpired(listener) {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

function notifySessionExpired() {
  sessionExpiredListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* ignore listener errors */
    }
  });
}

function assertRequestUrl(config) {
  if (!isProductionBuild()) return;
  const base = (config.baseURL || API_BASE_URL).replace(/\/$/, '');
  assertSecureApiUrl(base);
}

apiClient.interceptors.request.use(async (config) => {
  assertRequestUrl(config);

  if (config.skipAuth) return config;

  const token = await getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Seules les lectures sont rejouées : un POST répété pourrait créer un doublon.
const READ_RETRY_DELAYS_MS = [800, 2000];
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function shouldRetryRead(error) {
  const config = error.config;
  if (!config || config.noRetry) return false;
  if (String(config.method || 'get').toLowerCase() !== 'get') return false;
  if ((config._readAttempt || 0) >= READ_RETRY_DELAYS_MS.length) return false;
  if (!isOnline()) return false;
  if (error.code === 'ECONNABORTED') return !config._readAttempt;
  if (!error.response) return true;
  return RETRYABLE_STATUSES.has(error.response.status);
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (shouldRetryRead(error)) {
      const attempt = original._readAttempt || 0;
      original._readAttempt = attempt + 1;
      await wait(READ_RETRY_DELAYS_MS[attempt]);
      return apiClient(original);
    }
    if (!original || original.skipAuth || error.response?.status !== 401 || original._retry) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = (async () => {
          const refresh = await getRefreshToken();
          if (!refresh) throw new Error('No refresh token');

          const { data } = await axios.post(
            API_ENDPOINTS.AUTH.REFRESH,
            { refresh },
            {
              timeout: 20000,
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'X-Client-App': 'toghinis-mobile',
              },
            }
          );

          await saveSession({
            access: data.access,
            refresh: data.refresh || refresh,
          });
          return data.access;
        })().finally(() => {
          refreshPromise = null;
        });
      }

      const access = await refreshPromise;
      original.headers.Authorization = `Bearer ${access}`;
      return apiClient(original);
    } catch (refreshError) {
      await clearSession();
      notifySessionExpired();
      return Promise.reject(refreshError);
    }
  }
);

export default apiClient;
