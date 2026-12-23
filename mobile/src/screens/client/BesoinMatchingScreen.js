import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  EmptyState,
  ErrorBanner,
  ListSkeleton,
  PageHeader,
  Screen,
  StatusBadge,
} from '../../components/ui';
import StarRating from '../../components/StarRating';
import ProviderProfileModal from '../../components/ProviderProfileModal';
import { colors, radii, shadows, spacing } from '../../config/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useRefreshOnReconnect } from '../../hooks/useRefreshOnReconnect';
import {
  confirmerMatch,
  fetchBesoin,
  fetchMatchedProviderProfile,
  fetchMatchingScores,
  findMatchesForBesoin,
  respondDevis,
  syncDevisOpportunities,
} from '../../services/dataService';
import { extractErrorMessage } from '../../services/authService';
import { formatMoney } from '../../utils/format';
import { hapticLight, hapticSuccess } from '../../utils/haptics';
import {
  SCORE_CRITERIA,
  clientCanSelfLaunchMatching,
  matchRequiresQuote,
} from '../../utils/matchingView';
import { LIST_PERF } from '../../utils/listPerf';

function quoteState(match) {
  const quote = match.quote || {};
  const requiresQuote = Boolean(quote.match_requires_quote || matchRequiresQuote(match.besoin, match.prestation));
  const accepted = Boolean(quote.can_confirm_match);
  const awaitingClient = quote.devis_statut === 'en_attente_client';
  const needsRequest = requiresQuote && !accepted && !awaitingClient;
  return { quote, requiresQuote, accepted, awaitingClient, needsRequest };
}

function confirmLabel({ requiresQuote, accepted, needsRequest }) {
  if (!requiresQuote) return 'Choisir ce prestataire';
  if (accepted) return 'Lancer la collaboration';
  if (needsRequest) return 'Demander un devis';
  return 'Répondez au devis ci-dessus';
}

function MatchCard({ item, busy, onConfirm, onRespond, onProfile, onOpenCollab }) {
  const [open, setOpen] = useState(false);
  const p = item.prestation || {};
  const score = Number(item.score || 0);
  const state = quoteState(item);
  const { quote } = state;
  const note = Number(p.fournisseur_note || 0);
  const details = item.details?.scores || {};
  const tarif =
    p.tarif_min != null
      ? `${formatMoney(p.tarif_min)}${p.tarif_max && Number(p.tarif_max) !== Number(p.tarif_min) ? ` à ${formatMoney(p.tarif_max)}` : ''}`
      : null;
  const canConfirm = !state.requiresQuote || state.accepted || state.needsRequest;

  return (
    <View style={[styles.card, shadows.card]}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {p.intitule || `Prestation #${p.id}`}
          </Text>
          <Pressable onPress={() => onProfile(item)} hitSlop={6} style={styles.providerRow}>
            <Ionicons name="person-circle-outline" size={16} color={colors.primary} />
            <Text style={styles.providerName} numberOfLines={1}>
              {p.fournisseur_nom || 'Prestataire'}
            </Text>
            <Text style={styles.providerLink}>Voir le profil</Text>
          </Pressable>
        </View>
        <View style={[styles.scoreBadge, !item.accepted && styles.scoreBadgeWeak]}>
          <Text style={styles.scoreValue}>{Math.round(score)}</Text>
          <Text style={styles.scoreLabel}>/100</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        {note > 0 ? <StarRating value={note} size={13} showValue /> : <Text style={styles.metaMuted}>Pas encore noté</Text>}
        {tarif ? <Text style={styles.metaText}>{tarif}</Text> : null}
      </View>

      {state.requiresQuote ? (
        <View style={styles.quoteBox}>
          <View style={styles.quoteHead}>
            <Text style={styles.quoteTitle}>Devis</Text>
            <StatusBadge value={quote.devis_statut || 'a_proposer'} />
          </View>
          {quote.devis_montant_propose != null ? (
            <Text style={styles.quoteAmount}>{formatMoney(quote.devis_montant_propose)}</Text>
          ) : (
            <Text style={styles.metaMuted}>
              {quote.awaiting_supplier ? 'En attente de la proposition du prestataire.' : 'Aucun devis pour le moment.'}
            </Text>
          )}
          {quote.devis_description ? <Text style={styles.quoteDesc}>{quote.devis_description}</Text> : null}
          {state.awaitingClient ? (
            <View style={styles.quoteActions}>
              <Button
                title="Accepter"
                icon="checkmark-outline"
                onPress={() => onRespond(item, 'accepter')}
                loading={busy === `devis-${quote.transaction_id}`}
                style={{ flex: 1 }}
              />
              <Button
                title="Rejeter"
                variant="secondary"
                icon="close-outline"
                onPress={() => onRespond(item, 'rejeter')}
                disabled={busy === `devis-${quote.transaction_id}`}
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
          {quote.transaction_id ? (
            <Pressable onPress={() => onOpenCollab(quote.transaction_id)} hitSlop={6}>
              <Text style={styles.link}>Ouvrir l'échange avec ce prestataire</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Pressable onPress={() => setOpen((v) => !v)} style={styles.toggle} hitSlop={6}>
        <Text style={styles.toggleText}>Pourquoi ce prestataire ?</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
      </Pressable>
      {open ? (
        <View style={styles.details}>
          {(item.reasons || []).map((reason, i) => (
            <View key={`${i}-${reason}`} style={styles.reason}>
              <Ionicons name="checkmark" size={14} color={colors.primary} />
              <Text style={styles.reasonText}>{reason}</Text>
            </View>
          ))}
          {SCORE_CRITERIA.map(([key, label]) =>
            details[key] != null ? (
              <View key={key} style={styles.criterion}>
                <Text style={styles.criterionLabel}>{label}</Text>
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: `${Math.min(100, Math.max(0, Number(details[key])))}%` }]} />
                </View>
                <Text style={styles.criterionValue}>{Math.round(Number(details[key]))}</Text>
              </View>
            ) : null
          )}
          <Text style={styles.metaMuted}>
            Seuil conseillé : {Math.round(Number(item.threshold || 55))}/100 · {item.accepted ? 'au-dessus du seuil' : 'à vérifier'}
          </Text>
        </View>
      ) : null}

      <Button
        title={confirmLabel(state)}
        icon={state.needsRequest ? 'document-text-outline' : 'checkmark-circle-outline'}
        onPress={() => onConfirm(item, state)}
        loading={busy === `confirm-${p.id}`}
        disabled={!canConfirm}
        style={{ marginTop: spacing.sm }}
      />
    </View>
  );
}

export default function BesoinMatchingScreen({ route, navigation }) {
  const { id } = route.params || {};
  const { user } = useAuth();
  const { showToast } = useToast();
  const canLaunch = clientCanSelfLaunchMatching(user);
  const [besoin, setBesoin] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [profile, setProfile] = useState({ visible: false, loading: false, data: null });

  const load = useCallback(async () => {
    if (!id) {
      setError('Identifiant manquant');
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [b, initial] = await Promise.all([fetchBesoin(id).catch(() => null), fetchMatchingScores(id)]);
      let scores = initial;
      const needsSync =
        scores.length > 0 &&
        (b?.mode_budget === 'sur_devis' || scores.some((s) => matchRequiresQuote(s.besoin, s.prestation)));
      if (needsSync) {
        await syncDevisOpportunities(id).catch(() => {});
        scores = await fetchMatchingScores(id);
      }
      setBesoin(b);
      setMatches([...scores].sort((a, z) => Number(z.score || 0) - Number(a.score || 0)));
      setLoaded(true);
    } catch (e) {
      setError(extractErrorMessage(e, 'Impossible de charger les correspondances'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useRefreshOnReconnect(() => {
    if (!loaded) load();
  });

  const runMatching = async () => {
    if (!canLaunch) {
      navigation.navigate('Abonnement');
      return;
    }
    setRunning(true);
    setError(null);
    try {
      await findMatchesForBesoin(id);
      showToast('Recherche relancée.');
      await load();
    } catch (e) {
      setError(extractErrorMessage(e, 'La recherche n’a pas pu être relancée'));
    } finally {
      setRunning(false);
    }
  };

  const openProfile = async (match) => {
    const fournisseurId = match.prestation?.fournisseur;
    if (!fournisseurId) return;
    setProfile({ visible: true, loading: true, data: null });
    try {
      const data = await fetchMatchedProviderProfile(fournisseurId, id);
      setProfile({ visible: true, loading: false, data });
    } catch (e) {
      setProfile({ visible: false, loading: false, data: null });
      setError(extractErrorMessage(e, 'Profil indisponible pour le moment'));
    }
  };

  const respond = async (match, decision) => {
    const txId = match.quote?.transaction_id;
    if (!txId) return;
    setBusy(`devis-${txId}`);
    setError(null);
    try {
      await respondDevis(txId, decision);
      if (decision === 'accepter') hapticSuccess();
      showToast(decision === 'accepter' ? 'Devis accepté.' : 'Devis rejeté.');
      await load();
    } catch (e) {
      setError(extractErrorMessage(e, 'Votre réponse au devis n’a pas pu être enregistrée'));
    } finally {
      setBusy(null);
    }
  };

  const confirm = (match, state) => {
    const prestationId = match.prestation?.id;
    if (!prestationId) return;
    hapticLight();
    Alert.alert(
      state.needsRequest ? 'Demander un devis' : 'Choisir ce prestataire',
      state.needsRequest
        ? 'Le prestataire recevra votre demande et vous proposera un devis.'
        : 'Une collaboration va démarrer avec ce prestataire.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: async () => {
            setBusy(`confirm-${prestationId}`);
            setError(null);
            try {
              const res = await confirmerMatch({ besoin_id: id, prestation_id: prestationId });
              hapticSuccess();
              if (res.awaiting_quote) {
                showToast(res.message || 'Demande de devis envoyée au prestataire.');
                await load();
                return;
              }
              showToast('Collaboration créée.');
              const txId = res.transaction_id || res.transaction?.id;
              if (txId) navigation.replace('CollaborationDetail', { id: txId });
              else navigation.navigate('CollabTab');
            } catch (e) {
              setError(extractErrorMessage(e, 'Confirmation impossible'));
            } finally {
              setBusy(null);
            }
          },
        },
      ]
    );
  };

  const header = (
    <View>
      <PageHeader
        eyebrow="Correspondances"
        title={besoin?.intitule || 'Prestataires proposés'}
        meta={loaded ? `${matches.length} prestataire${matches.length !== 1 ? 's' : ''}` : 'Chargement…'}
      />
      <Text style={styles.hint}>
        Classés selon la compétence, la zone, la disponibilité, la fiabilité et le prix.
      </Text>
      <ErrorBanner message={error} />
      {canLaunch ? (
        <Button
          title="Relancer la recherche"
          variant="secondary"
          icon="refresh-outline"
          onPress={runMatching}
          loading={running}
        />
      ) : (
        <Pressable style={styles.premium} onPress={() => navigation.navigate('Abonnement')}>
          <Ionicons name="sparkles-outline" size={18} color={colors.primaryDark} />
          <Text style={styles.premiumText}>
            Les correspondances sont mises à jour par la plateforme. Passez Premium pour relancer la recherche vous-même.
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.primaryDark} />
        </Pressable>
      )}
    </View>
  );

  return (
    <Screen edges={['top', 'left', 'right']} style={styles.screen}>
      {loading && !loaded ? (
        <>
          <View style={{ paddingHorizontal: spacing.lg }}>{header}</View>
          <ListSkeleton count={3} />
        </>
      ) : (
        <FlatList
          data={matches}
          keyExtractor={(item, index) => String(item.id || item.prestation?.id || index)}
          {...LIST_PERF}
          ListHeaderComponent={header}
          contentContainerStyle={styles.listPad}
          refreshing={loading && loaded}
          onRefresh={load}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title="Aucune correspondance pour l’instant"
              subtitle={
                canLaunch
                  ? 'Lancez la recherche, ou précisez votre besoin (zone, budget, catégorie).'
                  : 'La plateforme recherche des prestataires pour vous. Vous pouvez préciser votre besoin en attendant.'
              }
              actionLabel={canLaunch ? 'Lancer la recherche' : 'Modifier le besoin'}
              onAction={canLaunch ? runMatching : () => navigation.navigate('BesoinEdit', { id })}
            />
          }
          renderItem={({ item }) => (
            <MatchCard
              item={item}
              busy={busy}
              onConfirm={confirm}
              onRespond={respond}
              onProfile={openProfile}
              onOpenCollab={(txId) => navigation.navigate('CollaborationDetail', { id: txId })}
            />
          )}
        />
      )}

      <ProviderProfileModal
        visible={profile.visible}
        loading={profile.loading}
        profile={profile.data}
        onClose={() => setProfile({ visible: false, loading: false, data: null })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listPad: { paddingHorizontal: spacing.lg, paddingBottom: 40 },
  hint: { color: colors.textMuted, marginBottom: spacing.md, lineHeight: 20, fontSize: 14 },
  premium: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    marginBottom: spacing.md,
  },
  premiumText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.primaryDark, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  cardTop: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.text, lineHeight: 23 },
  providerRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  providerName: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  providerLink: { fontSize: 13, fontWeight: '700', color: colors.primary },
  scoreBadge: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBadgeWeak: { backgroundColor: colors.warningSoft },
  scoreValue: { fontSize: 19, fontWeight: '800', color: colors.primaryDark },
  scoreLabel: { fontSize: 10, fontWeight: '600', color: colors.primary },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  metaText: { fontSize: 13, fontWeight: '700', color: colors.text },
  metaMuted: { fontSize: 13, color: colors.textMuted },
  quoteBox: {
    marginTop: 6,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.background,
    gap: 6,
  },
  quoteHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  quoteTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  quoteAmount: { fontSize: 18, fontWeight: '800', color: colors.text },
  quoteDesc: { fontSize: 13, color: colors.text, lineHeight: 19 },
  quoteActions: { flexDirection: 'row', gap: spacing.sm },
  link: { fontSize: 13, fontWeight: '700', color: colors.primary },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  toggleText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  details: { gap: 8, paddingBottom: 4 },
  reason: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  reasonText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.text },
  criterion: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  criterionLabel: { width: 92, fontSize: 12, color: colors.textMuted },
  bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.primary },
  criterionValue: { width: 28, textAlign: 'right', fontSize: 12, fontWeight: '700', color: colors.text },
});
