import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../config/theme';
import { hapticLight } from '../utils/haptics';

/** Case à cocher « Budget négociable » (champ `flexible` d'un besoin). */
export default function FlexibleToggle({ value, onChange }) {
  return (
    <Pressable
      onPress={() => {
        hapticLight();
        onChange(!value);
      }}
      style={styles.row}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!value }}
    >
      <View style={[styles.box, value && styles.boxOn]}>
        {value ? <Ionicons name="checkmark" size={16} color={colors.surface} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Budget négociable</Text>
        <Text style={styles.hint}>Les prestataires peuvent proposer un montant un peu différent.</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  title: { fontSize: 14, fontWeight: '700', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted, lineHeight: 17, marginTop: 2 },
});
