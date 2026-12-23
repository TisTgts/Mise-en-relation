// Dates d'un besoin : mêmes règles que frontend/src/pages/client/besoin/BesoinCreate.js.

const DEFAULT_START = '00:00';
const DEFAULT_END = '23:59';

const pad2 = (n) => String(n).padStart(2, '0');

const startStamp = (form) =>
  form.date_souhaitee ? `${form.date_souhaitee}T${form.heure_souhaitee || DEFAULT_START}` : '';
const endStamp = (form) =>
  form.date_limite ? `${form.date_limite}T${form.heure_limite || DEFAULT_END}` : '';

export function besoinDatesErrors(form) {
  const errors = {};
  if (!form.date_souhaitee) errors.date_souhaitee = 'La date souhaitée est obligatoire.';
  if (!form.date_limite) errors.date_limite = 'La date limite est obligatoire.';
  Object.assign(errors, besoinDatesOrderError(form));
  return errors;
}

export function besoinDatesOrderError(form) {
  const start = startStamp(form);
  const end = endStamp(form);
  if (start && end && end < start) {
    return { date_limite: 'La date limite doit être postérieure à la date souhaitée.' };
  }
  return {};
}

/** Date « AAAA-MM-JJ » + heure facultative ; sans heure : début de journée / fin de journée. */
export function besoinDatesPayload(form) {
  return {
    date_souhaitee: form.date_souhaitee ? `${startStamp(form)}:00` : null,
    date_limite: form.date_limite ? `${endStamp(form)}:${form.heure_limite ? '00' : '59'}` : null,
  };
}

/** ISO → heure locale « HH:MM », vide quand c'est l'heure par défaut (début / fin de journée). */
export function isoToTime(iso, kind) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const fallback = kind === 'limite' ? DEFAULT_END : DEFAULT_START;
  return time === fallback ? '' : time;
}
