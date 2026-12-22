import React, { useCallback, useEffect, useState } from 'react';
import {
  FiMessageCircle,
  FiRefreshCw,
  FiAlertTriangle,
  FiCheckCircle,
  FiXCircle,
  FiCalendar,
  FiTrendingUp,
  FiShoppingCart,
  FiInbox,
  FiTerminal,
  FiClock,
} from 'react-icons/fi';
import superAdminService from '../../services/superAdminService';
import Toast from '../../components/Toast';

const fmtNumber = (n) => new Intl.NumberFormat('fr-FR').format(n ?? 0);

const fmtDate = (value, withTime = false) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return withTime
    ? d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

const StatCard = ({ icon: Icon, label, value, hint, tone }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex items-center gap-3">
      <div className={`rounded-lg p-2.5 ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="truncate text-xl font-bold text-slate-900">{value}</p>
        {hint && <p className="truncate text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  </div>
);

const Panel = ({ title, icon: Icon, children, right }) => (
  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
      <div className="flex items-center gap-2">
        {Icon && <Icon className="h-4 w-4 text-slate-500" />}
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>
      {right}
    </div>
    {children}
  </div>
);

const Empty = ({ children }) => (
  <p className="px-4 py-8 text-center text-sm text-slate-500">{children}</p>
);

const BalanceHero = ({ orange, threshold }) => {
  const available = orange.available_units ?? 0;
  const used = orange.used_units ?? 0;
  const total = available + used;
  const pct = total > 0 ? Math.round((available / total) * 100) : 0;
  const low = orange.low_balance;
  const nextExpiry = (orange.contracts || [])
    .map((c) => c.expires_at)
    .filter(Boolean)
    .sort()[0];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className={`rounded-2xl border p-5 shadow-sm lg:col-span-2 ${low ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-white'}`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">SMS restants</p>
            <p className={`text-4xl font-extrabold ${low ? 'text-rose-600' : 'text-slate-900'}`}>{fmtNumber(available)}</p>
            <p className="mt-1 text-sm text-slate-500">
              {fmtNumber(used)} consommés sur le compte Orange
            </p>
          </div>
          {low && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
              <FiAlertTriangle className="h-3.5 w-3.5" />
              Solde bas (seuil {fmtNumber(threshold)}) : pensez à recharger
            </span>
          )}
        </div>
        <div className="mt-4">
          <div className="h-3 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${low ? 'bg-rose-500' : pct < 30 ? 'bg-amber-500' : 'bg-emerald-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-slate-500">
            <span>{pct} % restant</span>
            <span>{fmtNumber(total)} au total</span>
          </div>
        </div>
      </div>
      <div className="grid gap-3">
        <StatCard
          icon={FiClock}
          label="Autonomie estimée"
          value={orange.days_left == null ? '-' : `${fmtNumber(orange.days_left)} jours`}
          hint="Au rythme des 30 derniers jours"
          tone="bg-indigo-100 text-indigo-700"
        />
        <StatCard
          icon={FiCalendar}
          label="Expiration du pack"
          value={fmtDate(nextExpiry)}
          hint="Les SMS non utilisés sont perdus"
          tone="bg-amber-100 text-amber-700"
        />
      </div>
    </div>
  );
};

const DailyChart = ({ days }) => {
  const max = Math.max(1, ...days.map((d) => d.sent + d.failed));
  return (
    <div className="px-4 pb-4 pt-6">
      <div className="flex h-36 items-end gap-1.5">
        {days.map((d) => {
          const label = new Date(d.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
          return (
            <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className="w-full rounded-t bg-rose-300"
                style={{ height: `${(d.failed / max) * 100}%` }}
              />
              <div
                className="w-full rounded-t bg-orange-500"
                style={{ height: `${(d.sent / max) * 100}%` }}
              />
              <div className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-0.5 text-[10px] text-white group-hover:block">
                {label} : {d.sent} envoyé{d.sent > 1 ? 's' : ''}{d.failed ? `, ${d.failed} échec${d.failed > 1 ? 's' : ''}` : ''}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-slate-400">
        <span>{new Date(days[0]?.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}</span>
        <span>Aujourd'hui</span>
      </div>
      <div className="mt-3 flex gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-orange-500" />Envoyés</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-rose-300" />Échecs</span>
      </div>
    </div>
  );
};

const SmsBalance = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      setData(await superAdminService.getSmsBalance(refresh));
    } catch (e) {
      setToast({ message: e.message || 'Chargement impossible.', type: 'error' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-orange-500" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <FiXCircle className="mx-auto h-10 w-10 text-rose-400" />
        <p className="mt-3 text-sm text-slate-600">Impossible de récupérer les informations SMS.</p>
        <button onClick={() => load()} className="mt-4 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600">
          Réessayer
        </button>
        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </div>
    );
  }

  const { local, orange } = data;
  const isOrange = data.backend === 'orange';

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <header className="overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="rounded-2xl bg-white/15 p-3">
              <FiMessageCircle className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-white/80">SMS Orange</p>
              <h1 className="text-2xl font-bold">Solde et consommation</h1>
              <p className="mt-0.5 text-sm text-white/80">
                {isOrange
                  ? `Compte Orange${data.sender_name ? ` · expéditeur « ${data.sender_name} »` : ''}`
                  : 'Mode console (aucun SMS réellement envoyé)'}
                {orange?.fetched_at && ` · lu à ${new Date(orange.fetched_at).toLocaleTimeString('fr-FR')}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => load(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-2 text-sm font-medium text-white hover:bg-white/25 disabled:opacity-60"
          >
            <FiRefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {!isOrange && (
        <div className="flex gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          <FiTerminal className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Les SMS sont affichés dans le terminal du serveur, rien n'est facturé.</p>
            <p className="mt-1 text-sky-800">
              Pour envoyer de vrais SMS et voir le solde Orange ici, renseignez dans <span className="font-mono">backend/.env</span> :{' '}
              <span className="font-mono">SMS_BACKEND=orange</span>, <span className="font-mono">ORANGE_SMS_CLIENT_ID</span>,{' '}
              <span className="font-mono">ORANGE_SMS_CLIENT_SECRET</span> et <span className="font-mono">ORANGE_SMS_SENDER_ADDRESS</span>.
            </p>
          </div>
        </div>
      )}

      {isOrange && !orange?.ok && (
        <div className="flex gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <FiXCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Le solde Orange n'a pas pu être lu.</p>
            <p className="mt-1 text-rose-800">{orange?.error || 'Erreur inconnue.'} Vérifiez les identifiants de l'application Orange Developer.</p>
          </div>
        </div>
      )}

      {isOrange && orange?.ok && <BalanceHero orange={orange} threshold={data.low_balance_threshold} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={FiCheckCircle}
          label="Envoyés aujourd'hui"
          value={fmtNumber(local.today.success)}
          hint={`${fmtNumber(local.today.segments)} SMS facturés`}
          tone="bg-emerald-100 text-emerald-700"
        />
        <StatCard
          icon={FiCalendar}
          label="Ce mois-ci"
          value={fmtNumber(local.month.success)}
          hint={`${fmtNumber(local.month.segments)} SMS facturés`}
          tone="bg-orange-100 text-orange-700"
        />
        <StatCard
          icon={FiTrendingUp}
          label="Moyenne par jour"
          value={fmtNumber(local.daily_average)}
          hint="Sur les 30 derniers jours"
          tone="bg-indigo-100 text-indigo-700"
        />
        <StatCard
          icon={FiXCircle}
          label="Échecs (30 jours)"
          value={fmtNumber(local.last_30_days.failed)}
          hint={`Sur ${fmtNumber(local.last_30_days.total)} tentatives`}
          tone={local.last_30_days.failed ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title="Envois des 14 derniers jours" icon={FiTrendingUp}>
            <DailyChart days={local.by_day} />
          </Panel>
        </div>
        <Panel title="Par motif" icon={FiInbox}>
          {local.by_purpose.length === 0 ? (
            <Empty>Aucun SMS envoyé pour le moment.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {local.by_purpose.map((p) => (
                <li key={p.purpose} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="text-slate-700">{p.label}</span>
                  <span className="font-semibold text-slate-900">{fmtNumber(p.count)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between bg-slate-50 px-4 py-3 text-sm">
                <span className="font-medium text-slate-600">Total depuis le début</span>
                <span className="font-bold text-slate-900">{fmtNumber(local.all_time.success)}</span>
              </li>
            </ul>
          )}
        </Panel>
      </div>

      {isOrange && orange?.ok && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Packs actifs" icon={FiMessageCircle}>
            {orange.contracts.length === 0 ? (
              <Empty>Aucun pack SMS sur ce compte Orange.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold text-slate-700">Pays</th>
                      <th className="px-4 py-2.5 text-left font-semibold text-slate-700">Offre</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-700">Restants</th>
                      <th className="px-4 py-2.5 text-right font-semibold text-slate-700">Expire le</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orange.contracts.map((c, i) => (
                      <tr key={`${c.country}-${i}`}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{c.country || '-'}</td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {c.offer || '-'}
                          {c.status && c.status !== 'ACTIVE' && (
                            <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">{c.status}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900">{fmtNumber(c.available_units)}</td>
                        <td className="px-4 py-2.5 text-right text-slate-600">{fmtDate(c.expires_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel title="Historique des achats" icon={FiShoppingCart}>
            {orange.purchases.length === 0 ? (
              <Empty>Aucun achat de pack enregistré chez Orange.</Empty>
            ) : (
              <ul className="divide-y divide-slate-100">
                {orange.purchases.slice(0, 8).map((p, i) => (
                  <li key={`${p.date}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{p.bundle || 'Pack SMS'}</p>
                      <p className="text-xs text-slate-500">{fmtDate(p.date)}{p.country ? ` · ${p.country}` : ''}</p>
                    </div>
                    {p.amount != null && (
                      <span className="shrink-0 font-semibold text-slate-900">
                        {fmtNumber(p.amount)} {p.currency}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      <Panel title="Derniers envois" icon={FiInbox}>
        {local.recent.length === 0 ? (
          <Empty>Aucun SMS envoyé pour le moment.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold text-slate-700">Date</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-slate-700">Destinataire</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-slate-700">Motif</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-slate-700">SMS</th>
                  <th className="px-4 py-2.5 text-center font-semibold text-slate-700">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {local.recent.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{fmtDate(log.created_at, true)}</td>
                    <td className="px-4 py-2.5">
                      <p className="font-mono text-xs text-slate-700">{log.telephone}</p>
                      {log.user && <p className="text-xs text-slate-500">{log.user}</p>}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{log.purpose}</td>
                    <td className="px-4 py-2.5 text-right text-slate-700">{log.segments}</td>
                    <td className="px-4 py-2.5 text-center">
                      {log.success ? (
                        <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          {log.backend === 'console' ? 'Console' : 'Envoyé'}
                        </span>
                      ) : (
                        <span title={log.error} className="inline-flex cursor-help rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                          Échec
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <p className="text-center text-xs text-slate-400">
        Le solde, les packs et les achats viennent de l'API Orange (relue toutes les 5 minutes, ou avec « Actualiser »).
        Les envois sont comptés par la plateforme ; un SMS long compte pour plusieurs SMS facturés.
      </p>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default SmsBalance;
