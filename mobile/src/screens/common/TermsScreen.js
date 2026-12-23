import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui';
import { colors, radii, spacing } from '../../config/theme';
import { APP_CONTACT_EMAIL, APP_NAME } from '../../config/branding';
import { TERMS_URL } from '../../config/legal';

const SECTIONS = [
  {
    title: '1. Objet et acceptation',
    body: `${APP_NAME} met à disposition une plateforme de mise en relation entre clients et fournisseurs de services (site web et application mobile). L’utilisation du service vaut acceptation de la présente politique d’usage et de la politique de confidentialité.`,
  },
  {
    title: '2. Nature du service',
    body: `${APP_NAME} facilite la rencontre, le matching, la messagerie et le suivi des collaborations. Sauf mention contraire écrite, ${APP_NAME} n’est pas partie au contrat de prestation conclu entre le client et le fournisseur, et n’est pas un établissement de paiement.`,
  },
  {
    title: '3. Compte utilisateur',
    body: 'Vous êtes responsable de la confidentialité de vos identifiants et de l’exactitude des informations publiées. Un compte peut être suspendu en cas de non-respect des règles (fraude, abus, contenus illicites, usurpation, etc.).',
  },
  {
    title: '4. Contenu et comportements',
    body: 'Il est interdit de publier des contenus illicites, trompeurs ou portant atteinte aux droits de tiers, de harceler d’autres utilisateurs, ou d’utiliser la Plateforme à des fins autres que la mise en relation professionnelle prévue.',
  },
  {
    title: '5. Collaborations et paiements',
    body: 'Les conditions commerciales (prix, délais, qualité) sont convenues entre les parties. Les avis doivent rester factuels et loyaux. Les litiges métier se règlent prioritairement entre client et fournisseur.',
  },
  {
    title: '6. Suspension et suppression',
    body: 'Vous pouvez demander la suppression / anonymisation de votre compte depuis l’application ou l’espace web (paramètres), sous réserve des obligations légales de conservation. Nous pouvons également suspendre un compte en cas de manquement grave.',
  },
  {
    title: '7. Contact',
    body: `Pour toute question : ${APP_CONTACT_EMAIL}. La politique de confidentialité décrit le traitement des données personnelles.`,
  },
];

export default function TermsScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Politique d’usage</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
        }}
      >
        <Text style={styles.lead}>
          Version 1.0 · 15 septembre 2026 · Site et application {APP_NAME}.
        </Text>
        {SECTIONS.map((s) => (
          <View key={s.title} style={styles.card}>
            <Text style={styles.cardTitle}>{s.title}</Text>
            <Text style={styles.cardBody}>{s.body}</Text>
          </View>
        ))}
        <Pressable onPress={() => navigation.navigate('Privacy')} style={styles.linkRow}>
          <Text style={styles.linkText}>Politique de confidentialité</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
        </Pressable>
        <Pressable onPress={() => Linking.openURL(TERMS_URL)} style={styles.linkRow}>
          <Text style={styles.linkText}>Version en ligne</Text>
          <Ionicons name="open-outline" size={16} color={colors.primary} />
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.text },
  lead: { fontSize: 14, lineHeight: 20, color: colors.textMuted, marginBottom: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 6 },
  cardBody: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm, paddingVertical: spacing.sm },
  linkText: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
