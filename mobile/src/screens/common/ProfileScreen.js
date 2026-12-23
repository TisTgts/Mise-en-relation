import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  Button,
  Chip,
  ErrorBanner,
  InlineError,
  Field,
  LoadingBlock,
  Screen,
} from '../../components/ui';
import CityChipsPicker from '../../components/CityChipsPicker';
import { useAndroidKeyboardHeight } from '../../components/FormScreen';
import LocationMapPreview from '../../components/LocationMapPreview';
import LocationPicker from '../../components/LocationPicker';
import { colors, radii, shadows, spacing } from '../../config/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useRefreshOnReconnect } from '../../hooks/useRefreshOnReconnect';
import { fetchMyProfile, updateMe, updateProfile, uploadProfilePhoto } from '../../services/dataService';
import { extractErrorMessage } from '../../services/authService';
import { API_BASE_URL, mediaUrl } from '../../config/api';
import { APP_NAME } from '../../config/branding';
import { captureCurrentLocation } from '../../utils/geolocation';
import { parseLieuIntervention } from '../../utils/location';

const PHONE_RE = /^[+0-9\s().-]{8,20}$/;

function initialsOf(user) {
  const a = (user?.first_name || '').trim().charAt(0);
  const b = (user?.last_name || '').trim().charAt(0);
  const letters = `${a}${b}`.toUpperCase();
  if (letters) return letters;
  return (user?.email || '?').charAt(0).toUpperCase();
}

function InfoRow({ icon, label, value, children }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value || '-'}</Text>
        {children}
      </View>
    </View>
  );
}

const FREQUENCE_OPTIONS = [
  { value: '', label: 'Non renseigné' },
  { value: 'ponctuelle', label: 'Ponctuelle' },
  { value: 'mensuelle', label: 'Mensuelle' },
  { value: 'trimestrielle', label: 'Trimestrielle' },
  { value: 'annuelle', label: 'Annuelle' },
];

function parseEmplacementVille(emplacement) {
  if (!emplacement || typeof emplacement !== 'object') return '';
  return emplacement.ville || '';
}

function splitList(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const { user, logout, logoutAll, deleteAccount, type_utilisateur, updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const isFournisseur = type_utilisateur === 'fournisseur';
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    telephone: user?.telephone || '',
  });
  const [enterprise, setEnterprise] = useState({
    raison_sociale: '',
    secteur_activite: '',
    taille_entreprise: '',
    contact_principal: '',
    frequence_besoins: '',
    ville: '',
    types_services: '',
    zones_couverture: '',
    annees_experience: '',
    tarif_horaire: '',
  });
  const [enterpriseInitial, setEnterpriseInitial] = useState(null);
  const [location, setLocation] = useState({ ville: '', quartier: '', adresse: '', label: '' });
  const [coords, setCoords] = useState({ latitude: null, longitude: null });
  const [zonesSelected, setZonesSelected] = useState([]);
  const [locating, setLocating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoUri = mediaUrl(user?.photo_profil || profile?.user?.photo_profil);

  const uploadPhoto = async (fromCamera) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Permission refusée',
        fromCamera
          ? "Autorisez l'accès à la caméra dans les réglages."
          : "Autorisez l'accès aux photos dans les réglages."
      );
      return;
    }
    const options = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets?.[0]) return;
    setPhotoBusy(true);
    setError(null);
    try {
      const data = await uploadProfilePhoto(result.assets[0]);
      updateUser?.({ photo_profil: data?.photo_profil || null });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(extractErrorMessage(e, 'La photo n’a pas pu être envoyée'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const onChangePhoto = () => {
    Alert.alert('Photo de profil', 'Choisir une source', [
      { text: 'Galerie', onPress: () => uploadPhoto(false) },
      { text: 'Appareil photo', onPress: () => uploadPhoto(true) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(16)).current;
  const hasLoaded = useRef(false);
  const userRef = useRef(user);
  const dirtyRef = useRef(false);
  userRef.current = user;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 480, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 480, useNativeDriver: true }),
    ]).start();
  }, [fade, slide]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setProfileError(null);
    try {
      const p = await fetchMyProfile();
      setProfile(p);
      const account = p?.user || userRef.current || {};
      setForm({
        first_name: account.first_name || '',
        last_name: account.last_name || '',
        telephone: account.telephone || '',
      });
      if (p?.user) {
        const cur = userRef.current;
        const next = p.user;
        if (
          next.first_name !== cur?.first_name ||
          next.last_name !== cur?.last_name ||
          next.telephone !== cur?.telephone ||
          next.email !== cur?.email
        ) {
          updateUser?.(next);
        }
      }
      const emp = {
        raison_sociale: p.raison_sociale || '',
        secteur_activite: p.secteur_activite || '',
        taille_entreprise: p.taille_entreprise || '',
        contact_principal: p.contact_principal || '',
        frequence_besoins: p.frequence_besoins || '',
        ville: parseEmplacementVille(p.emplacement),
        types_services: Array.isArray(p.types_services_offerts)
          ? p.types_services_offerts.join(', ')
          : '',
        zones_couverture: Array.isArray(p.zones_couverture) ? p.zones_couverture.join(', ') : '',
        annees_experience:
          p.annees_experience != null && p.annees_experience !== '' ? String(p.annees_experience) : '',
        tarif_horaire:
          p.tarif_horaire != null && p.tarif_horaire !== '' ? String(p.tarif_horaire) : '',
      };
      setEnterprise(emp);
      setEnterpriseInitial(emp);
      const parsed = parseLieuIntervention(p.emplacement?.ville ? `${p.emplacement.ville}${p.emplacement.quartier ? ` - ${p.emplacement.quartier}` : ''}` : '');
      setLocation({
        ville: p.emplacement?.ville || parsed.ville || '',
        quartier: p.emplacement?.quartier || parsed.quartier || '',
        adresse: p.emplacement?.adresse || parsed.adresse || '',
        label: '',
      });
      setCoords({
        latitude: p.emplacement?.latitude ?? null,
        longitude: p.emplacement?.longitude ?? null,
      });
      setZonesSelected(Array.isArray(p.zones_couverture) ? p.zones_couverture : []);
      hasLoaded.current = true;
    } catch (e) {
      setProfileError(extractErrorMessage(e, 'Impossible de charger le profil'));
    } finally {
      setLoading(false);
    }
  }, [updateUser]);

  useFocusEffect(
    useCallback(() => {
      // Ne recharge pas à chaque focus (évite le clignotement / boucle updateUser).
      // Pull-to-refresh reste disponible ; on ignore aussi si le formulaire est sale.
      if (hasLoaded.current || dirtyRef.current) return undefined;
      load({ silent: false });
      return undefined;
    }, [load])
  );

  useRefreshOnReconnect(() => {
    if (hasLoaded.current || dirtyRef.current) return;
    load({ silent: false });
  });

  const dirty = useMemo(() => {
    const accountDirty =
      form.first_name !== (user?.first_name || '') ||
      form.last_name !== (user?.last_name || '') ||
      form.telephone !== (user?.telephone || '');
    const enterpriseDirty =
      enterpriseInitial &&
      JSON.stringify(enterprise) !== JSON.stringify(enterpriseInitial);
    return accountDirty || enterpriseDirty;
  }, [form, user, enterprise, enterpriseInitial]);

  dirtyRef.current = dirty;

  const onRefresh = useCallback(async () => {
    if (dirtyRef.current) return;
    setRefreshing(true);
    try {
      await load({ silent: true });
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const onSave = async () => {
    setSaving(true);
    setError(null);
    setSavedFlash(false);

    const nextErr = {};
    if (!form.first_name.trim()) nextErr.first_name = 'Prénom requis';
    if (!form.last_name.trim()) nextErr.last_name = 'Nom requis';
    if (form.telephone.trim() && !PHONE_RE.test(form.telephone.trim())) {
      nextErr.telephone = 'Numéro invalide';
    }
    if (isFournisseur && enterprise.tarif_horaire) {
      const n = Number(enterprise.tarif_horaire);
      if (Number.isNaN(n) || n < 0) nextErr.tarif_horaire = 'Tarif invalide';
    }
    setFieldErrors(nextErr);
    if (Object.keys(nextErr).length > 0) {
      setError('Corrigez les champs marqués.');
      setSaving(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    try {
      const me = await updateMe({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        telephone: form.telephone.trim(),
      });
      updateUser?.(me);

      const emplacement =
        profile?.emplacement && typeof profile.emplacement === 'object'
          ? { ...profile.emplacement }
          : {};
      if (location.ville?.trim()) emplacement.ville = location.ville.trim();
      if (location.quartier?.trim()) emplacement.quartier = location.quartier.trim();
      if (location.adresse?.trim()) emplacement.adresse = location.adresse.trim();
      if (coords.latitude != null && coords.longitude != null) {
        emplacement.latitude = coords.latitude;
        emplacement.longitude = coords.longitude;
      }

      if (isFournisseur) {
        await updateProfile({
          raison_sociale: enterprise.raison_sociale.trim(),
          types_services_offerts: splitList(enterprise.types_services),
          zones_couverture: zonesSelected.some((z) => z.trim())
            ? zonesSelected.map((z) => z.trim()).filter(Boolean)
            : splitList(enterprise.zones_couverture),
          annees_experience: enterprise.annees_experience
            ? Number(enterprise.annees_experience)
            : null,
          tarif_horaire: enterprise.tarif_horaire ? Number(enterprise.tarif_horaire) : null,
          emplacement,
        });
      } else {
        await updateProfile({
          raison_sociale: enterprise.raison_sociale.trim(),
          secteur_activite: enterprise.secteur_activite.trim(),
          taille_entreprise: enterprise.taille_entreprise.trim(),
          contact_principal: enterprise.contact_principal.trim(),
          frequence_besoins: enterprise.frequence_besoins || '',
          emplacement,
        });
      }

      await load({ silent: true });
      setFieldErrors({});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2200);
    } catch (e) {
      setError(extractErrorMessage(e, 'Enregistrement impossible'));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSaving(false);
    }
  };

  const onLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter de cet appareil ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter',
        style: 'destructive',
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          logout();
        },
      },
    ]);
  };

  const onLogoutAll = () => {
    Alert.alert(
      'Déconnexion partout',
      'Tous vos appareils seront déconnectés. Vous devrez vous reconnecter partout.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Déconnecter partout',
          style: 'destructive',
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            logoutAll();
          },
        },
      ]
    );
  };

  const onDeleteAccount = () => {
    Alert.alert(
      'Supprimer mon compte',
      'Votre compte sera anonymisé et désactivé. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Continuer',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Confirmation finale',
              'Confirmez la suppression définitive de vos données personnelles.',
              [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Supprimer définitivement',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                      await deleteAccount();
                    } catch (e) {
                      Alert.alert(
                        'Erreur',
                        extractErrorMessage(
                          e,
                          'Suppression impossible. Réessayez ou contactez le support.'
                        )
                      );
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  const roleLabel = type_utilisateur === 'fournisseur' ? 'Fournisseur' : 'Client';
  const displayName =
    [form.first_name, form.last_name].filter(Boolean).join(' ') ||
    user?.email?.split('@')[0] ||
    'Mon profil';
  const ville = location.ville || enterprise.ville || profile?.ville || parseEmplacementVille(profile?.emplacement);
  const isPremium = isFournisseur
    ? profile?.abonnement_type === 'premium' &&
      (!profile?.abonnement_fin || new Date(profile.abonnement_fin) >= new Date(new Date().toDateString()))
    : !!(user?.matching_self_service || user?.client_abonnement_actif);

  const profileCompletion = useMemo(() => {
    const fields = isFournisseur
      ? [
          form.first_name,
          form.last_name,
          form.telephone,
          enterprise.raison_sociale,
          location.ville,
          enterprise.types_services,
          zonesSelected.length ? 'ok' : enterprise.zones_couverture,
          enterprise.annees_experience,
          enterprise.tarif_horaire,
        ]
      : [
          form.first_name,
          form.last_name,
          form.telephone,
          enterprise.raison_sociale,
          location.ville,
          enterprise.secteur_activite,
          enterprise.taille_entreprise,
          enterprise.contact_principal,
        ];
    const filled = fields.filter((v) => String(v || '').trim()).length;
    return Math.round((filled / fields.length) * 100);
  }, [form, enterprise, isFournisseur, location.ville, zonesSelected.length]);

  return (
    <Screen edges={['left', 'right']} style={styles.screen}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{
          paddingBottom: 48 + Math.max(insets.bottom, 8) + 56 + keyboardHeight,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={[colors.primaryDark, colors.primary, colors.primaryMid]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + spacing.md }]}
        >
          <View style={styles.orbA} />
          <View style={styles.orbB} />

          <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
            <Text style={styles.brand}>{APP_NAME}</Text>
            <Text style={styles.heroEyebrow}>Mon compte</Text>

            <View style={styles.identity}>
              <Pressable
                onPress={onChangePhoto}
                disabled={photoBusy}
                style={styles.avatar}
                accessibilityRole="button"
                accessibilityLabel="Changer la photo de profil"
              >
                {photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarText}>{initialsOf(user)}</Text>
                )}
                <View style={styles.avatarBadge}>
                  {photoBusy ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Ionicons name="camera" size={13} color={colors.primary} />
                  )}
                </View>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={styles.roleOnHero}>{roleLabel}</Text>
                {isFournisseur && profile ? (
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={13} color="#FCD34D" />
                    <Text style={styles.ratingText}>
                      {Number(profile.note_moyenne) > 0
                        ? Number(profile.note_moyenne).toFixed(1).replace('.', ',')
                        : 'Pas encore noté'}
                      {' · '}
                      {Number(profile.services_effectues) || 0} mission
                      {Number(profile.services_effectues) > 1 ? 's' : ''}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {isPremium ? (
              <View style={styles.premiumChip}>
                <Ionicons name="diamond-outline" size={14} color="#fff" />
                <Text style={styles.premiumChipText}>Matching Premium</Text>
              </View>
            ) : null}
          </Animated.View>
        </LinearGradient>

        <View style={[styles.sheet, shadows.card]}>
          {loading && !user ? <LoadingBlock /> : null}
          <ErrorBanner message={error} />
          <InlineError message={profileError} onRetry={() => load({ silent: hasLoaded.current })} />

          {savedFlash ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={styles.successText}>Profil enregistré</Text>
            </View>
          ) : null}

          {profileCompletion < 100 ? (
            <View style={styles.completionBox}>
              <View style={styles.completionHead}>
                <Text style={styles.completionTitle}>Profil complété à {profileCompletion}%</Text>
                <Text style={styles.completionHint}>
                  Un profil complet améliore la confiance et le matching.
                </Text>
              </View>
              <View style={styles.completionTrack}>
                <View style={[styles.completionFill, { width: `${profileCompletion}%` }]} />
              </View>
            </View>
          ) : (
            <View style={styles.completionDone}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={styles.completionDoneText}>Profil complet</Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>Coordonnées</Text>
          <InfoRow icon="mail-outline" label="Email" value={user?.email} />
          <InfoRow icon="call-outline" label="Téléphone" value={form.telephone || user?.telephone}>
            {user?.telephone ? (
              user.telephone_verifie ? (
                <Text style={styles.phoneVerified}>Numéro confirmé</Text>
              ) : (
                <Pressable
                  onPress={() => navigation.navigate('ConfirmEmail', { mode: 'sms' })}
                  hitSlop={8}
                >
                  <Text style={styles.phoneUnverified}>
                    Non confirmé · <Text style={styles.phoneVerifyLink}>Confirmer par SMS</Text>
                  </Text>
                </Pressable>
              )
            ) : null}
          </InfoRow>
          {ville ? <InfoRow icon="location-outline" label="Ville" value={ville} /> : null}
          <InfoRow icon="shield-checkmark-outline" label="Rôle" value={roleLabel} />
          {enterprise.raison_sociale ? (
            <InfoRow icon="business-outline" label="Entreprise" value={enterprise.raison_sociale} />
          ) : null}
          <Pressable onPress={() => navigation.navigate('Abonnement')} accessibilityRole="button">
            <InfoRow
              icon="diamond-outline"
              label="Abonnement"
              value={isPremium ? 'Premium' : 'Standard'}
            >
              <Text style={styles.phoneVerifyLink}>
                {isPremium ? 'Gérer mon abonnement' : 'Passer Premium avec Orange Money'}
              </Text>
            </InfoRow>
          </Pressable>
        </View>

        <View style={styles.formBlock}>
          <Text style={styles.sectionTitle}>Identité</Text>
          <Text style={styles.sectionHint}>Informations de contact visibles sur vos échanges.</Text>

          <Field
            label="Prénom"
            value={form.first_name}
            onChangeText={(v) => {
              setForm((f) => ({ ...f, first_name: v }));
              if (fieldErrors.first_name) setFieldErrors((e) => ({ ...e, first_name: null }));
            }}
            error={fieldErrors.first_name}
            autoCapitalize="words"
            placeholder="Votre prénom"
          />
          <Field
            label="Nom"
            value={form.last_name}
            onChangeText={(v) => {
              setForm((f) => ({ ...f, last_name: v }));
              if (fieldErrors.last_name) setFieldErrors((e) => ({ ...e, last_name: null }));
            }}
            error={fieldErrors.last_name}
            autoCapitalize="words"
            placeholder="Votre nom"
          />
          <Field
            label="Téléphone"
            value={form.telephone}
            onChangeText={(v) => {
              setForm((f) => ({ ...f, telephone: v }));
              if (fieldErrors.telephone) setFieldErrors((e) => ({ ...e, telephone: null }));
            }}
            error={fieldErrors.telephone}
            keyboardType="phone-pad"
            placeholder="Ex. 90 00 00 00"
          />
        </View>

        <View style={styles.formBlock}>
          <Text style={styles.sectionTitle}>
            {isFournisseur ? 'Profil fournisseur' : 'Profil entreprise'}
          </Text>
          <Text style={styles.sectionHint}>
            Complétez votre profil pour améliorer le matching et la confiance.
          </Text>

          <Field
            label="Raison sociale"
            value={enterprise.raison_sociale}
            onChangeText={(v) => setEnterprise((e) => ({ ...e, raison_sociale: v }))}
            autoCapitalize="words"
          />

          <LocationPicker
            value={location}
            showAdresse
            onChange={(next) => {
              setLocation(next);
              setEnterprise((e) => ({ ...e, ville: next.ville || '' }));
            }}
          />

          <Button
            title="Utiliser ma position GPS"
            variant="secondary"
            icon="locate-outline"
            loading={locating}
            onPress={async () => {
              setLocating(true);
              setError(null);
              try {
                const pos = await captureCurrentLocation();
                setCoords({ latitude: pos.latitude, longitude: pos.longitude });
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch (e) {
                setError(extractErrorMessage(e, 'Localisation impossible'));
              } finally {
                setLocating(false);
              }
            }}
          />

          <LocationMapPreview
            latitude={coords.latitude}
            longitude={coords.longitude}
            title="Carte"
          />

          {isFournisseur ? (
            <>
              <Field
                label="Types de services (virgules)"
                value={enterprise.types_services}
                onChangeText={(v) => setEnterprise((e) => ({ ...e, types_services: v }))}
                placeholder="Plomberie, électricité…"
              />
              <CityChipsPicker
                label="Zones couvertes"
                selected={zonesSelected}
                onChange={setZonesSelected}
              />
              <Field
                label="Années d'expérience"
                value={enterprise.annees_experience}
                onChangeText={(v) => setEnterprise((e) => ({ ...e, annees_experience: v }))}
                keyboardType="numeric"
              />
              <Field
                label="Tarif horaire (FCFA)"
                value={enterprise.tarif_horaire}
                onChangeText={(v) => {
                  setEnterprise((e) => ({ ...e, tarif_horaire: v }));
                  if (fieldErrors.tarif_horaire) {
                    setFieldErrors((err) => ({ ...err, tarif_horaire: null }));
                  }
                }}
                error={fieldErrors.tarif_horaire}
                keyboardType="numeric"
              />
            </>
          ) : (
            <>
              <Field
                label="Secteur d'activité"
                value={enterprise.secteur_activite}
                onChangeText={(v) => setEnterprise((e) => ({ ...e, secteur_activite: v }))}
              />
              <Field
                label="Taille entreprise"
                value={enterprise.taille_entreprise}
                onChangeText={(v) => setEnterprise((e) => ({ ...e, taille_entreprise: v }))}
                placeholder="TPE, PME, GE…"
              />
              <Field
                label="Contact principal"
                value={enterprise.contact_principal}
                onChangeText={(v) => setEnterprise((e) => ({ ...e, contact_principal: v }))}
              />
              <Text style={styles.chipLabel}>Fréquence des besoins</Text>
              <View style={styles.chips}>
                {FREQUENCE_OPTIONS.map((o) => (
                  <Chip
                    key={o.value || 'none'}
                    label={o.label}
                    selected={enterprise.frequence_besoins === o.value}
                    onPress={() => setEnterprise((e) => ({ ...e, frequence_besoins: o.value }))}
                  />
                ))}
              </View>
            </>
          )}

          <Button
            title={dirty ? 'Enregistrer tout' : 'Enregistrer'}
            onPress={onSave}
            loading={saving}
            disabled={!dirty && !saving}
            icon="save-outline"
          />
        </View>

        <View style={styles.logoutBlock}>
            <Pressable
              onPress={() => navigation.navigate('Privacy')}
              style={({ pressed }) => [styles.legalBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.primary} />
              <Text style={styles.legalText}>Politique de confidentialité</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate('Terms')}
              style={({ pressed }) => [styles.legalBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
              <Text style={styles.legalText}>Politique d’usage</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>
          <Pressable
            onPress={onLogout}
            style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.danger} />
            <Text style={styles.logoutText}>Se déconnecter</Text>
          </Pressable>
          <Pressable
            onPress={onLogoutAll}
            style={({ pressed }) => [styles.logoutAllBtn, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="phone-portrait-outline" size={18} color={colors.textMuted} />
            <Text style={styles.logoutAllText}>Se déconnecter de tous les appareils</Text>
          </Pressable>
          <Pressable
            onPress={onDeleteAccount}
            style={({ pressed }) => [styles.deleteAccountBtn, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="trash-outline" size={18} color={colors.danger} />
            <Text style={styles.deleteAccountText}>Supprimer mon compte</Text>
          </Pressable>
          {__DEV__ ? <Text style={styles.api}>API · {API_BASE_URL}</Text> : null}
        </View>
      </ScrollView>

      {dirty ? (
        <View
          style={[
            styles.stickySave,
            {
              // Au-dessus de la tab bar (hauteur contenu ~56 + inset système)
              bottom: 56 + Math.max(insets.bottom, Platform.OS === 'android' ? 8 : 0),
            },
          ]}
        >
          <Pressable
            onPress={onSave}
            disabled={saving}
            style={({ pressed }) => [
              styles.stickySaveBtn,
              (pressed || saving) && { opacity: 0.9 },
            ]}
          >
            {saving ? (
              <Text style={styles.stickySaveText}>Enregistrement…</Text>
            ) : (
              <>
                <Ionicons name="save-outline" size={18} color="#fff" />
                <Text style={styles.stickySaveText}>Enregistrer les modifications</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  hero: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl + 12,
    overflow: 'hidden',
  },
  orbA: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -30,
    right: -20,
  },
  orbB: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.heroGlow,
    bottom: 10,
    left: -30,
  },
  brand: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  heroEyebrow: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.72)',
  },
  identity: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: { width: '100%', height: '100%', borderRadius: 20 },
  avatarBadge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  ratingText: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.5,
  },
  name: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
  },
  roleOnHero: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  premiumChip: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  premiumChipText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  sheet: {
    marginTop: -18,
    marginHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.successSoft,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: spacing.md,
  },
  successText: {
    color: colors.success,
    fontWeight: '700',
    fontSize: 13,
  },
  completionBox: {
    backgroundColor: colors.primaryMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  completionHead: { marginBottom: 10 },
  completionTitle: { fontSize: 14, fontWeight: '800', color: colors.primaryDark },
  completionHint: { marginTop: 4, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  completionTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  completionFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  completionDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.md,
    paddingVertical: 4,
  },
  completionDoneText: { fontSize: 13, fontWeight: '700', color: colors.success },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
    letterSpacing: -0.2,
  },
  sectionHint: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: spacing.md,
    lineHeight: 18,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  phoneVerified: { marginTop: 2, fontSize: 12, fontWeight: '600', color: colors.success },
  phoneUnverified: { marginTop: 2, fontSize: 12, color: colors.warning || '#b45309' },
  phoneVerifyLink: { fontWeight: '700', color: colors.primary },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  formBlock: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.md,
  },
  logoutBlock: {
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  legalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 4,
  },
  legalText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
  logoutAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    height: 44,
    marginTop: 8,
  },
  logoutAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    textDecorationLine: 'underline',
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 12,
    marginTop: 4,
  },
  deleteAccountText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  api: {
    marginTop: spacing.md,
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
  },
  stickySave: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    backgroundColor: 'rgba(241, 245, 249, 0.96)',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stickySaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 14,
  },
  stickySaveText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});
