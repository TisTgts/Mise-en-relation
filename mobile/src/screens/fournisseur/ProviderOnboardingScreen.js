import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import FormScreen from '../../components/FormScreen';
import FormStepper from '../../components/FormStepper';
import CityChipsPicker from '../../components/CityChipsPicker';
import {
  Button,
  Chip,
  ErrorBanner,
  Field,
  FieldLabel,
  InlineError,
  Subtitle,
  Title,
} from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { colors, radii, spacing } from '../../config/theme';
import { createPrestation, fetchCategories, updateProfile } from '../../services/dataService';
import { extractErrorMessage } from '../../services/authService';
import { captureCurrentLocation } from '../../utils/geolocation';
import { hapticLight, hapticSuccess } from '../../utils/haptics';

const STEPS = ['Compte', 'Prestations', 'Profil'];
const STEP_PRESTATIONS = 1;
const STEP_PROFIL = 2;

const categoryName = (c) => c?.nom || c?.name || '';
const emptyLine = () => ({ categorie: null, type: '', intitule: '', description: '' });

/** Étapes 2 et 3 de l'inscription fournisseur (comme le web) : premières prestations, puis entreprise et zones. */
export default function ProviderOnboardingScreen({ route, navigation }) {
  const confirm = route.params?.confirm || null;
  const { showToast } = useToast();
  const [step, setStep] = useState(STEP_PRESTATIONS);
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState(null);
  const [line, setLine] = useState(emptyLine());
  const [added, setAdded] = useState([]);
  const [lineErrors, setLineErrors] = useState({});
  const [raisonSociale, setRaisonSociale] = useState('');
  const [zones, setZones] = useState([]);
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const loadCategories = useCallback(() => {
    setCategoriesError(null);
    fetchCategories()
      .then(setCategories)
      .catch((e) => setCategoriesError(extractErrorMessage(e, 'Impossible de charger les catégories.')));
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const finish = () => {
    if (confirm) navigation.replace('ConfirmEmail', confirm);
    else navigation.goBack();
  };

  const selectedCat = categories.find((c) => c.id === line.categorie);
  const serviceTypes = selectedCat?.types_service_suggeres || [];

  const setLineField = (key, value) => {
    setLine((prev) => ({ ...prev, [key]: value }));
    if (lineErrors[key]) setLineErrors((prev) => ({ ...prev, [key]: null }));
  };

  const selectCategory = (c) => {
    if (c.id === line.categorie) return;
    setLine({ ...emptyLine(), description: line.description, categorie: c.id });
    setLineErrors({});
  };

  const selectType = (t) => {
    setLine((prev) => ({
      ...prev,
      type: t,
      intitule: !prev.intitule || prev.intitule.startsWith(`${categoryName(selectedCat)} - `)
        ? `${categoryName(selectedCat)} - ${t}`
        : prev.intitule,
    }));
    if (lineErrors.type) setLineErrors((prev) => ({ ...prev, type: null }));
  };

  const lineIsEmpty = !line.categorie && !line.intitule.trim() && !line.description.trim();

  const validateLine = () => {
    const next = {};
    if (!line.categorie) next.categorie = 'Choisissez une catégorie.';
    if (!line.type.trim()) next.type = 'Choisissez le service proposé.';
    if (!line.intitule.trim()) next.intitule = 'L’intitulé est requis.';
    if (line.description.trim().length < 10) next.description = 'Au moins 10 caractères.';
    setLineErrors(next);
    return Object.keys(next).length === 0;
  };

  const addLine = () => {
    if (!validateLine()) return;
    hapticLight();
    setAdded((prev) => [...prev, { ...line, key: `${Date.now()}` }]);
    setLine(emptyLine());
  };

  const submitPrestations = async () => {
    setError(null);
    let lines = added;
    if (!lineIsEmpty || added.length === 0) {
      if (!validateLine()) {
        setError('Complétez la prestation en cours.');
        return;
      }
      lines = [...added, line];
    }
    const tokens = new Set();
    lines.forEach((l) => {
      const cat = categories.find((c) => c.id === l.categorie);
      if (categoryName(cat)) tokens.add(categoryName(cat).trim());
      if (l.type.trim()) tokens.add(l.type.trim());
    });
    setSaving(true);
    let done = 0;
    try {
      await updateProfile({ types_services_offerts: [...tokens] });
      for (const l of lines) {
        await createPrestation({
          categorie: l.categorie,
          type_prestation: l.type.trim(),
          intitule: l.intitule.trim(),
          description: l.description.trim(),
          caracteristiques: {},
          zones_intervention: [],
          mode_tarification: 'devis',
        });
        done += 1;
      }
      hapticSuccess();
      setAdded([]);
      setLine(emptyLine());
      setStep(STEP_PROFIL);
    } catch (e) {
      if (done > 0) {
        setAdded(lines.slice(done).map((l, i) => ({ ...l, key: l.key || `${Date.now()}-${i}` })));
        setLine(emptyLine());
      }
      setError(extractErrorMessage(e, 'Vos prestations n’ont pas pu être enregistrées.'));
    } finally {
      setSaving(false);
    }
  };

  const locate = async () => {
    setLocating(true);
    setError(null);
    try {
      const pos = await captureCurrentLocation();
      setCoords({ ...pos, captured_at: new Date().toISOString() });
    } catch (e) {
      setError(extractErrorMessage(e, 'Localisation impossible'));
    } finally {
      setLocating(false);
    }
  };

  const submitProfil = async () => {
    setError(null);
    setSaving(true);
    try {
      const body = {
        raison_sociale: raisonSociale.trim(),
        zones_couverture: zones.map((z) => z.trim()).filter(Boolean),
      };
      if (coords) {
        body.emplacement = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          source: coords.source,
          captured_at: coords.captured_at,
          ...(Number.isFinite(coords.accuracy) ? { accuracy: Math.round(coords.accuracy) } : {}),
        };
      }
      await updateProfile(body);
      hapticSuccess();
      showToast('Profil prestataire complété.');
      finish();
    } catch (e) {
      setError(extractErrorMessage(e, 'Le profil n’a pas pu être enregistré.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormScreen edges={['top', 'left', 'right', 'bottom']}>
      <Title>Votre activité</Title>
      <Subtitle>
        {step === STEP_PRESTATIONS
          ? 'Indiquez ce que vous proposez : les clients correspondants vous seront présentés.'
          : 'Dernière étape : votre structure et les villes où vous intervenez.'}
      </Subtitle>
      <FormStepper steps={STEPS} current={step} />
      <ErrorBanner message={error} />

      {step === STEP_PRESTATIONS ? (
        <View>
          {added.map((l, index) => (
            <View key={l.key} style={styles.addedRow}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={styles.addedText} numberOfLines={1}>
                {index + 1}. {l.intitule}
              </Text>
              <Pressable
                onPress={() => setAdded((prev) => prev.filter((x) => x.key !== l.key))}
                hitSlop={8}
                accessibilityLabel="Retirer cette prestation"
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}

          <InlineError message={categoriesError} onRetry={loadCategories} />
          <FieldLabel text="Catégorie *" style={styles.label} />
          <View style={styles.chips}>
            {categories.map((c) => (
              <Chip
                key={c.id}
                label={categoryName(c) || `#${c.id}`}
                selected={line.categorie === c.id}
                onPress={() => selectCategory(c)}
              />
            ))}
          </View>
          {lineErrors.categorie ? <Text style={styles.error}>{lineErrors.categorie}</Text> : null}

          {selectedCat ? (
            serviceTypes.length > 0 ? (
              <>
                <FieldLabel text="Service proposé *" style={styles.label} />
                <View style={styles.chips}>
                  {serviceTypes.map((t) => (
                    <Chip key={t} label={t} selected={line.type === t} onPress={() => selectType(t)} />
                  ))}
                </View>
                {lineErrors.type ? <Text style={styles.error}>{lineErrors.type}</Text> : null}
              </>
            ) : (
              <Field
                label="Service proposé *"
                value={line.type}
                onChangeText={(v) => setLineField('type', v)}
                error={lineErrors.type}
                autoCapitalize="sentences"
              />
            )
          ) : null}

          <Field
            label="Intitulé *"
            value={line.intitule}
            onChangeText={(v) => setLineField('intitule', v)}
            error={lineErrors.intitule}
            autoCapitalize="sentences"
            placeholder="Ex. Plomberie - Dépannage"
          />
          <Field
            label="Description *"
            value={line.description}
            onChangeText={(v) => setLineField('description', v)}
            error={lineErrors.description}
            multiline
            autoCapitalize="sentences"
            placeholder="Décrivez ce que vous proposez."
          />

          <Button title="Ajouter une autre prestation" variant="secondary" icon="add-outline" onPress={addLine} />
          <Button
            title="Continuer"
            icon="arrow-forward"
            loading={saving}
            disabled={!categories.length}
            onPress={submitPrestations}
          />
          <Button title="Plus tard" variant="ghost" onPress={finish} />
        </View>
      ) : (
        <View>
          <Field
            label="Raison sociale ou nom commercial"
            value={raisonSociale}
            onChangeText={setRaisonSociale}
            autoCapitalize="words"
            placeholder="Ex. SARL Transport XYZ"
          />
          <CityChipsPicker label="Villes où vous intervenez" selected={zones} onChange={setZones} />

          <View style={styles.geoBox}>
            <Text style={styles.geoTitle}>Position de votre activité (facultatif)</Text>
            <Text style={styles.geoHint}>
              Sert à vous proposer les besoins proches. Indépendante des villes cochées.
            </Text>
            {coords ? (
              <View style={styles.geoRow}>
                <Ionicons name="location" size={16} color={colors.success} />
                <Text style={styles.geoValue}>
                  {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
                </Text>
                <Pressable onPress={() => setCoords(null)} hitSlop={8}>
                  <Text style={styles.geoClear}>Effacer</Text>
                </Pressable>
              </View>
            ) : null}
            <Button
              title={coords ? 'Mettre à jour ma position' : 'Utiliser ma position'}
              variant="secondary"
              icon="locate-outline"
              loading={locating}
              onPress={locate}
            />
          </View>

          <Button title="Accéder à mon espace" icon="arrow-forward" loading={saving} onPress={submitProfil} />
          <Button title="Plus tard" variant="ghost" onPress={finish} />
        </View>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  error: { fontSize: 12, color: colors.danger, marginTop: -spacing.xs, marginBottom: spacing.sm },
  addedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.successSoft,
  },
  addedText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  geoBox: {
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  geoTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  geoHint: { fontSize: 12, color: colors.textMuted, lineHeight: 17, marginTop: 4, marginBottom: spacing.sm },
  geoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm },
  geoValue: { flex: 1, fontSize: 13, color: colors.text, fontVariant: ['tabular-nums'] },
  geoClear: { fontSize: 13, fontWeight: '700', color: colors.primary },
});
