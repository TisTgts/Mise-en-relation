import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import BesoinPrecisionsFields, {
  cleanPrecisions,
  missingRequiredPrecisions,
} from '../../components/BesoinPrecisionsFields';
import FormScreen from '../../components/FormScreen';
import FormStepper from '../../components/FormStepper';
import LocationPicker from '../../components/LocationPicker';
import {
  Button,
  Chip,
  DateField,
  ErrorBanner,
  Field,
  FieldLabel,
  InlineError,
  Subtitle,
  TimeField,
  Title,
  fromDateKey,
} from '../../components/ui';
import FlexibleToggle from '../../components/FlexibleToggle';
import { useToast } from '../../contexts/ToastContext';
import { colors, radii, spacing } from '../../config/theme';
import { createBesoin, fetchCategories } from '../../services/dataService';
import { extractErrorMessage, extractFieldErrors } from '../../services/authService';
import { hapticLight } from '../../utils/haptics';
import { besoinDatesErrors, besoinDatesPayload } from '../../utils/besoinForm';

const STEPS = ['Catégorie', 'Précisions', 'Détails', 'Budget'];
const STEP_PRECISIONS = 1;
const STEP_DETAILS = 2;
const STEP_BUDGET = 3;
const FIELD_STEP = {
  categorie: 0,
  type_service: 0,
  exigences: STEP_PRECISIONS,
  intitule: STEP_DETAILS,
  description: STEP_DETAILS,
  lieu_intervention: STEP_DETAILS,
  urgence: STEP_DETAILS,
  date_souhaitee: STEP_DETAILS,
  date_limite: STEP_DETAILS,
  budget: STEP_BUDGET,
  mode_budget: STEP_BUDGET,
};
const URGENCE_LABELS = {
  basse: 'Basse',
  normale: 'Normale',
  haute: 'Haute',
  urgente: 'Urgente',
};

const OTHER = '__autre__';

const categoryName = (c) => c?.nom || c?.name || '';

const formatDayLabel = (key) => fromDateKey(key)?.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) || '';

export default function BesoinCreateScreen({ navigation }) {
  const { showToast } = useToast();
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [form, setForm] = useState({
    categorie: null,
    intitule: '',
    description: '',
    lieu_intervention: '',
    urgence: 'normale',
    mode_budget: 'sur_devis',
    budget: '',
    type_service: '',
    date_souhaitee: '',
    date_limite: '',
    heure_souhaitee: '',
    heure_limite: '',
    flexible: false,
  });
  const [typeChoice, setTypeChoice] = useState('');
  const [categoriesError, setCategoriesError] = useState(null);
  const [exigences, setExigences] = useState({});
  const [location, setLocation] = useState({ ville: '', quartier: '', adresse: '', label: '' });

  const [today] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const selectedCat = categories.find((c) => c.id === form.categorie);
  const specificFields = selectedCat?.champs_specifiques || [];
  const serviceTypes = selectedCat?.types_service_suggeres || [];

  const loadCategories = useCallback(() => {
    setCategoriesError(null);
    fetchCategories()
      .then((list) => {
        setCategories(list);
        if (list[0]) {
          setForm((f) => (f.categorie ? f : { ...f, categorie: list[0].id, type_service: '' }));
        }
      })
      .catch((e) => setCategoriesError(extractErrorMessage(e, 'Impossible de charger les catégories.')));
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const set = (k, v) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    if (fieldErrors[k]) setFieldErrors((prev) => ({ ...prev, [k]: null }));
  };

  const selectCategory = (c) => {
    if (c.id === form.categorie) return;
    setForm((f) => ({ ...f, categorie: c.id, type_service: '' }));
    setTypeChoice('');
    setExigences({});
    setFieldErrors({});
  };

  const selectType = (t) => {
    const next = typeChoice === t ? '' : t;
    setTypeChoice(next);
    set('type_service', next === OTHER ? '' : next);
  };

  const setExigence = (key, value) => {
    setExigences((prev) => {
      const next = { ...prev };
      if (value == null || value === '') delete next[key];
      else next[key] = value;
      return next;
    });
    if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: null }));
  };

  const errorsForStep = (s) => {
    let next = {};
    if (s === 0) {
      if (!form.categorie) next.categorie = 'Choisissez une catégorie.';
      else if (!form.type_service.trim()) next.type_service = 'Choisissez le type de service dont vous avez besoin.';
    }
    if (s === STEP_PRECISIONS) next = missingRequiredPrecisions(specificFields, exigences);
    if (s === STEP_DETAILS) {
      if (!form.intitule.trim()) next.intitule = 'L’intitulé est requis';
      if (!form.description.trim() || form.description.trim().length < 10) {
        next.description = 'Au moins 10 caractères';
      }
      if (!location.ville?.trim()) next.lieu = 'Choisissez une ville d’intervention';
      Object.assign(next, besoinDatesErrors(form));
    }
    if (s === STEP_BUDGET && form.mode_budget === 'budget_fixe' && !(Number(form.budget) > 0)) {
      next.budget = 'Indiquez un montant supérieur à 0 ou choisissez « Sur devis »';
    }
    return next;
  };

  const validateStep = (s = step) => {
    setError(null);
    const next = errorsForStep(s);
    setFieldErrors(next);
    if (Object.keys(next).length > 0) {
      setError(
        next.categorie ||
          next.type_service ||
          next.lieu ||
          next.date_souhaitee ||
          next.date_limite ||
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
        type_service: form.type_service.trim(),
        exigences: cleanPrecisions(exigences),
        lieu_intervention: location.label?.trim() || form.lieu_intervention.trim() || 'À préciser',
        urgence: form.urgence,
        mode_budget: form.mode_budget,
        flexible: form.mode_budget === 'budget_fixe' && form.flexible,
        ...besoinDatesPayload(form),
      };
      if (form.mode_budget === 'budget_fixe') {
        payload.budget = Number(form.budget);
      }
      const created = await createBesoin(payload);
      showToast('Besoin publié. Lancez le matching.');
      if (created?.id) navigation.replace('BesoinDetail', { id: created.id });
      else navigation.goBack();
    } catch (e) {
      const serverFields = extractFieldErrors(e);
      const firstField = Object.keys(serverFields)[0];
      if (firstField && FIELD_STEP[firstField] != null) {
        setStep(FIELD_STEP[firstField]);
        setFieldErrors(serverFields);
      }
      setError(extractErrorMessage(e, "Le besoin n'a pas pu être publié. Vérifiez les étapes puis réessayez."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormScreen>
      <Title>Nouveau besoin</Title>
      <Subtitle>Quelques étapes pour un matching plus pertinent.</Subtitle>
      <FormStepper steps={STEPS} current={step} onStepPress={setStep} />
      <ErrorBanner message={error} />

      {step === 0 ? (
        <View>
          <InlineError message={categoriesError} onRetry={loadCategories} />
          <FieldLabel text="Quelle catégorie correspond à votre besoin ? *" style={styles.label} />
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
              <FieldLabel text="Quel service vous faut-il ? *" style={styles.label} />
              <View style={styles.chips}>
                {serviceTypes.map((t) => (
                  <Chip key={t} label={t} selected={typeChoice === t} onPress={() => selectType(t)} />
                ))}
                <Chip
                  label="Autre"
                  selected={typeChoice === OTHER || serviceTypes.length === 0}
                  onPress={() => selectType(OTHER)}
                />
              </View>
              {typeChoice === OTHER || serviceTypes.length === 0 ? (
                <Field
                  label="Précisez le service *"
                  value={form.type_service}
                  onChangeText={(v) => set('type_service', v)}
                  error={fieldErrors.type_service}
                  autoCapitalize="sentences"
                  placeholder="Ex. Réparation de climatiseur"
                />
              ) : fieldErrors.type_service ? (
                <Text style={styles.error}>{fieldErrors.type_service}</Text>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}

      {step === STEP_PRECISIONS ? (
        <View>
          {specificFields.length === 0 ? (
            <View style={styles.hintCard}>
              <Text style={styles.hintText}>
                Pas de question particulière pour cette catégorie. Passez à l’étape suivante.
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.intro}>
                Ces réponses aident les prestataires à comprendre votre besoin et à vous faire un prix juste.
              </Text>
              <BesoinPrecisionsFields
                fields={specificFields}
                values={exigences}
                errors={fieldErrors}
                onChange={setExigence}
              />
            </>
          )}
        </View>
      ) : null}

      {step === STEP_DETAILS ? (
        <View>
          <Field
            label="Intitulé *"
            value={form.intitule}
            onChangeText={(v) => set('intitule', v)}
            error={fieldErrors.intitule}
            autoCapitalize="sentences"
            placeholder="Ex. Réparation climatisation bureau"
          />
          <Field
            label="Description *"
            value={form.description}
            onChangeText={(v) => set('description', v)}
            error={fieldErrors.description}
            multiline
            autoCapitalize="sentences"
            placeholder="Décrivez le contexte, les contraintes, le délai souhaité…"
          />
          <LocationPicker
            value={location}
            onChange={(next) => {
              setLocation(next);
              set('lieu_intervention', next.label || '');
              if (fieldErrors.lieu) setFieldErrors((p) => ({ ...p, lieu: null }));
            }}
          />
          <Text style={styles.label}>Urgence</Text>
          <View style={styles.chips}>
            {Object.entries(URGENCE_LABELS).map(([value, label]) => (
              <Chip
                key={value}
                label={label}
                selected={form.urgence === value}
                onPress={() => set('urgence', value)}
              />
            ))}
          </View>
          <DateField
            label="Pour quand ? *"
            value={form.date_souhaitee}
            onChange={(v) => set('date_souhaitee', v)}
            error={fieldErrors.date_souhaitee}
            minimumDate={today}
          />
          <TimeField
            label="À partir de"
            value={form.heure_souhaitee}
            onChange={(v) => set('heure_souhaitee', v)}
          />
          <DateField
            label="Au plus tard le *"
            value={form.date_limite}
            onChange={(v) => set('date_limite', v)}
            error={fieldErrors.date_limite}
            minimumDate={fromDateKey(form.date_souhaitee) || today}
          />
          <TimeField
            label="Avant"
            value={form.heure_limite}
            onChange={(v) => set('heure_limite', v)}
          />
        </View>
      ) : null}

      {step === STEP_BUDGET ? (
        <View>
          <Text style={styles.label}>Comment souhaitez-vous budgéter ?</Text>
          <View style={styles.chips}>
            <Chip
              label="Sur devis"
              selected={form.mode_budget === 'sur_devis'}
              onPress={() => set('mode_budget', 'sur_devis')}
            />
            <Chip
              label="Budget fixe"
              selected={form.mode_budget === 'budget_fixe'}
              onPress={() => set('mode_budget', 'budget_fixe')}
            />
          </View>
          {form.mode_budget === 'budget_fixe' ? (
            <Field
              label="Montant (FCFA) *"
              value={form.budget}
              onChangeText={(v) => set('budget', v.replace(/[^0-9]/g, ''))}
              error={fieldErrors.budget}
              keyboardType="numeric"
              placeholder="Ex. 150000"
            />
          ) : null}
          {form.mode_budget === 'budget_fixe' ? (
            <FlexibleToggle value={form.flexible} onChange={(v) => set('flexible', v)} />
          ) : (
            <View style={styles.hintCard}>
              <Text style={styles.hintText}>
                Les fournisseurs vous proposeront un devis adapté.
              </Text>
            </View>
          )}

          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Récapitulatif</Text>
            <Text style={styles.summaryLine}>
              {form.type_service || categoryName(selectedCat) || '-'} · {form.intitule || 'Sans titre'}
            </Text>
            <Text style={styles.summaryLine} numberOfLines={2}>
              {form.lieu_intervention || 'Lieu à préciser'} · Urgence {URGENCE_LABELS[form.urgence]}
            </Text>
            {form.date_souhaitee ? (
              <Text style={styles.summaryLine}>
                Pour le {formatDayLabel(form.date_souhaitee)}
                {form.heure_souhaitee ? ` dès ${form.heure_souhaitee.replace(':', ' h ')}` : ''}
                {form.date_limite ? `, au plus tard le ${formatDayLabel(form.date_limite)}` : ''}
                {form.date_limite && form.heure_limite ? ` avant ${form.heure_limite.replace(':', ' h ')}` : ''}
              </Text>
            ) : null}
            {specificFields
              .filter((f) => exigences[f.key])
              .map((f) => (
                <Text key={f.key} style={styles.summaryLine} numberOfLines={2}>
                  {f.label} : {exigences[f.key]}
                </Text>
              ))}
          </View>
        </View>
      ) : null}

      <View style={styles.nav}>
        {step < STEPS.length - 1 ? (
          <Button title="Continuer" onPress={goNext} icon="arrow-forward" />
        ) : (
          <Button
            title="Publier le besoin"
            onPress={onSubmit}
            loading={loading}
            icon="cloud-upload-outline"
          />
        )}
        <Button
          title={step === 0 ? 'Annuler' : 'Retour'}
          variant="ghost"
          onPress={goBack}
        />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  intro: { fontSize: 13, color: colors.textMuted, lineHeight: 18, marginBottom: spacing.md },
  error: { fontSize: 12, color: colors.danger, marginTop: -spacing.xs, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  hintCard: {
    backgroundColor: colors.primaryMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  hintTitle: { fontSize: 15, fontWeight: '700', color: colors.primaryDark, marginBottom: 4 },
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
