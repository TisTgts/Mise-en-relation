import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import BesoinPrecisionsFields, {
  cleanPrecisions,
  missingRequiredPrecisions,
} from '../../components/BesoinPrecisionsFields';
import FormScreen from '../../components/FormScreen';
import LocationPicker from '../../components/LocationPicker';
import {
  Button,
  Chip,
  DateField,
  ErrorBanner,
  Field,
  FieldLabel,
  InlineError,
  LoadingBlock,
  Screen,
  Subtitle,
  TimeField,
  Title,
  fromDateKey,
  toDateKey,
} from '../../components/ui';
import FlexibleToggle from '../../components/FlexibleToggle';
import { useToast } from '../../contexts/ToastContext';
import { colors, spacing } from '../../config/theme';
import { fetchBesoin, fetchCategories, updateBesoin } from '../../services/dataService';
import { extractErrorMessage, extractFieldErrors } from '../../services/authService';
import { parseLieuIntervention } from '../../utils/location';
import { besoinDatesOrderError, besoinDatesPayload, isoToTime } from '../../utils/besoinForm';

const OTHER = '__autre__';
const URGENCE_LABELS = {
  basse: 'Basse',
  normale: 'Normale',
  haute: 'Haute',
  urgente: 'Urgente',
};

const categoryName = (c) => c?.nom || c?.name || '';

const isoToDateKey = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : toDateKey(d);
};

export default function BesoinEditScreen({ route, navigation }) {
  const { showToast } = useToast();
  const { id } = route.params || {};
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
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
  const [location, setLocation] = useState({ ville: '', quartier: '', adresse: '', label: '' });
  const [exigences, setExigences] = useState({});
  const [initialCategorie, setInitialCategorie] = useState(null);
  const [exigencesTouched, setExigencesTouched] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const selectedCat = categories.find((c) => c.id === form.categorie);
  const specificFields = selectedCat?.champs_specifiques || [];
  const serviceTypes = selectedCat?.types_service_suggeres || [];

  const load = useCallback(
    async (isCancelled = () => false) => {
      if (!id) {
        setLoadError('Besoin introuvable.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const [cats, besoin] = await Promise.all([fetchCategories(), fetchBesoin(id)]);
        if (isCancelled()) return;
        setCategories(cats);
        const catId = besoin.categorie?.id ?? besoin.categorie;
        const cat = cats.find((c) => c.id === catId);
        const types = cat?.types_service_suggeres || [];
        const rawType = (besoin.type_service || '').trim();
        const generic = !rawType || rawType === categoryName(cat) || rawType.toLowerCase() === 'service';
        const type = generic ? '' : rawType;
        setTypeChoice(!type ? '' : types.includes(type) ? type : OTHER);
        setForm({
          categorie: catId,
          intitule: besoin.intitule || '',
          description: besoin.description || '',
          lieu_intervention: besoin.lieu_intervention || '',
          urgence: besoin.urgence || 'normale',
          mode_budget: besoin.mode_budget || 'sur_devis',
          budget: besoin.budget != null ? String(Math.round(Number(besoin.budget))) : '',
          type_service: type,
          date_souhaitee: isoToDateKey(besoin.date_souhaitee),
          date_limite: isoToDateKey(besoin.date_limite),
          heure_souhaitee: isoToTime(besoin.date_souhaitee, 'souhaitee'),
          heure_limite: isoToTime(besoin.date_limite, 'limite'),
          flexible: !!besoin.flexible,
        });
        setInitialCategorie(catId);
        setExigences(besoin.exigences && typeof besoin.exigences === 'object' ? besoin.exigences : {});
        const parsed = parseLieuIntervention(besoin.lieu_intervention || '');
        setLocation({ ...parsed, label: besoin.lieu_intervention || '' });
      } catch (e) {
        if (!isCancelled()) setLoadError(extractErrorMessage(e, 'Impossible de charger ce besoin.'));
      } finally {
        if (!isCancelled()) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    let cancelled = false;
    load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  const set = (k, v) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    if (fieldErrors[k]) setFieldErrors((prev) => ({ ...prev, [k]: null }));
  };

  const selectCategory = (c) => {
    if (c.id === form.categorie) return;
    setForm((f) => ({ ...f, categorie: c.id, type_service: '' }));
    setTypeChoice('');
    setExigences({});
    setExigencesTouched(true);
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
    setExigencesTouched(true);
    if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: null }));
  };

  const validate = (sendExigences) => {
    const next = {};
    if (!form.categorie) next.categorie = 'La catégorie est obligatoire.';
    if (!form.type_service.trim()) next.type_service = 'Choisissez le type de service dont vous avez besoin.';
    if (!form.intitule.trim()) next.intitule = "L'intitulé est obligatoire.";
    if (!form.description.trim()) next.description = 'La description est obligatoire.';
    if (!location.ville?.trim()) next.lieu = 'Choisissez une ville d’intervention.';
    Object.assign(next, besoinDatesOrderError(form));
    if (form.mode_budget === 'budget_fixe' && !(Number(form.budget) > 0)) {
      next.budget = 'Indiquez un montant supérieur à 0 ou choisissez « Sur devis ».';
    }
    if (sendExigences) Object.assign(next, missingRequiredPrecisions(specificFields, exigences));
    return next;
  };

  const onSubmit = async () => {
    setError(null);
    const sendExigences = exigencesTouched || form.categorie !== initialCategorie;
    const next = validate(sendExigences);
    setFieldErrors(next);
    if (Object.keys(next).length > 0) {
      setError(next.type_service || next.lieu || next.date_limite || 'Complétez les champs marqués en rouge.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        categorie: form.categorie,
        intitule: form.intitule.trim(),
        description: form.description.trim(),
        type_service: form.type_service.trim(),
        lieu_intervention: location.label?.trim() || form.lieu_intervention.trim() || 'À préciser',
        urgence: form.urgence,
        mode_budget: form.mode_budget,
        flexible: form.mode_budget === 'budget_fixe' && form.flexible,
        ...besoinDatesPayload(form),
      };
      if (sendExigences) payload.exigences = cleanPrecisions(exigences);
      if (form.mode_budget === 'budget_fixe') payload.budget = Number(form.budget);
      await updateBesoin(id, payload);
      showToast('Besoin modifié.');
      navigation.navigate('BesoinDetail', { id });
    } catch (e) {
      setFieldErrors(extractFieldErrors(e));
      setError(extractErrorMessage(e, "Les modifications n'ont pas pu être enregistrées. Réessayez."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <LoadingBlock />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen style={styles.errorScreen}>
        <InlineError message={loadError} onRetry={id ? () => load() : undefined} />
        <Button title="Retour" variant="ghost" onPress={() => navigation.goBack()} />
      </Screen>
    );
  }

  return (
    <FormScreen>
      <Title>Modifier le besoin</Title>
      <Subtitle>Mettez à jour les informations de votre demande.</Subtitle>
      <ErrorBanner message={error} />

      <FieldLabel text="Catégorie *" style={styles.label} />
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

      {specificFields.length > 0 ? (
        <View style={styles.precisions}>
          <Text style={styles.sectionTitle}>Précisions</Text>
          <BesoinPrecisionsFields
            fields={specificFields}
            values={exigences}
            errors={fieldErrors}
            onChange={setExigence}
          />
        </View>
      ) : null}

      <Field
        label="Intitulé *"
        value={form.intitule}
        onChangeText={(v) => set('intitule', v)}
        error={fieldErrors.intitule}
        autoCapitalize="sentences"
      />
      <Field
        label="Description *"
        value={form.description}
        onChangeText={(v) => set('description', v)}
        error={fieldErrors.description}
        multiline
        autoCapitalize="sentences"
      />
      <LocationPicker
        value={location}
        onChange={(next) => {
          setLocation(next);
          set('lieu_intervention', next.label || '');
          if (fieldErrors.lieu) setFieldErrors((p) => ({ ...p, lieu: null }));
        }}
      />
      {fieldErrors.lieu ? <Text style={styles.error}>{fieldErrors.lieu}</Text> : null}

      <Text style={styles.label}>Urgence</Text>
      <View style={styles.chips}>
        {Object.entries(URGENCE_LABELS).map(([value, label]) => (
          <Chip key={value} label={label} selected={form.urgence === value} onPress={() => set('urgence', value)} />
        ))}
      </View>

      <DateField
        label="Pour quand ?"
        value={form.date_souhaitee}
        onChange={(v) => set('date_souhaitee', v)}
        error={fieldErrors.date_souhaitee}
        placeholder="Pas de date"
        clearLabel="Retirer la date souhaitée"
      />
      {form.date_souhaitee ? (
        <TimeField label="À partir de" value={form.heure_souhaitee} onChange={(v) => set('heure_souhaitee', v)} />
      ) : null}
      <DateField
        label="Au plus tard le"
        value={form.date_limite}
        onChange={(v) => set('date_limite', v)}
        error={fieldErrors.date_limite}
        minimumDate={fromDateKey(form.date_souhaitee) || undefined}
        placeholder="Pas de date limite"
        clearLabel="Retirer la date limite"
      />
      {form.date_limite ? (
        <TimeField label="Avant" value={form.heure_limite} onChange={(v) => set('heure_limite', v)} />
      ) : null}

      <Text style={styles.label}>Budget</Text>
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
        />
      ) : null}
      {form.mode_budget === 'budget_fixe' ? (
        <FlexibleToggle value={form.flexible} onChange={(v) => set('flexible', v)} />
      ) : null}

      <Button title="Enregistrer" onPress={onSubmit} loading={saving} icon="save-outline" />
      <Button title="Annuler" variant="ghost" onPress={() => navigation.goBack()} />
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  precisions: { marginBottom: spacing.sm },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: spacing.sm,
  },
  error: { fontSize: 12, color: colors.danger, marginTop: -spacing.xs, marginBottom: spacing.sm },
  errorScreen: { padding: spacing.lg },
});
