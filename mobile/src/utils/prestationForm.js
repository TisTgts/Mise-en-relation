// Mêmes règles et messages que frontend/src/utils/prestationForm.js.

export const TARIF_LABELS = {
  devis: 'Sur devis',
  forfait: 'Prix par travail',
  horaire: "À l'heure",
};

const toNumber = (v) => (v === '' || v == null ? null : Number(v));

/** Erreurs par champ, regroupées par étape du formulaire de création. */
export function prestationErrors(form, zones, { minDescription = 20, types = [] } = {}) {
  const errors = {};
  const type = String(form.type_prestation || '').trim();
  if (!form.categorie) errors.categorie = 'Choisissez la catégorie de votre service.';
  if (!type || (types.length && !types.includes(type))) {
    errors.type_prestation = 'Choisissez le type de service que vous proposez dans la liste.';
  }
  if (!form.intitule.trim()) errors.intitule = 'Donnez un titre à votre prestation.';
  const description = form.description.trim();
  if (!description) {
    errors.description = 'Décrivez votre prestation en quelques phrases.';
  } else if (description.length < minDescription) {
    errors.description = `Décrivez votre prestation en quelques phrases (${minDescription} caractères minimum).`;
  }
  if (!zones.map((z) => z.trim()).filter(Boolean).length) {
    errors.zones_intervention = 'Choisissez au moins une ville où vous intervenez.';
  }
  if (!form.disponibilite_debut) {
    errors.disponibilite_debut = 'Indiquez à partir de quand vous êtes disponible.';
  }
  if (form.disponibilite_fin && form.disponibilite_debut && form.disponibilite_fin < form.disponibilite_debut) {
    errors.disponibilite_fin = 'Cette date doit être après la date de début.';
  }
  if (form.mode_tarification !== 'devis') {
    const min = toNumber(form.tarif_min);
    const max = toNumber(form.tarif_max);
    if (min == null && max == null) errors.tarif_min = 'Indiquez au moins un prix (minimum ou maximum).';
    if (min != null && !(min > 0)) errors.tarif_min = 'Le prix doit être supérieur à 0.';
    if (max != null && !(max > 0)) errors.tarif_max = 'Le prix doit être supérieur à 0.';
    if (min != null && max != null && min > max) {
      errors.tarif_max = 'Le prix maximum doit être supérieur au prix minimum.';
    }
  }
  return errors;
}

/** Dates « AAAA-MM-JJ » → début de journée / fin de journée, comme le web. */
export function prestationDatesPayload(form) {
  return {
    disponibilite_debut: form.disponibilite_debut ? `${form.disponibilite_debut}T00:00:00` : null,
    disponibilite_fin: form.disponibilite_fin ? `${form.disponibilite_fin}T23:59:59` : null,
  };
}

export function prestationTarifPayload(form) {
  const isDevis = form.mode_tarification === 'devis';
  return {
    mode_tarification: form.mode_tarification,
    tarif_min: isDevis || form.tarif_min === '' ? null : Number(form.tarif_min),
    tarif_max: isDevis || form.tarif_max === '' ? null : Number(form.tarif_max),
  };
}
