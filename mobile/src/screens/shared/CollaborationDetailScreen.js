import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ReviewModal from '../../components/ReviewModal';
import StarRating from '../../components/StarRating';
import {
  Button,
  ErrorBanner,
  Field,
  InlineError,
  LoadingBlock,
  Screen,
  StatusBadge,
} from '../../components/ui';
import { colors, radii, spacing } from '../../config/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useRefreshOnReconnect } from '../../hooks/useRefreshOnReconnect';
import {
  clientConfirm,
  clientVerify,
  fetchTransaction,
  fetchTransactionBesoin,
  markWorkDone,
  proposeDevis,
  requestAdminApproval,
  respondDevis,
  submitTransactionReview,
} from '../../services/dataService';
import { extractErrorMessage } from '../../services/authService';
import { formatDate, formatMoney } from '../../utils/format';
import {
  labelAdminValidation,
  labelDevisStatut,
  pickTransactionNextAction,
  pickTransactionReview,
  transactionSummary,
} from '../../utils/collaborationView';
import { hapticSuccess } from '../../utils/haptics';

const STEPS = [
  { key: 'devis', label: 'Devis' },
  { key: 'travail', label: 'Travail' },
  { key: 'verif', label: 'Vérif.' },
  { key: 'cloture', label: 'Clôture' },
];

function InfoLine({ icon, label, value }) {
  if (!value) return null;
  return (
    <View style={styles.infoLine}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

export default function CollaborationDetailScreen({ route, navigation }) {
  const { id } = route.params || {};
  const { type_utilisateur } = useAuth();
  const isClient = type_utilisateur === 'client';
  const role = isClient ? 'client' : 'fournisseur';
  const [tx, setTx] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [montant, setMontant] = useState('');
  const [devisDesc, setDevisDesc] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [besoin, setBesoin] = useState({ open: false, loading: false, data: null });
  const { showToast } = useToast();

  const toggleBesoin = async () => {
    if (besoin.open) {
      setBesoin((b) => ({ ...b, open: false }));
      return;
    }
    if (besoin.data) {
      setBesoin((b) => ({ ...b, open: true }));
      return;
    }
    setBesoin({ open: true, loading: true, data: null });
    try {
      setBesoin({ open: true, loading: false, data: await fetchTransactionBesoin(id) });
    } catch (e) {
      setBesoin({ open: false, loading: false, data: null });
      setError(extractErrorMessage(e, 'Détail du besoin indisponible'));
    }
  };

  const load = useCallback(async () => {
    if (!id) {
      setError('Identifiant manquant');
      setLoading(false);
      return;
    }
    setError(null);
    try {
      setTx(await fetchTransaction(id));
    } catch (e) {
      setError(extractErrorMessage(e, 'Chargement impossible'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const reload = useCallback(() => {
    setLoading(true);
    load();
  }, [load]);

  useFocusEffect(reload);
  useRefreshOnReconnect(load);

  const run = async (fn, okMsg) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      if (okMsg) showToast(okMsg, 'success');
      await load();
    } catch (e) {
      setError(extractErrorMessage(e, 'Action impossible'));
      showToast(extractErrorMessage(e, 'Action impossible'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !tx) {
    return (
      <Screen>
        <LoadingBlock />
      </Screen>
    );
  }

  if (!tx) {
    return (
      <Screen style={{ padding: spacing.lg }}>
        <InlineError message={error || 'Collaboration introuvable'} onRetry={id ? reload : undefined} />
        <Button title="Retour" variant="ghost" onPress={() => navigation.goBack()} />
      </Screen>
    );
  }

  const summary = transactionSummary(tx, role);
  const nextAction = pickTransactionNextAction(tx, role);
  const review = pickTransactionReview(tx);
  const devis = tx.devis_statut || 'non_requis';
  const verifDone = !!tx.verification_client_effectuee;
  const verifOk = !!tx.verification_client_validee;
  const workDone = !!tx.travail_fournisseur_termine;
  const adminStatut = tx.validation_admin_statut || 'non_requise';
  const adminPending = adminStatut === 'en_attente';
  const closed = tx.statut === 'terminee' || tx.statut === 'annulee';
  const stepIndex =
    tx.statut === 'terminee'
      ? 3
      : workDone || verifDone
        ? 2
        : devis === 'accepte_client' || devis === 'non_requis'
          ? 1
          : 0;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{summary.title}</Text>
        <View style={styles.badges}>
          <StatusBadge value={tx.statut} />
          {devis !== 'non_requis' ? <StatusBadge value={devis} /> : null}
        </View>

        {nextAction ? (
          <Pressable
            onPress={() => {
              if (nextAction.icon === 'chatbubbles-outline') {
                navigation.navigate('MessageThread', {
                  transactionId: tx.id,
                  partnerName: summary.partner,
                  collabTitle: summary.title,
                });
              }
            }}
            style={styles.nextBanner}
          >
            <Ionicons name={nextAction.icon} size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.nextBannerLabel}>Prochaine étape</Text>
              <Text style={styles.nextBannerText}>{nextAction.label}</Text>
            </View>
            {nextAction.icon === 'chatbubbles-outline' ? (
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            ) : null}
          </Pressable>
        ) : null}

        <View style={styles.infoCard}>
          <InfoLine icon="person-outline" label={summary.partnerLabel} value={summary.partner} />
          <InfoLine icon="document-text-outline" label="Besoin" value={summary.besoin} />
          <InfoLine icon="briefcase-outline" label="Prestation" value={summary.prestation} />
          <InfoLine icon="calendar-outline" label="Créée le" value={formatDate(tx.created_at)} />
          <InfoLine icon="time-outline" label="Mise à jour" value={formatDate(tx.updated_at)} />
          {tx.besoin_lieu_intervention ? (
            <InfoLine icon="location-outline" label="Lieu" value={tx.besoin_lieu_intervention} />
          ) : null}
          {devis !== 'non_requis' ? (
            <InfoLine icon="receipt-outline" label="Devis" value={labelDevisStatut(devis)} />
          ) : null}
          {adminStatut !== 'non_requise' ? (
            <InfoLine
              icon="shield-outline"
              label="Validation administrateur"
              value={labelAdminValidation(adminStatut)}
            />
          ) : null}
          <Pressable onPress={toggleBesoin} style={styles.besoinToggle} hitSlop={6}>
            <Text style={styles.besoinToggleText}>
              {besoin.open ? 'Masquer le détail du besoin' : 'Voir le détail du besoin'}
            </Text>
            <Ionicons name={besoin.open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
          </Pressable>
          {besoin.open ? (
            besoin.loading ? (
              <Text style={styles.besoinMuted}>Chargement…</Text>
            ) : besoin.data ? (
              <View style={styles.besoinBody}>
                {besoin.data.description ? (
                  <Text style={styles.besoinDesc}>{besoin.data.description}</Text>
                ) : null}
                <InfoLine
                  icon="pricetag-outline"
                  label="Catégorie"
                  value={besoin.data.categorie_nom || besoin.data.type_service}
                />
                <InfoLine
                  icon="cash-outline"
                  label="Budget"
                  value={besoin.data.budget != null ? formatMoney(besoin.data.budget) : 'Sur devis'}
                />
                <InfoLine
                  icon="calendar-outline"
                  label="Date souhaitée"
                  value={besoin.data.date_souhaitee ? formatDate(besoin.data.date_souhaitee) : null}
                />
                <InfoLine
                  icon="time-outline"
                  label="Date limite"
                  value={besoin.data.date_limite ? formatDate(besoin.data.date_limite) : null}
                />
                {(Array.isArray(besoin.data.exigences_detail) ? besoin.data.exigences_detail : []).map((p) => (
                  <InfoLine key={p.key} icon="list-outline" label={p.label} value={String(p.value)} />
                ))}
              </View>
            ) : null
          ) : null}
        </View>

        <View style={styles.timeline}>
          {STEPS.map((s, i) => (
            <View key={s.key} style={styles.step}>
              <View style={[styles.dot, i <= stepIndex && styles.dotActive]} />
              <Text style={[styles.stepLabel, i <= stepIndex && styles.stepActive]}>{s.label}</Text>
            </View>
          ))}
        </View>

        <ErrorBanner message={error} />

        <View style={styles.box}>
          <Text style={styles.boxLabel}>Montant</Text>
          <Text style={styles.boxValue}>{summary.amount}</Text>
          {tx.devis_description ? <Text style={styles.boxDesc}>{tx.devis_description}</Text> : null}
        </View>

        {review ? (
          <View style={styles.reviewBox}>
            <Text style={styles.reviewTitle}>Avis client</Text>
            <StarRating value={review.rating} size={18} showValue />
            {review.comment ? <Text style={styles.reviewComment}>{review.comment}</Text> : null}
            <Text style={styles.reviewMeta}>
              {review.auteur ? `${review.auteur} · ` : ''}
              {review.date ? formatDate(review.date) : ''}
            </Text>
          </View>
        ) : null}

        {summary.notes ? (
          <View style={styles.notesBox}>
            <Text style={styles.notesLabel}>Notes</Text>
            <Text style={styles.notesText}>{summary.notes}</Text>
          </View>
        ) : null}

        {!isClient && !closed && (devis === 'a_proposer' || devis === 'rejete_client') ? (
          <View style={styles.actionBlock}>
            <Text style={styles.actionTitle}>
              {devis === 'rejete_client' ? 'Proposer un nouveau devis' : 'Proposer un devis'}
            </Text>
            {devis === 'rejete_client' ? (
              <Text style={styles.actionHint}>
                Le client a refusé votre précédente proposition. Ajustez le montant ou le détail.
              </Text>
            ) : null}
            <Field label="Montant (FCFA)" value={montant} onChangeText={setMontant} keyboardType="numeric" />
            <Field label="Détail" value={devisDesc} onChangeText={setDevisDesc} multiline />
            <Button
              title="Envoyer le devis"
              loading={busy}
              onPress={() =>
                run(async () => {
                  await proposeDevis(id, { montant, description: devisDesc || 'Devis' });
                  setMontant('');
                  setDevisDesc('');
                }, 'Devis envoyé au client')
              }
            />
          </View>
        ) : null}

        {isClient && devis === 'rejete_client' && !closed ? (
          <View style={styles.actionBlock}>
            <Text style={styles.actionHint}>
              Vous avez refusé le devis. Le prestataire peut vous en proposer un nouveau ; échangez avec lui
              par message pour préciser vos attentes.
            </Text>
          </View>
        ) : null}

        {isClient && devis === 'en_attente_client' ? (
          <View style={styles.actionBlock}>
            <Text style={styles.actionTitle}>Répondre au devis</Text>
            <Button
              title="Accepter le devis"
              loading={busy}
              onPress={() => run(() => respondDevis(id, 'accepter'), 'Devis accepté')}
            />
            <Button
              title="Rejeter"
              variant="danger"
              loading={busy}
              onPress={() => run(() => respondDevis(id, 'rejeter'), 'Devis rejeté')}
            />
          </View>
        ) : null}

        {!isClient &&
        (devis === 'accepte_client' || devis === 'non_requis') &&
        !workDone &&
        tx.statut !== 'terminee' ? (
          <Button
            title="Marquer le travail comme terminé"
            loading={busy}
            icon="checkmark-done-outline"
            onPress={() => run(() => markWorkDone(id), 'Travail signalé')}
          />
        ) : null}

        {isClient && workDone && !verifDone ? (
          <View style={styles.actionBlock}>
            <Text style={styles.actionTitle}>Vérifier le travail</Text>
            <Button
              title="Approuver"
              loading={busy}
              onPress={() => run(() => clientVerify(id, true), 'Travail approuvé')}
            />
            <Button
              title="Refuser"
              variant="danger"
              loading={busy}
              onPress={() => run(() => clientVerify(id, false), 'Travail refusé')}
            />
          </View>
        ) : null}

        {isClient && verifDone && verifOk && tx.statut !== 'terminee' ? (
          <Button
            title="Confirmer et clôturer"
            loading={busy}
            disabled={adminPending}
            icon="ribbon-outline"
            onPress={() => run(() => clientConfirm(id), 'Collaboration terminée')}
          />
        ) : null}

        {adminPending ? (
          <View style={styles.adminBox}>
            <Ionicons name="hourglass-outline" size={18} color={colors.warning} />
            <Text style={styles.adminText}>
              Un administrateur examine cette collaboration. La clôture reprendra après sa décision.
            </Text>
          </View>
        ) : !closed ? (
          <Button
            title="Demander l’arbitrage d’un administrateur"
            variant="ghost"
            icon="shield-outline"
            loading={busy}
            onPress={() =>
              Alert.alert(
                'Demander un arbitrage',
                'Un administrateur de la plateforme examinera la collaboration et pourra la valider. Continuer ?',
                [
                  { text: 'Annuler', style: 'cancel' },
                  {
                    text: 'Demander',
                    onPress: () => run(() => requestAdminApproval(id), 'Demande envoyée à l’administrateur'),
                  },
                ]
              )
            }
          />
        ) : null}

        {isClient && tx.statut === 'terminee' && !review ? (
          <Button
            title="Laisser un avis"
            icon="star-outline"
            onPress={() => setReviewOpen(true)}
          />
        ) : null}

        <Button
          title="Messages"
          variant="secondary"
          icon="chatbubbles-outline"
          onPress={() =>
            navigation.navigate('MessageThread', {
              transactionId: id,
              partnerName: summary.partner,
              collabTitle: summary.title,
            })
          }
        />
        <Button title="Retour" variant="ghost" onPress={() => navigation.goBack()} />
      </ScrollView>

      <ReviewModal
        visible={reviewOpen}
        partnerName={summary.partner}
        loading={busy}
        onClose={() => setReviewOpen(false)}
        onSubmit={async ({ rating, comment }) => {
          setBusy(true);
          try {
            await submitTransactionReview(id, { rating, comment });
            hapticSuccess();
            setReviewOpen(false);
            showToast('Merci pour votre avis', 'success');
            await load();
          } catch (e) {
            setError(extractErrorMessage(e, 'Publication impossible'));
          } finally {
            setBusy(false);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.lg, paddingBottom: 48 },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.4,
    marginBottom: spacing.sm,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
  nextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.primaryMuted,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  nextBannerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  nextBannerText: { marginTop: 2, fontSize: 15, fontWeight: '700', color: colors.primaryDark },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  infoValue: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    lineHeight: 20,
  },
  timeline: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  step: { alignItems: 'center', flex: 1 },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.border,
    marginBottom: 6,
  },
  dotActive: { backgroundColor: colors.primary },
  stepLabel: { fontSize: 11, color: colors.textMuted },
  stepActive: { color: colors.primaryDark, fontWeight: '700' },
  box: {
    backgroundColor: colors.primaryMuted,
    borderRadius: 14,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  boxLabel: { color: colors.textMuted, fontSize: 12 },
  boxValue: { fontSize: 22, fontWeight: '800', color: colors.primaryDark, marginTop: 2 },
  boxDesc: { marginTop: 8, color: colors.text, lineHeight: 20 },
  notesBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  notesLabel: { fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 6 },
  notesText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  actionBlock: {
    marginBottom: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionTitle: { fontWeight: '700', marginBottom: spacing.sm, color: colors.text },
  actionHint: { fontSize: 13, color: colors.textMuted, lineHeight: 19, marginBottom: spacing.sm },
  adminBox: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: colors.warningSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  adminText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.text },
  besoinToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  besoinToggleText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  besoinMuted: { fontSize: 13, color: colors.textMuted, paddingTop: 8 },
  besoinBody: { paddingTop: 8 },
  besoinDesc: { fontSize: 14, lineHeight: 20, color: colors.text, paddingBottom: 4 },
  reviewBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  reviewTitle: { fontSize: 13, fontWeight: '800', color: colors.textMuted, marginBottom: spacing.sm },
  reviewComment: { marginTop: spacing.sm, color: colors.text, lineHeight: 20 },
  reviewMeta: { marginTop: spacing.sm, fontSize: 12, color: colors.textMuted },
});
