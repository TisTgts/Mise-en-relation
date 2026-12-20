import apiClient from './apiClient';
import { API_ENDPOINTS } from '../config/api';

export async function fetchMonAbonnement() {
  const { data } = await apiClient.get(API_ENDPOINTS.PAYMENTS.MON_ABONNEMENT);
  return data;
}

/**
 * Paie une formule avec Orange Money. En cas de refus, l'erreur Axios porte
 * `response.data` avec l'historique à jour.
 */
export async function payerOrangeMoney({ planId, telephone, otp }) {
  const { data } = await apiClient.post(
    API_ENDPOINTS.PAYMENTS.ORANGE_MONEY,
    { plan_id: planId, telephone: telephone.trim(), otp: otp.trim() },
    { timeout: 60000 }
  );
  return data;
}
