import React, { useCallback, useEffect, useState } from 'react';
import { FiCreditCard, FiPlus, FiRefreshCw, FiSave, FiTrash2 } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import paymentService from '../../services/paymentService';
import Toast from '../../components/Toast';
import { formatDate, formatFcfa } from '../Abonnement';

const CIBLES = [
  { value: 'client', label: 'Client' },
  { value: 'fournisseur', label: 'Fournisseur' },
];

const STATUTS = [
  { value: '', label: 'Tous' },
  { value: 'reussi', label: 'Réussis' },
  { value: 'a_verifier', label: 'À vérifier' },
  { value: 'echoue', label: 'Échoués' },
];

const STATUT_STYLES = {
  reussi: 'bg-emerald-100 text-emerald-800',
  echoue: 'bg-red-100 text-red-800',
  a_verifier: 'bg-amber-100 text-amber-800',
  en_attente: 'bg-slate-100 text-slate-700',
};

const fieldClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-fuchsia-500 focus:outline-none focus:ring-1 focus:ring-fuchsia-500 disabled:bg-slate-50 disabled:text-slate-600';

const emptyPlan = { cible: 'client', nom: '', description: '', prix: 0, duree_mois: 12, actif: false, ordre: 0 };

const PlanCard = ({ plan, canEdit, onSaved, onDeleted }) => {
  const confirm = useConfirm();
  const [form, setForm] = useState(plan);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setForm(plan), [plan]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const saved = await paymentService.savePlan({
        ...form,
        prix: Number(form.prix) || 0,
        duree_mois: Number(form.duree_mois) || 0,
        ordre: Number(form.ordre) || 0,
      });
      onSaved(saved, plan);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!plan.id) {
      onDeleted(plan);
      return;
    }
    const ok = await confirm({
      title: 'Supprimer cette formule ?',
      message: 'Elle ne sera plus proposée. Une formule déjà payée ne peut pas être supprimée : retirez-la de la vente.',
      confirmLabel: 'Supprimer',
    });
    if (!ok) return;
    try {
      await paymentService.deletePlan(plan.id);
      onDeleted(plan);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            form.actif ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {form.actif ? 'En vente' : 'Hors vente'}
        </span>
        {canEdit ? (
          <button type="button" onClick={remove} className="text-slate-400 hover:text-red-600" title="Supprimer">
            <FiTrash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-600 sm:col-span-2">
          Nom
          <input className={fieldClass} value={form.nom} disabled={!canEdit} onChange={(e) => set('nom', e.target.value)} />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Pour
          <select className={fieldClass} value={form.cible} disabled={!canEdit} onChange={(e) => set('cible', e.target.value)}>
            {CIBLES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Durée (mois)
          <input
            type="number"
            min="1"
            className={fieldClass}
            value={form.duree_mois}
            disabled={!canEdit}
            onChange={(e) => set('duree_mois', e.target.value)}
          />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Prix (FCFA)
          <input
            type="number"
            min="0"
            step="100"
            className={fieldClass}
            value={form.prix}
            disabled={!canEdit}
            onChange={(e) => set('prix', e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={!!form.actif}
            disabled={!canEdit}
            onChange={(e) => set('actif', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-fuchsia-600"
          />
          Mettre en vente
        </label>
        <label className="text-xs font-medium text-slate-600 sm:col-span-2">
          Description affichée aux utilisateurs
          <textarea
            rows={2}
            className={fieldClass}
            value={form.description}
            disabled={!canEdit}
            onChange={(e) => set('description', e.target.value)}
          />
        </label>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {canEdit ? (
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-fuchsia-600 px-4 py-2 text-sm font-semibold text-white hover:bg-fuchsia-700 disabled:opacity-60"
        >
          <FiSave className="h-4 w-4" />
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      ) : null}
    </div>
  );
};

const ManagePlans = () => {
  const { user } = useAuth();
  const canEdit = user?.type_utilisateur === 'super_admin';
  const [plans, setPlans] = useState([]);
  const [paiements, setPaiements] = useState([]);
  const [statut, setStatut] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, pay] = await Promise.all([paymentService.getPlans(), paymentService.getPaiements(statut)]);
      setPlans(p);
      setPaiements(pay);
    } catch (e) {
      setToast({ message: e.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [statut]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaved = (saved, original) => {
    setPlans((list) => list.map((p) => (p === original ? saved : p)));
    setToast({ message: 'Formule enregistrée.', type: 'success' });
  };

  const handleDeleted = (deleted) => {
    setPlans((list) => list.filter((p) => p !== deleted));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-fuchsia-600">
              <FiCreditCard className="h-3.5 w-3.5" />
              {canEdit ? 'Super administration' : 'Administration'}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">Abonnements & paiements</h1>
            <p className="mt-1 text-sm text-slate-600">
              {canEdit
                ? 'Fixez le prix des formules Premium et mettez-les en vente. Les paiements se font par Orange Money.'
                : 'Formules Premium en lecture seule : seul le super administrateur peut les modifier.'}
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <FiRefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Formules</h2>
          {canEdit ? (
            <button
              type="button"
              onClick={() => setPlans((list) => [...list, { ...emptyPlan }])}
              className="inline-flex items-center gap-2 rounded-lg border border-fuchsia-200 px-3 py-2 text-sm font-medium text-fuchsia-700 hover:bg-fuchsia-50"
            >
              <FiPlus className="h-4 w-4" />
              Nouvelle formule
            </button>
          ) : null}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {plans.map((plan, index) => (
            <PlanCard
              key={plan.id || `new-${index}`}
              plan={plan}
              canEdit={canEdit}
              onSaved={handleSaved}
              onDeleted={handleDeleted}
            />
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Paiements</h2>
          <div className="flex gap-1">
            {STATUTS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatut(s.value)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  statut === s.value ? 'bg-fuchsia-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        {paiements.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-2">Date</th>
                  <th className="px-5 py-2">Utilisateur</th>
                  <th className="px-5 py-2">Formule</th>
                  <th className="px-5 py-2">Montant</th>
                  <th className="px-5 py-2">Numéro</th>
                  <th className="px-5 py-2">Statut</th>
                  <th className="px-5 py-2">Référence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paiements.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">{formatDate(p.created_at)}</td>
                    <td className="px-5 py-2.5">
                      <p className="text-slate-900">{p.user_nom}</p>
                      <p className="text-xs text-slate-500">{p.user_email}</p>
                    </td>
                    <td className="px-5 py-2.5 text-slate-700">{p.plan_nom}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-900">{formatFcfa(p.montant)}</td>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-600">{p.telephone}</td>
                    <td className="px-5 py-2.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUT_STYLES[p.statut] || ''}`}>
                        {p.statut_label}
                      </span>
                      {p.statut === 'reussi' && p.periode_fin ? (
                        <p className="mt-1 text-xs text-slate-500">jusqu'au {formatDate(p.periode_fin)}</p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-5 py-2.5 font-mono text-xs text-slate-500">
                      {p.reference}
                      {p.operateur_transaction_id ? <p>{p.operateur_transaction_id}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-6 text-sm text-slate-500">Aucun paiement pour ce filtre.</p>
        )}
      </section>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default ManagePlans;
