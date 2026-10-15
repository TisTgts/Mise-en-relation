import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import BesoinPrecisionsFields, { cleanPrecisions, missingRequiredPrecisions } from '../../components/BesoinPrecisionsFields';
import FormScreen from '../../components/FormScreen';
import FormStepper from '../../components/FormStepper';
import CityChipsPicker from '../../components/CityChipsPicker';
import {
  Button,
  Chip,
  DateField,
  ErrorBanner,
  Field,
  FieldLabel,
  InlineError,
  Subtitle,
  Title,
  fromDateKey,
  toDateKey,
} from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { colors, radii, spacing } from '../../config/theme';
import { createPrestation, fetchCategories } from '../../services/dataService';
import { extractErrorMessage, extractFieldErrors } from '../../services/authService';
import { hapticLight } from '../../utils/haptics';
import {
  TARIF_LABELS,
  prestationDatesPayload,
  prestationErrors,
  prestationTarifPayload,
} from '../../utils/prestationForm';

const STEPS = ['Service', 'Offre', 'Où et quand', 'Prix'];
const STEP_OFFRE = 1;
const STEP_ZONES = 2;
const STEP_PRIX = 3;
const FIELD_STEP = {
  categorie: 0,
  type_prestation: 0,
  intitule: STEP_OFFRE,
  description: STEP_OFFRE,
  caracteristiques: STEP_OFFRE,
  zones_intervention: STEP_ZONES,
  disponibilite_debut: STEP_ZONES,
  disponibilite_fin: STEP_ZONES,
  mode_tarification: STEP_PRIX,
  tarif_min: STEP_PRIX,
  tarif_max: STEP_PRIX,
};
const STEP_FIELDS = [
  ['categorie', 'type_prestation'],
  ['intitule', 'description'],
  ['zones_intervention', 'disponibilite_debut', 'disponibilite_fin'],
  ['tarif_min', 'tarif_max'],
];
const categoryName = (c) => c?.nom || c?.name || '';

const formatDayLabel = (key) => fromDateKey(key)?.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) || '';

export default function PrestationCreateScreen({ navigation }) {
  const { showToast } = useToast();
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [profileMismatch, setProfileMismatch] = useState(false);
  const [form, setForm] = useState({
    categorie: null,
    type_prestation: '',
    intitule: '',
    description: '',
    mode_tarification: 'devis',
    tarif_min: '',
    tarif_max: '',
    disponibilite_debut: toDateKey(new Date()),
    disponibilite_fin: '',
  });
  const [categoriesError, setCategoriesError] = useState(null);
  const [typeChoice, setTypeChoice] = useState('');
  const [precisions, setPrecisions] = useState({});
  const [zones, setZones] = useState([]);

  const selectedCat = categories.find((c) => c.id === form.categorie);
  const serviceTypes = selectedCat?.types_service_suggeres || [];
  const questions = selectedCat?.champs_prestation || [];

  const loadCategories = useCallback(() => {
    setCategoriesError(null);
    fetchCategories()
      .then(setCategories)
      .catch((e) => setCategoriesError(extractErrorMessage(e, 'Impossible de charger les catégories.')));
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (fieldErrors[k]) setFieldErrors((prev) => ({ ...prev, [k]: null }));
  };

  const selectCategory = (c) => {
    if (c.id === form.categorie) return;
    setForm((f) => ({ ...f, categorie: c.id, type_prestation: '' }));
    setTypeChoice('');
    setPrecisions({});
    setFieldErrors({});
    setProfileMismatch(false);
  };

  const selectType = (t) => {
    const next = typeChoice === t ? '' : t;
    setTypeChoice(next);
    set('type_prestation', next);
  };

  const setPrecision = (key, value) => {
    setPrecisions((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: null }));
  };

  const errorsForStep = (s) => {
    const all = prestationErrors(form, zones, { types: serviceTypes });
    if (s === 0 && all.categorie) return { categorie: all.categorie };
    const errors = Object.fromEntries(STEP_FIELDS[s].filter((k) => all[k]).map((k) => [k, all[k]]));
    if (s === STEP_OFFRE) Object.assign(errors, missingRequiredPrecisions(questions, precisions));
    return errors;
  };

  const validateStep = (s = step) => {
    setError(null);
    const next = errorsForStep(s);
    setFieldErrors(next);
    if (Object.keys(next).length > 0) {
      setError(
        next.categorie ||
          next.type_prestation ||
          next.zones_intervention ||
          next.disponibilite_debut ||
          'Complétez les champs marqués en rouge.'
      );
      return false;
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep()) return;
    hapticLight();
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goBack = () => {
    hapticLight();
    if (step === 0) {
      navigation.goBack();
      return;
    }
    setError(null);
    setFieldErrors({});
    setStep((s) => s - 1);
  };

  const onSubmit = async () => {
    for (let s = 0; s < STEPS.length; s += 1) {
      if (Object.keys(errorsForStep(s)).length > 0) {
        setStep(s);
        validateStep(s);
        return;
      }
    }
    setLoading(true);
    try {
      const payload = {
        categorie: form.categorie,
        intitule: form.intitule.trim(),
        description: form.description.trim(),
        type_prestation: form.type_prestation.trim(),
        caracteristiques: cleanPrecisions(precisions),
        zones_intervention: zones.map((z) => z.trim()).filter(Boolean),
        ...prestationDatesPayload(form),
        ...prestationTarifPayload(form),
      };
      const created = await createPrestation(payload);
      showToast('Prestation publiée : elle sera proposée aux clients correspondants.');
      if (created?.id) navigation.replace('PrestationDetail', { id: created.id });
      else navigation.goBack();
    } catch (e) {
      const serverFields = extractFieldErrors(e);
      setProfileMismatch(Boolean(serverFields.type_prestation));
      const firstField = Object.keys(serverFields)[0];
      if (firstField && FIELD_STEP[firstField] != null) {
        setStep(FIELD_STEP[firstField]);
        setFieldErrors(serverFields);
      }
      setError(extractErrorMessage(e, "La prestation n'a pas pu être publiée. Vérifiez les étapes puis réessayez."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormScreen>
      <Title>Nouvelle prestation</Title>
      <Subtitle>Présentez votre offre en 4 étapes.</Subtitle>
      <FormStepper steps={STEPS} current={step} onStepPress={setStep} />
      <ErrorBanner message={error} />
      {profileMismatch ? (
        <Button
          title="Compléter mes types de services"
          variant="secondary"
          icon="person-circle-outline"
          onPress={() => navigation.navigate('Tabs', { screen: 'ProfilTab' })}
        />
      ) : null}

      {step === 0 ? (
        <View>
          <InlineError message={categoriesError} onRetry={loadCategories} />
          <FieldLabel text="Dans quelle catégorie proposez-vous ? *" style={styles.label} />
          <View style={styles.chips}>
            {categories.map((c) => (
              <Chip
                key={c.id}
                label={categoryName(c) || `#${c.id}`}
                selected={form.categorie === c.id}
                onPress={() => selectCategory(c)}
              />
            ))}
          </View>
          {selectedCat ? (
            <>
              <FieldLabel text="Quel service proposez-vous ? *" style={styles.label} />
              <Text style={styles.help}>
                Ce sont les mêmes types que ceux choisis par les clients : c’est ce qui permet de vous proposer leurs besoins.
              </Text>
              <View style={styles.chips}>
                {serviceTypes.map((t) => (
                  <Chip key={t} label={t} selected={typeChoice === t} onPress={() => selectType(t)} />
                ))}
              </View>
              {serviceTypes.length === 0 ? (
                <Field
                  label="Précisez votre service *"
                  value={form.type_prestation}
                  onChangeText={(v) => set('type_prestation', v)}
                  error={fieldErrors.type_prestation}
                  autoCapitalize="sentences"
                  placeholder="Ex. Réparation de climatiseurs"
                />
              ) : fieldErrors.type_prestation ? (
                <Text style={styles.error}>{fieldErrors.type_prestation}</Text>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}

      {step === STEP_OFFRE ? (
        <View>
          <Field
            label="Titre de la prestation *"
            value={form.intitule}
            onChangeText={(v) => set('intitule', v)}
            error={fieldErrors.intitule}
            autoCapitalize="sentences"
            placeholder="Ex. Réparation de climatiseurs à domicile"
          />
          <Field
            label="Description *"
            value={form.description}
            onChangeText={(v) => set('description', v)}
            error={fieldErrors.description}
            multiline
            autoCapitalize="sentences"
            placeholder="Ce que vous faites, ce qui est compris dans le prix, vos délais…"
          />
          {questions.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>
                Quelques précisions{questions.some((q) => q.required) ? '' : ' (facultatif)'}
              </Text>
              <Text style={styles.help}>
                Les clients choisissent plus facilement un prestataire qui donne ces détails.
              </Text>
              <BesoinPrecisionsFields
                fields={questions}
                values={precisions}
                errors={fieldErrors}
                onChange={setPrecision}
              />
            </>
          ) : null}
        </View>
      ) : null}

      {step === STEP_ZONES ? (
        <View>
          <CityChipsPicker label="Dans quelles villes intervenez-vous ? *" selected={zones} onChange={setZones} />
          {fieldErrors.zones_intervention ? (
            <Text style={styles.error}>{fieldErrors.zones_intervention}</Text>
          ) : null}
          <DateField
            label="Disponible à partir du *"
            value={form.disponibilite_debut}
            onChange={(v) => set('disponibilite_debut', v)}
            error={fieldErrors.disponibilite_debut}
          />
          <DateField
            label="Jusqu’au (facultatif)"
            value={form.disponibilite_fin}
            onChange={(v) => set('disponibilite_fin', v)}
            error={fieldErrors.disponibilite_fin}
            minimumDate={fromDateKey(form.disponibilite_debut) || undefined}
            placeholder="Sans limite"
            clearLabel="Retirer la date de fin"
          />
          <Text style={styles.help}>
            Sans date de fin, votre prestation reste proposée aux clients. Vous pourrez la mettre en pause à tout moment.
          </Text>
        </View>
      ) : null}

      {step === STEP_PRIX ? (
        <View>
          <Text style={styles.label}>Comment fixez-vous votre prix ?</Text>
          <View style={styles.chips}>
            {Object.entries(TARIF_LABELS).map(([value, label]) => (
              <Chip
                key={value}
                label={label}
                selected={form.mode_tarification === value}
                onPress={() => set('mode_tarification', value)}
              />
            ))}
          </View>
          {form.mode_tarification !== 'devis' ? (
            <>
              <Field
                label={form.mode_tarification === 'horaire' ? 'Prix par heure à partir de (FCFA)' : 'Prix à partir de (FCFA)'}
                value={String(form.tarif_min)}
                onChangeText={(v) => set('tarif_min', v.replace(/[^0-9]/g, ''))}
                error={fieldErrors.tarif_min}
                keyboardType="numeric"
                placeholder="Ex. 15000"
              />
              <Field
                label="Jusqu’à (FCFA)"
                value={String(form.tarif_max)}
                onChangeText={(v) => set('tarif_max', v.replace(/[^0-9]/g, ''))}
                error={fieldErrors.tarif_max}
                keyboardType="numeric"
                placeholder="Ex. 50000"
              />
              <Text style={styles.help}>Indiquez au moins un des deux prix. Une fourchette rassure le client.</Text>
            </>
          ) : (
            <View style={styles.hintCard}>
              <Text style={styles.hintText}>
                Pas besoin d’indiquer de prix : vous enverrez un devis à chaque client intéressé.
              </Text>
            </View>
          )}

          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Récapitulatif</Text>
            <Text style={styles.summaryLine}>
              {form.type_prestation || categoryName(selectedCat) || '—'} · {form.intitule || 'Sans titre'}
            </Text>
            <Text style={styles.summaryLine}>
              {TARIF_LABELS[form.mode_tarification]}
              {zones.length ? ` · ${zones.join(', ')}` : ''}
            </Text>
            <Text style={styles.summaryLine}>
              {formatDayLabel(form.disponibilite_debut)
                ? `Disponible dès le ${formatDayLabel(form.disponibilite_debut)}`
                : 'Date de début à choisir'}
              {form.disponibilite_fin ? ` jusqu’au ${formatDayLabel(form.disponibilite_fin)}` : ', sans limite'}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.nav}>
        {step < STEPS.length - 1 ? (
          <Button title="Continuer" onPress={goNext} icon="arrow-forward" />
        ) : (
          <Button title="Publier la prestation" onPress={onSubmit} loading={loading} icon="cloud-upload-outline" />
        )}
        <Button title={step === 0 ? 'Annuler' : 'Retour'} variant="ghost" onPress={goBack} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: spacing.sm, marginBottom: 2 },
  help: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm, lineHeight: 17 },
  error: { fontSize: 12, color: colors.danger, marginTop: -spacing.xs, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  hintCard: {
    backgroundColor: colors.primaryMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  hintText: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  summary: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  summaryTitle: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 6 },
  summaryLine: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  nav: { marginTop: spacing.md },
});
