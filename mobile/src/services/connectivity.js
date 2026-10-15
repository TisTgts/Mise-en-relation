import NetInfo from '@react-native-community/netinfo';
import { AppState } from 'react-native';

// Un retour au premier plan après cette durée déclenche un rechargement des écrans visibles.
const RESUME_REFRESH_AFTER_MS = 60 * 1000;

let online = true;
let started = false;
const stateListeners = new Set();
const refreshListeners = new Set();

const notify = (listeners, value) => {
  listeners.forEach((fn) => {
    try {
      fn(value);
    } catch {
      /* ignore listener errors */
    }
  });
};

const isStateOnline = (state) =>
  state.isConnected !== false && state.isInternetReachable !== false;

/** Démarre l’écoute du réseau et du retour au premier plan (idempotent). */
export function startConnectivity() {
  if (started) return;
  started = true;

  NetInfo.addEventListener((state) => {
    const next = isStateOnline(state);
    if (next === online) return;
    online = next;
    notify(stateListeners, online);
    if (online) notify(refreshListeners, 'reconnect');
  });

  let backgroundAt = null;
  AppState.addEventListener('change', (status) => {
    if (status === 'background') {
      backgroundAt = Date.now();
    } else if (status === 'active' && backgroundAt) {
      const away = Date.now() - backgroundAt;
      backgroundAt = null;
      if (online && away >= RESUME_REFRESH_AFTER_MS) notify(refreshListeners, 'resume');
    }
  });
}

export const isOnline = () => online;

export function onConnectivityChange(listener) {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

/** Appelé au retour de la connexion ou quand l’app revient au premier plan après un moment. */
export function onShouldRefresh(listener) {
  refreshListeners.add(listener);
  return () => refreshListeners.delete(listener);
}
