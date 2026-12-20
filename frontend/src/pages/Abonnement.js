import React, { useCallback, useEffect, useState } from 'react';
import { FiAlertTriangle, FiCheckCircle, FiRefreshCw, FiSmartphone, FiStar } from 'react-icons/fi';
import { useAuth } from '../contexts/AuthContext';
import paymentService from '../services/paymentService';
import Toast from '../components/Toast';

const BENEFITS = {
  client: [
    'Lancez vous-même le matching de vos besoins, sans attendre un administrateur.',
    'Recevez plus vite des propositions de fournisseurs adaptés.',
  ],
  fournisseur: [
    'Vos prestations sont mises en avant dans les résultats de matching.',
    'Un badge Premium rassure les clients sur votre sérieux.',
  ],
};

const STATUT_STYLES = {
  reussi: 'bg-emerald-100 text-emerald-800',
  echoue: 'bg-red-100 text-red-800',
  a_verifier: 'bg-amber-100 text-amber-800',
  en_attente: 'bg-slate-100 text-slate-700',
};

export const formatFcfa = (value) => `${Number(value || 0).toLocaleString('fr-FR')} FCFA`;
export const formatDate = (value) => (value ? new Date(value).toLocaleDateString('fr-FR') : '—');

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500';

const Abonnement = () => {
  const { user, updateUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [planId, setPlanId] = useState(null);
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [otp, setOtp] = useState('');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await paymentService.getMonAbonnement();
      setData(payload);
      setPlanId((current) => current ?? payload.plans?.[0]?.id ?? null);
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const plan = data?.plans?.find((p) => p.id === planId);
  const abonnement = data?.abonnement;

  const handlePay = async (e) => {
    e.preventDefault();
    setError('');
    if (!plan) return;
    if (!telephone.trim() || !otp.trim()) {
      setError('Indiquez votre numéro Orange Money et le code OTP.');
      return;
    }
    setPaying(true);
    try {
      const payload = await paymentService.payerOrangeMoney({ planId: plan.id, telephone, otp });
      setData(payload);
      setOtp('');
      if (payload.user && updateUser) updateUser(payload.user);
      setToast({
        message: payload.message,
        type: payload.paiement?.statut === 'reussi' ? 'success' : 'warning',
      });
    } catch (err) {
      setError(err.message);
      if (err.payload?.plans) setData(err.payload);
    } finally {
      setPaying(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-orange-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-600">
              <FiStar className="h-3.5 w-3.5" />
              Abonnement
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">Mon abonnement</h1>
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              {(BENEFITS[user?.type_utilisateur] || []).map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  {b}
                </li>
              ))}
            </ul>
          </div>
          {abonnement?.premium_actif ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-sm font-semibold text-amber-800">
              <FiStar className="h-4 w-4 fill-current" />
              Premium jusqu'au {formatDate(abonnement.fin)}
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
              Compte Standard
            </span>
          )}
        </div>
      </header>

      {data?.simulation ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>Mode test :</strong> aucun argent n'est débité. N'importe quel code OTP est accepté,
            sauf <strong>000000</strong> qui simule un refus.
          </p>
        </div>
      ) : null}

      {!data?.plans?.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
          Aucune formule Premium n'est en vente pour le moment. Revenez bientôt.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-3 lg:col-span-2">
            {data.plans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlanId(p.id)}
                className={`w-full rounded-2xl border p-5 text-left transition ${
                  p.id === planId
                    ? 'border-orange-400 bg-orange-50 ring-1 ring-orange-200'
                    : 'border-slate-200 bg-white hover:border-orange-300'
                }`}
              >
                <p className="font-semibold text-slate-900">{p.nom}</p>
                <p className="mt-1 text-2xl font-bold text-orange-600">{formatFcfa(p.prix)}</p>
                <p className="text-xs text-slate-500">
                  pour {p.duree_mois} mois
                </p>
                {p.description ? <p className="mt-2 text-sm text-slate-600">{p.description}</p> : null}
              </button>
            ))}
          </div>

          <form
            onSubmit={handlePay}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3"
            noValidate
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-sm font-bold text-white">
                OM
              </span>
              <div>
                <h2 className="font-semibold text-slate-900">Payer avec Orange Money</h2>
                <p className="text-xs text-slate-500">Burkina Faso · numéro Orange (+226)</p>
              </div>
            </div>

            {abonnement?.premium_actif && plan ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                Votre Premium est actif. Ce paiement ajoutera {plan.duree_mois} mois après le{' '}
                {formatDate(abonnement.fin)}.
              </p>
            ) : null}

            {plan ? (
              <ol className="space-y-2 text-sm text-slate-700">
                <li>
                  <span className="font-semibold">1.</span> Sur votre téléphone Orange, composez{' '}
                  <code className="rounded bg-orange-100 px-1.5 py-0.5 font-mono font-semibold text-orange-800">
                    {plan.code_otp_ussd}
                  </code>{' '}
                  puis validez avec votre code secret.
                </li>
                <li>
                  <span className="font-semibold">2.</span> Vous recevez un code de paiement (OTP) par SMS.
                </li>
                <li>
                  <span className="font-semibold">3.</span> Saisissez votre numéro et ce code ci-dessous.
                </li>
              </ol>
            ) : null}

            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>
            ) : null}

            <div>
              <label htmlFor="om-telephone" className="mb-1.5 block text-sm font-medium text-slate-700">
                Numéro Orange Money
              </label>
              <div className="relative">
                <FiSmartphone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="om-telephone"
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  className={`${inputClass} pl-9`}
                  placeholder="+226 70 00 00 00"
                  autoComplete="tel"
                />
              </div>
            </div>
            <div>
              <label htmlFor="om-otp" className="mb-1.5 block text-sm font-medium text-slate-700">
                Code OTP reçu par SMS
              </label>
              <input
                id="om-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
                className={`${inputClass} text-center text-lg tracking-[0.35em]`}
                placeholder="000000"
              />
            </div>

            <button
              type="submit"
              disabled={paying || !plan}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 px-4 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
            >
              {paying ? (
                <>
                  <FiRefreshCw className="h-4 w-4 animate-spin" />
                  Paiement en cours… ne fermez pas la page
                </>
              ) : (
                `Payer ${plan ? formatFcfa(plan.prix) : ''}`
              )}
            </button>
          </form>
        </div>
      )}

      {data?.paiements?.length ? (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <h2 className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-900">
            Historique des paiements
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-2">Date</th>
                  <th className="px-5 py-2">Formule</th>
                  <th className="px-5 py-2">Montant</th>
                  <th className="px-5 py-2">Statut</th>
                  <th className="px-5 py-2">Référence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.paiements.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">{formatDate(p.created_at)}</td>
                    <td className="px-5 py-2.5 text-slate-900">{p.plan_nom}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-900">{formatFcfa(p.montant)}</td>
                    <td className="px-5 py-2.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUT_STYLES[p.statut] || ''}`}>
                        {p.statut_label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-slate-500">{p.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default Abonnement;
