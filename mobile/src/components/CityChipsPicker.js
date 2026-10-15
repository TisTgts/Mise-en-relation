import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Chip, Field, FieldLabel } from './ui';
import { colors, radii, spacing } from '../config/theme';
import { useCountry } from '../contexts/CountryContext';

export default function CityChipsPicker({ label, selected = [], onChange, multi = true }) {
  const { cities, loading, refresh } = useCountry();
  const [custom, setCustom] = useState('');
  const selectedList = selected || [];
  const selectedSet = new Set(selectedList);
  const cityNames = new Set(cities.map((c) => c.name));
  const extraZones = selectedList.filter((z) => z && !cityNames.has(z));

  const toggle = (name) => {
    if (!multi) {
      onChange?.([name]);
      return;
    }
    if (selectedSet.has(name)) {
      onChange?.(selectedList.filter((v) => v !== name));
    } else {
      onChange?.([...selectedList, name]);
    }
  };

  const addCustom = () => {
    const name = custom.trim();
    if (!name) return;
    const known = [...selectedList, ...cityNames].find((z) => z.toLowerCase() === name.toLowerCase());
    if (!known || !selectedSet.has(known)) {
      onChange?.(multi ? [...selectedList, known || name] : [known || name]);
    }
    setCustom('');
  };

  return (
    <View style={styles.wrap}>
      <FieldLabel text={label} style={styles.label} />
      {loading && !cities.length ? (
        <Text style={styles.hint}>Chargement des villes…</Text>
      ) : !cities.length ? (
        <>
          <View style={styles.unavailable}>
            <Text style={styles.hint}>Liste des villes indisponible.</Text>
            <Pressable onPress={refresh} hitSlop={8}>
              <Text style={styles.retry}>Réessayer</Text>
            </Pressable>
          </View>
          <Field
            label={multi ? 'Villes (séparées par des virgules)' : 'Ville'}
            value={selectedList.join(', ')}
            onChangeText={(v) =>
              onChange?.(
                v
                  .split(',')
                  .map((s) => s.trimStart())
                  .filter((s, i, arr) => s || i === arr.length - 1)
              )
            }
            autoCapitalize="words"
            placeholder="Ex. le nom de votre ville"
          />
        </>
      ) : (
        <>
          <View style={styles.chips}>
            {cities.map((city) => (
              <Chip
                key={city.name}
                label={city.name}
                selected={selectedSet.has(city.name)}
                onPress={() => toggle(city.name)}
              />
            ))}
            {extraZones.map((zone) => (
              <Chip key={`extra-${zone}`} label={`${zone}  ✕`} selected onPress={() => toggle(zone)} />
            ))}
          </View>
          <View style={styles.customRow}>
            <TextInput
              value={custom}
              onChangeText={setCustom}
              onSubmitEditing={addCustom}
              placeholder="Autre ville ou quartier"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
              returnKeyType="done"
              style={styles.customInput}
            />
            <Pressable
              onPress={addCustom}
              disabled={!custom.trim()}
              style={[styles.customBtn, !custom.trim() && styles.customBtnDisabled]}
              accessibilityRole="button"
            >
              <Text style={styles.customBtnText}>Ajouter</Text>
            </Pressable>
          </View>
        </>
      )}
      {selectedList.length && cities.length ? (
        <Pressable onPress={() => onChange?.([])} style={styles.clearBtn}>
          <Text style={styles.clearText}>Effacer la sélection</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  hint: { fontSize: 12, color: colors.textMuted },
  unavailable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  retry: { fontSize: 13, fontWeight: '700', color: colors.primary },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  customInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  customBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
  },
  customBtnDisabled: { opacity: 0.45 },
  customBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  clearBtn: { marginTop: spacing.sm, alignSelf: 'flex-start' },
  clearText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
});
