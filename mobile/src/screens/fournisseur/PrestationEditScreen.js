import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import BesoinPrecisionsFields, { cleanPrecisions, missingRequiredPrecisions } from '../../components/BesoinPrecisionsFields';
import CityChipsPicker from '../../components/CityChipsPicker';
import FormScreen from '../../components/FormScreen';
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
  Title,
  fromDateKey,
  toDateKey,
} from '../../components/ui';
import { useToast } from '../../contexts/ToastContext';
import { colors, spacing } from '../../config/theme';
import { fetchCategories, fetchPrestation, updatePrestation } from '../../services/dataService';
import { extractErrorMessage, extractFieldErrors } from '../../services/authService';
import {
  TARIF_LABELS,
  prestationDatesPayload,
  prestationErrors,
  prestationTarifPayload,
} from '../../utils/prestationForm';

const isoToDateKey = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : toDateKey(d);
};

const STATUT_LABELS = {
  active: 'Visible par les clients',
  inactive: 'En pause',
};

const categoryName = (c) => c?.nom || c?.name || '';

export default function PrestationEditScreen({ route, navigation }) {
  const { showToast } = useToast();
  const { id } = route.params || {};
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [loadError, setLoadError] = useState(null);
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
    disponibilite_debut: '',
    disponibilite_fin: '',
    statut: 'active',
  });
  const [typeChoice, setTypeChoice] = useState('');
  const [precisions, setPrecisions] = useState({});
  const [zones, setZones] = useState([]);

  const selectedCat = categories.find((c) => c.id === form.categorie);
  const serviceTypes = selectedCat?.types_service_suggeres || [];
  const questions = selectedCat?.champs_prestation || [];

  const load = useCallback(async (isCancelled = () => false) => {
      if (!id) {
        setLoadError('Prestation introuvable.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const [cats, presta] = await Promise.all([fetchCategories(), fetchPrestation(id)]);
        if (isCancelled()) return;
        setCategories(cats);
        const catId = presta.categorie?.id ?? presta.categorie;
        const cat = cats.find((c) => c.id === catId);
        const types = cat?.types_service_suggeres || [];
        const rawType = (presta.type_prestation || '').trim();
        const generic = !rawType || rawType === categoryName(cat) || rawType.toLowerCase() === 'service';
        const type = generic ? '' : rawType;
        setTypeChoice(types.includes(type) ? type : '');
        setForm({
          categorie: catId,
          type_prestation: type,
          intitule: presta.intitule || '',
          description: presta.description || '',
          mode_tarification: presta.mode_tarification || 'devis',
          tarif_min: presta.tarif_min != null ? String(Math.round(Number(presta.tarif_min))) : '',
          tarif_max: presta.tarif_max != null ? String(Math.round(Number(presta.tarif_max))) : '',
          disponibilite_debut: isoToDateKey(presta.disponibilite_debut) || toDateKey(new Date()),
          disponibilite_fin: isoToDateKey(presta.disponibilite_fin),
          statut: presta.statut || 'active',
        });
        const carac = presta.caracteristiques;
        setPrecisions(carac && typeof carac === 'object' && !Array.isArray(carac) ? carac : {});
        setZones(Array.isArray(presta.zones_intervention) ? presta.zones_intervention.filter(Boolean) : []);
      } catch (e) {
        if (!isCancelled()) setLoadError(extractErrorMessage(e, 'Impossible de charger cette prestation.'));
      } finally {
        if (!isCancelled()) setLoading(false);
      }
  }, [id]);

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
    setForm((f) => ({ ...f, categorie: c.id, type_prestation: '' }));
    setTypeChoice('');
    setPrecisions({});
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

  const onSubmit = async () => {
    setError(null);
    const next = {
      ...prestationErrors(form, zones, { minDescription: 1, types: serviceTypes }),
      ...missingRequiredPrecisions(questions, precisions),
    };
    setFieldErrors(next);
    if (Object.keys(next).length) {
      setError(
        next.categorie ||
          next.type_prestation ||
          next.zones_intervention ||
          next.disponibilite_debut ||
          'Complétez les champs marqués en rouge.'
      );
      return;
    }
    setSaving(true);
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
      if (STATUT_LABELS[form.statut]) payload.statut = form.statut;
      await updatePrestation(id, payload);
      showToast('Prestation modifiée.');
      navigation.navigate('PrestationDetail', { id });
    } catch (e) {
      const serverFields = extractFieldErrors(e);
      setProfileMismatch(Boolean(serverFields.type_prestation));
      setFieldErrors(serverFields);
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
      <Title>Modifier la prestation</Title>
      <Subtitle>Mettez à jour votre offre de service.</Subtitle>
      <ErrorBanner message={error} />
      {profileMismatch ? (
        <Button
          title="Compléter mes types de services"
          variant="secondary"
          icon="person-circle-outline"
          onPress={() => navigation.navigate('Tabs', { screen: 'ProfilTab' })}
        />
      ) : null}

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

      <FieldLabel text="Quel service proposez-vous ? *" style={styles.label} />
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
      ) : form.type_prestation && !serviceTypes.includes(form.type_prestation) ? (
        <Text style={styles.warning}>
          Votre type actuel « {form.type_prestation} » n’est plus proposé : choisissez-en un dans la liste.
        </Text>
      ) : null}

      <Field
        label="Titre de la prestation *"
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

      {questions.length > 0 ? (
        <>
          <Text style={styles.sectionTitle}>
            Quelques précisions{questions.some((q) => q.required) ? '' : ' (facultatif)'}
          </Text>
          <BesoinPrecisionsFields
            fields={questions}
            values={precisions}
            errors={fieldErrors}
            onChange={setPrecision}
          />
        </>
      ) : null}

      <CityChipsPicker label="Dans quelles villes intervenez-vous ? *" selected={zones} onChange={setZones} />
      {fieldErrors.zones_intervention ? <Text style={styles.error}>{fieldErrors.zones_intervention}</Text> : null}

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
            label="Prix à partir de (FCFA)"
            value={form.tarif_min}
            onChangeText={(v) => set('tarif_min', v.replace(/[^0-9]/g, ''))}
            error={fieldErrors.tarif_min}
            keyboardType="numeric"
          />
          <Field
            label="Jusqu’à (FCFA)"
            value={form.tarif_max}
            onChangeText={(v) => set('tarif_max', v.replace(/[^0-9]/g, ''))}
            error={fieldErrors.tarif_max}
            keyboardType="numeric"
          />
        </>
      ) : null}

      {STATUT_LABELS[form.statut] ? (
        <>
          <Text style={styles.label}>Visibilité</Text>
          <View style={styles.chips}>
            {Object.entries(STATUT_LABELS).map(([value, label]) => (
              <Chip key={value} label={label} selected={form.statut === value} onPress={() => set('statut', value)} />
            ))}
          </View>
        </>
      ) : null}

      <Button title="Enregistrer" onPress={onSubmit} loading={saving} icon="save-outline" />
      <Button title="Annuler" variant="ghost" onPress={() => navigation.goBack()} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginTop: spacing.sm, marginBottom: spacing.xs },
  error: { fontSize: 12, color: colors.danger, marginTop: -spacing.xs, marginBottom: spacing.sm },
  warning: { fontSize: 12, color: colors.warning, marginTop: -spacing.xs, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  errorScreen: { padding: spacing.lg },
});
