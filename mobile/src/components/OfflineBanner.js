import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, shadows, spacing } from '../config/theme';
import { isOnline, onConnectivityChange, startConnectivity } from '../services/connectivity';

const BACK_ONLINE_VISIBLE_MS = 2200;
const TAB_BAR_CLEARANCE = 72;

export default function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState(isOnline() ? null : 'offline');
  const opacity = useRef(new Animated.Value(status ? 1 : 0)).current;
  const hideTimer = useRef(null);

  useEffect(() => {
    startConnectivity();
    const unsubscribe = onConnectivityChange((online) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      if (online) {
        setStatus('back');
        hideTimer.current = setTimeout(() => {
          Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() =>
            setStatus(null)
          );
        }, BACK_ONLINE_VISIBLE_MS);
      } else {
        setStatus('offline');
        Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
      }
    });
    return () => {
      unsubscribe();
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [opacity]);

  if (!status) return null;

  const offline = status === 'offline';
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_CLEARANCE, opacity }]}
      accessibilityLiveRegion="polite"
    >
      <View
        style={[
          styles.pill,
          shadows.card,
          { backgroundColor: offline ? colors.text : colors.success },
        ]}
      >
        <Ionicons name={offline ? 'cloud-offline-outline' : 'cloud-done-outline'} size={18} color="#FFFFFF" />
        <Text style={styles.text}>
          {offline
            ? 'Pas de connexion internet. Les pages se mettront à jour au retour du réseau.'
            : 'Connexion rétablie'}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    alignItems: 'center',
    zIndex: 9998,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    maxWidth: '100%',
  },
  text: { flexShrink: 1, color: '#FFFFFF', fontSize: 13, fontWeight: '600', lineHeight: 18 },
});
