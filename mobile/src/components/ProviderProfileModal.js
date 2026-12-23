import React from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import StarRating from './StarRating';
import { Button } from './ui';
import { colors, radii, spacing } from '../config/theme';
import { formatMoney } from '../utils/format';

function InfoRow({ icon, label, value }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={3}>
        {value}
      </Text>
    </View>
  );
}

/** Profil d'un prestataire apparu dans les correspondances d'un besoin. */
export default function ProviderProfileModal({ visible, loading, profile, onClose }) {
  const p = profile?.profile || {};
  const name = p.raison_sociale || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || profile?.username;
  const note = Number(p.note_moyenne || 0);
  const zones = (p.zones_couverture || []).join(', ');
  const services = (p.types_services_offerts || []).join(', ');

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          {loading || !profile ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.eyebrow}>Profil du prestataire</Text>
              <View style={styles.titleRow}>
                <Text style={styles.title}>{name}</Text>
                {profile.est_verifie ? (
                  <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                ) : null}
              </View>
              {p.raison_sociale && (profile.first_name || profile.last_name) ? (
                <Text style={styles.subtitle}>
                  {[profile.first_name, profile.last_name].filter(Boolean).join(' ')}
                </Text>
              ) : null}

              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  {note > 0 ? (
                    <StarRating value={note} size={14} showValue />
                  ) : (
                    <Text style={styles.statValue}>-</Text>
                  )}
                  <Text style={styles.statLabel}>{note > 0 ? 'Note moyenne' : 'Pas encore noté'}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statValue}>{p.services_effectues ?? 0}</Text>
                  <Text style={styles.statLabel}>Missions réalisées</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statValue}>{p.annees_experience ?? 0} an{(p.annees_experience ?? 0) > 1 ? 's' : ''}</Text>
                  <Text style={styles.statLabel}>Expérience</Text>
                </View>
              </View>

              <InfoRow icon="map-outline" label="Zones" value={zones} />
              <InfoRow icon="construct-outline" label="Services" value={services} />
              <InfoRow
                icon="ribbon-outline"
                label="Certifications"
                value={(p.certifications || []).join(', ')}
              />

              {(profile.matched_prestations || []).length ? (
                <>
                  <Text style={styles.section}>Offres proposées pour votre besoin</Text>
                  {profile.matched_prestations.map((item) => (
                    <View key={item.id} style={styles.offer}>
                      <Text style={styles.offerTitle}>{item.intitule}</Text>
                      <Text style={styles.offerMeta}>
                        {[item.categorie, item.sous_categorie].filter(Boolean).join(' / ')}
                        {item.tarif_min != null
                          ? ` · ${formatMoney(item.tarif_min)}${item.tarif_max ? ` à ${formatMoney(item.tarif_max)}` : ''}`
                          : ''}
                      </Text>
                    </View>
                  ))}
                </>
              ) : null}

              <Button title="Fermer" variant="ghost" onPress={onClose} style={{ marginTop: spacing.md }} />
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  loading: { paddingVertical: spacing.xxl, alignItems: 'center' },
  eyebrow: { fontSize: 12, fontWeight: '700', color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  title: { fontSize: 21, fontWeight: '800', color: colors.text, flexShrink: 1 },
  subtitle: { marginTop: 2, fontSize: 14, color: colors.textMuted },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md },
  stat: {
    flex: 1,
    backgroundColor: colors.primaryMuted,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 4,
  },
  statValue: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  statLabel: { fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
  infoLabel: { width: 92, fontSize: 13, fontWeight: '700', color: colors.textMuted },
  infoValue: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  section: { marginTop: spacing.sm, marginBottom: spacing.sm, fontSize: 15, fontWeight: '800', color: colors.text },
  offer: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  offerTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  offerMeta: { marginTop: 2, fontSize: 12, color: colors.textMuted },
});
