import { API_ENDPOINTS } from '../config/api';
import { ApiError, apiErrorFromResponse, apiFetch, messageFromPayload } from '../utils/apiErrors';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  'X-Client-App': 'toghinis-web',
  Authorization: `Bearer ${localStorage.getItem('access_token')}`,
});

async function getJson(url, fallback) {
  const response = await apiFetch(url, { headers: authHeaders() });
  if (!response.ok) throw await apiErrorFromResponse(response, fallback);
  return response.json();
}

const paymentService = {
  getMonAbonnement() {
    return getJson(API_ENDPOINTS.PAYMENTS.MON_ABONNEMENT, "Impossible de charger votre abonnement.");
  },

  /**
   * Paie une formule avec Orange Money.
   * Résout avec la réponse (paiement réussi ou à vérifier) ; rejette avec une ApiError
   * dont `payload` contient l'historique à jour quand Orange a refusé le paiement.
   */
  async payerOrangeMoney({ planId, telephone, otp }) {
    const response = await apiFetch(API_ENDPOINTS.PAYMENTS.ORANGE_MONEY, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ plan_id: planId, telephone: telephone.trim(), otp: otp.trim() }),
    });
    const payload = await response.json().catch(() => null);
    if (response.ok) return payload || {};
    const message =
      payload && typeof payload.error === 'string'
        ? payload.error
        : messageFromPayload(payload, response.status, 'Le paiement a échoué. Réessayez.');
    throw new ApiError(message, { status: response.status, payload });
  },

  async getPlans() {
    const data = await getJson(API_ENDPOINTS.PAYMENTS.ADMIN_PLANS, 'Impossible de charger les formules.');
    return Array.isArray(data) ? data : data.results || [];
  },

  async savePlan(plan) {
    const isNew = !plan.id;
    const response = await apiFetch(
      isNew ? API_ENDPOINTS.PAYMENTS.ADMIN_PLANS : API_ENDPOINTS.PAYMENTS.ADMIN_PLAN(plan.id),
      {
        method: isNew ? 'POST' : 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(plan),
      }
    );
    if (!response.ok) throw await apiErrorFromResponse(response, "La formule n'a pas pu être enregistrée.");
    return response.json();
  },

  async deletePlan(id) {
    const response = await apiFetch(API_ENDPOINTS.PAYMENTS.ADMIN_PLAN(id), {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (!response.ok) throw await apiErrorFromResponse(response, "La formule n'a pas pu être supprimée.");
  },

  async getPaiements(statut = '') {
    const url = statut
      ? `${API_ENDPOINTS.PAYMENTS.ADMIN_PAIEMENTS}?statut=${encodeURIComponent(statut)}`
      : API_ENDPOINTS.PAYMENTS.ADMIN_PAIEMENTS;
    const data = await getJson(url, 'Impossible de charger les paiements.');
    return Array.isArray(data) ? data : data.results || [];
  },
};

export default paymentService;
