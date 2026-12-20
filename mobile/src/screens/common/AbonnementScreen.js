import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, ErrorBanner, Field, InlineError, LoadingBlock } from '../../components/ui';
import { colors, radii, spacing } from '../../config/theme';
import { useAuth } from '../../contexts/AuthContext';
import { extractErrorMessage } from '../../services/authService';
import { fetchMonAbonnement, payerOrangeMoney } from '../../services/paymentService';
import { hapticError, hapticSuccess } from '../../utils/haptics';

const ORANGE = '#F97316';

const BENEFITS = {
  client: 'Lancez vous-même le matching de vos besoins, sans attendre un administrateur.',
  fournisseur: 'Vos prestations sont mises en avant dans les résultats de matching.',
};

const STATUT_COLORS = {
  reussi: colors.success,
  echoue: colors.danger,
  a_verifier: colors.warning,
  en_attente: colors.textMuted,
};

const formatFcfa = (value) => `${Number(value || 0).toLocaleString('fr-FR')} FCFA`;
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('fr-FR') : '—');

export default function AbonnementScreen() {
  const { user, updateUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [planId, setPlanId] = useState(null);
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [otp, setOtp] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const payload = await fetchMonAbonnement();
      setData(payload);
      setPlanId((current) => current ?? payload.plans?.[0]?.id ?? null);
    } catch (e) {
      setLoadError(extractErrorMessage(e, 'Impossible de charger votre abonnement'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const plan = data?.plans?.find((p) => p.id === planId);
  const abonnement = data?.abonnement;

  const onPay = async () => {
    setError(null);
    setSuccess(null);
    if (!plan) return;
    if (!telephone.trim() || !otp.trim()) {
      setError('Indiquez votre numéro Orange Money et le code OTP.');
      return;
    }
    setPaying(true);
    try {
      const payload = await payerOrangeMoney({ planId: plan.id, telephone, otp });
      setData(payload);
      setOtp('');
      if (payload.user && updateUser) updateUser(payload.user);
      hapticSuccess();
      setSuccess(payload.message);
    } catch (e) {
      hapticError();
      const payload = e?.response?.data;
      if (payload?.plans) setData(payload);
      setError(payload?.error || extractErrorMessage(e, 'Le paiement a échoué'));
    } finally {
      setPaying(false);
    }
  };

  if (loading) return <LoadingBlock />;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
      >
        <InlineError message={loadError} onRetry={load} />

        <View style={styles.card}>
          <View style={styles.statusRow}>
            <Ionicons
              name={abonnement?.premium_actif ? 'diamond' : 'diamond-outline'}
              size={22}
              color={abonnement?.premium_actif ? colors.warning : colors.textMuted}
            />
            <Text style={styles.statusText}>
              {abonnement?.premium_actif
                ? `Premium jusqu'au ${formatDate(abonnement.fin)}`
                : 'Compte Standard'}
            </Text>
          </View>
          <Text style={styles.benefit}>{BENEFITS[user?.type_utilisateur]}</Text>
        </View>

        {data?.simulation ? (
          <View style={styles.simulation}>
            <Text style={styles.simulationText}>
              Mode test : aucun argent n'est débité. Tout code OTP est accepté, sauf 000000 qui simule un refus.
            </Text>
          </View>
        ) : null}

        {!data?.plans?.length ? (
          <View style={styles.card}>
            <Text style={styles.muted}>Aucune formule Premium n'est en vente pour le moment.</Text>
          </View>
        ) : (
          <>
            {data.plans.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => setPlanId(p.id)}
                style={[styles.card, styles.planCard, p.id === planId && styles.planSelected]}
              >
                <Text style={styles.planName}>{p.nom}</Text>
                <Text style={styles.planPrice}>{formatFcfa(p.prix)}</Text>
                <Text style={styles.muted}>pour {p.duree_mois} mois</Text>
                {p.description ? <Text style={styles.planDesc}>{p.description}</Text> : null}
              </Pressable>
            ))}

            <View style={styles.card}>
              <View style={styles.omHeader}>
                <View style={styles.omLogo}>
                  <Text style={styles.omLogoText}>OM</Text>
                </View>
                <View>
                  <Text style={styles.omTitle}>Payer avec Orange Money</Text>
                  <Text style={styles.muted}>Burkina Faso · numéro Orange (+226)</Text>
                </View>
              </View>

              {abonnement?.premium_actif && plan ? (
                <Text style={styles.extendNote}>
                  Votre Premium est actif : ce paiement ajoutera {plan.duree_mois} mois après le{' '}
                  {formatDate(abonnement.fin)}.
                </Text>
              ) : null}

              {plan ? (
                <View style={styles.steps}>
                  <Text style={styles.step}>
                    1. Composez <Text style={styles.ussd}>{plan.code_otp_ussd}</Text> puis validez avec votre
                    code secret.
                  </Text>
                  <Text style={styles.step}>2. Vous recevez un code de paiement (OTP) par SMS.</Text>
                  <Text style={styles.step}>3. Saisissez votre numéro et ce code ci-dessous.</Text>
                </View>
              ) : null}

              <ErrorBanner message={error} />
              {success ? <Text style={styles.success}>{success}</Text> : null}

              <Field
                label="Numéro Orange Money"
                value={telephone}
                onChangeText={setTelephone}
                keyboardType="phone-pad"
                placeholder="+226 70 00 00 00"
              />
              <Field
                label="Code OTP reçu par SMS"
                value={otp}
                onChangeText={(v) => setOtp(String(v).replace(/\D/g, '').slice(0, 8))}
                keyboardType="number-pad"
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
                placeholder="000000"
              />
              <Button
                title={paying ? 'Paiement en cours…' : `Payer ${plan ? formatFcfa(plan.prix) : ''}`}
                onPress={onPay}
                loading={paying}
                disabled={!plan}
              />
            </View>
          </>
        )}

        {data?.paiements?.length ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Historique</Text>
            {data.paiements.map((p) => (
              <View key={p.id} style={styles.historyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyTitle}>{p.plan_nom}</Text>
                  <Text style={styles.muted}>
                    {formatDate(p.created_at)} · {p.reference}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.historyAmount}>{formatFcfa(p.montant)}</Text>
                  <Text style={[styles.historyStatus, { color: STATUT_COLORS[p.statut] || colors.textMuted }]}>
                    {p.statut_label}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xxl, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusText: { fontSize: 17, fontWeight: '700', color: colors.text },
  benefit: { marginTop: spacing.sm, fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  simulation: {
    backgroundColor: colors.warningSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  simulationText: { fontSize: 13, color: colors.warning, lineHeight: 18 },
  muted: { fontSize: 13, color: colors.textMuted },
  planCard: { borderWidth: 1.5 },
  planSelected: { borderColor: ORANGE, backgroundColor: '#FFF7ED' },
  planName: { fontSize: 15, fontWeight: '700', color: colors.text },
  planPrice: { marginTop: 4, fontSize: 24, fontWeight: '800', color: ORANGE },
  planDesc: { marginTop: spacing.sm, fontSize: 13, color: colors.text, lineHeight: 18 },
  omHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.md },
  omLogo: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: ORANGE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  omLogoText: { color: '#fff', fontWeight: '800' },
  omTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  extendNote: {
    fontSize: 13,
    color: colors.textMuted,
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  steps: { gap: 6, marginBottom: spacing.md },
  step: { fontSize: 14, color: colors.text, lineHeight: 20 },
  ussd: { fontWeight: '800', color: ORANGE },
  success: { color: colors.success, fontSize: 14, marginBottom: spacing.md },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: spacing.sm },
  historyRow: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  historyTitle: { fontSize: 14, fontWeight: '600', color: colors.text },
  historyAmount: { fontSize: 14, fontWeight: '700', color: colors.text },
  historyStatus: { fontSize: 12, fontWeight: '700' },
});
