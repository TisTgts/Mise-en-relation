import { useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { onShouldRefresh } from '../services/connectivity';

/** Relance `refresh` au retour du réseau ou au retour dans l’app, seulement si l’écran est affiché. */
export function useRefreshOnReconnect(refresh) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useFocusEffect(
    useCallback(() => onShouldRefresh(() => refreshRef.current?.()), [])
  );
}
