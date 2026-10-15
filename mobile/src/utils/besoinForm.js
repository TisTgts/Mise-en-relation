// Dates d'un besoin : mêmes règles que frontend/src/pages/client/besoin/BesoinCreate.js.

export function besoinDatesErrors(form) {
  const errors = {};
  if (!form.date_souhaitee) errors.date_souhaitee = 'La date souhaitée est obligatoire.';
  if (!form.date_limite) errors.date_limite = 'La date limite est obligatoire.';
  if (form.date_souhaitee && form.date_limite && form.date_limite < form.date_souhaitee) {
    errors.date_limite = 'La date limite doit être postérieure à la date souhaitée.';
  }
  return errors;
}

/** « AAAA-MM-JJ » → début de journée pour la date souhaitée, fin de journée pour la limite. */
export function besoinDatesPayload(form) {
  return {
    date_souhaitee: form.date_souhaitee ? `${form.date_souhaitee}T00:00:00` : null,
    date_limite: form.date_limite ? `${form.date_limite}T23:59:59` : null,
  };
}
