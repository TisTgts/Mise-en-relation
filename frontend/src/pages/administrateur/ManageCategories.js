import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowDown,
  FiArrowUp,
  FiChevronLeft,
  FiEdit2,
  FiEye,
  FiEyeOff,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import categoryAdminService from '../../services/categoryAdminService';
import CategoryQuestions from '../../components/forms/CategoryQuestions';
import Toast from '../../components/Toast';

const CIBLES = {
  besoin: {
    title: 'Précisions demandées au client',
    hint: 'Posées quand un client publie un besoin dans cette catégorie.',
    previewKey: 'champs_specifiques',
  },
  prestation: {
    title: 'Précisions demandées au fournisseur',
    hint: 'Posées quand un fournisseur publie une prestation dans cette catégorie.',
    previewKey: 'champs_prestation',
  },
};

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';
const smallBtn =
  'inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40';
const primaryBtn =
  'inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';

const errorText = (e, fallback) => e?.message || fallback;

function moveId(ids, id, delta) {
  const index = ids.indexOf(id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= ids.length) return null;
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function Badge({ children, tone = 'slate' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600',
    green: 'bg-emerald-100 text-emerald-800',
    red: 'bg-rose-100 text-rose-700',
    indigo: 'bg-indigo-100 text-indigo-700',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

function Section({ title, hint, action, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function CategoryInfo({ category, canEdit, onSave, onDelete, busy }) {
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    setDraft(null);
  }, [category.id]);

  const used = (category.nb_besoins || 0) + (category.nb_prestations || 0);

  if (draft) {
    return (
      <Section title="Catégorie">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Nom <span className="text-red-500">*</span>
            </label>
            <input
              className={inputClass}
              value={draft.nom}
              onChange={(e) => setDraft((d) => ({ ...d, nom: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
            <input
              className={inputClass}
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className={primaryBtn}
            disabled={busy || !draft.nom.trim()}
            onClick={async () => {
              const ok = await onSave({ nom: draft.nom.trim(), description: draft.description.trim() });
              if (ok) setDraft(null);
            }}
          >
            Enregistrer
          </button>
          <button type="button" className={smallBtn} onClick={() => setDraft(null)}>
            Annuler
          </button>
        </div>
      </Section>
    );
  }

  return (
    <Section
      title={category.nom}
      hint={category.description || 'Pas de description.'}
      action={
        canEdit ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={smallBtn}
              onClick={() => setDraft({ nom: category.nom || '', description: category.description || '' })}
            >
              <FiEdit2 className="h-3.5 w-3.5" /> Renommer
            </button>
            <button
              type="button"
              className={smallBtn}
              disabled={busy}
              onClick={() => onSave({ est_active: !category.est_active })}
            >
              {category.est_active ? <FiEyeOff className="h-3.5 w-3.5" /> : <FiEye className="h-3.5 w-3.5" />}
              {category.est_active ? 'Désactiver' : 'Réactiver'}
            </button>
            {used === 0 && (
              <button
                type="button"
                className={`${smallBtn} border-rose-200 text-rose-700 hover:bg-rose-50`}
                disabled={busy}
                onClick={onDelete}
              >
                <FiTrash2 className="h-3.5 w-3.5" /> Supprimer
              </button>
            )}
          </div>
        ) : null
      }
    >
      <div className="flex flex-wrap gap-2">
        <Badge tone={category.est_active ? 'green' : 'slate'}>
          {category.est_active ? 'Proposée aux utilisateurs' : 'Désactivée (plus proposée)'}
        </Badge>
        <Badge>{category.nb_besoins || 0} besoin(s)</Badge>
        <Badge>{category.nb_prestations || 0} prestation(s)</Badge>
      </div>
    </Section>
  );
}

function TypesEditor({ category, canEdit, run }) {
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState(null);
  const types = category.types || [];
  const ids = types.map((t) => t.id);

  const add = async () => {
    const nom = newName.trim();
    if (!nom) return;
    const ok = await run(() => categoryAdminService.createType({ categorie: category.id, nom }), 'Type ajouté.');
    if (ok) setNewName('');
  };

  return (
    <Section
      title="Types de service"
      hint="Le client et le fournisseur choisissent dans cette liste. Le client peut aussi répondre « Autre » ; le fournisseur doit choisir un type de la liste."
    >
      {types.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          Aucun type pour l'instant : le fournisseur pourra écrire librement son service tant que la liste est vide.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {types.map((t, index) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
              {editing?.id === t.id ? (
                <>
                  <input
                    className={`${inputClass} max-w-xs`}
                    value={editing.nom}
                    autoFocus
                    onChange={(e) => setEditing((d) => ({ ...d, nom: e.target.value }))}
                  />
                  <button
                    type="button"
                    className={smallBtn}
                    onClick={async () => {
                      const ok = await run(
                        () => categoryAdminService.updateType(t.id, { nom: editing.nom.trim() }),
                        'Type renommé.'
                      );
                      if (ok) setEditing(null);
                    }}
                  >
                    Enregistrer
                  </button>
                  <button type="button" className={smallBtn} onClick={() => setEditing(null)}>
                    Annuler
                  </button>
                </>
              ) : (
                <>
                  <span className={`flex-1 text-sm ${t.est_active ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                    {t.nom}
                  </span>
                  {!t.est_active && <Badge>Masqué</Badge>}
                  {canEdit && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className={smallBtn}
                        title="Monter"
                        disabled={index === 0}
                        onClick={() => run(() => categoryAdminService.reorder('types', moveId(ids, t.id, -1)))}
                      >
                        <FiArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className={smallBtn}
                        title="Descendre"
                        disabled={index === types.length - 1}
                        onClick={() => run(() => categoryAdminService.reorder('types', moveId(ids, t.id, 1)))}
                      >
                        <FiArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className={smallBtn}
                        title="Renommer"
                        onClick={() => setEditing({ id: t.id, nom: t.nom })}
                      >
                        <FiEdit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className={smallBtn}
                        title={t.est_active ? 'Masquer' : 'Afficher'}
                        onClick={() =>
                          run(
                            () => categoryAdminService.updateType(t.id, { est_active: !t.est_active }),
                            t.est_active ? 'Type masqué.' : 'Type de nouveau proposé.'
                          )
                        }
                      >
                        {t.est_active ? <FiEyeOff className="h-3.5 w-3.5" /> : <FiEye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        className={`${smallBtn} text-rose-700`}
                        title="Supprimer"
                        onClick={() =>
                          run(() => categoryAdminService.deleteType(t.id), 'Type supprimé.', {
                            confirm: {
                              title: `Supprimer « ${t.nom} » ?`,
                              message:
                                "S'il est déjà utilisé par des besoins ou des prestations, la suppression sera refusée : masquez-le plutôt.",
                            },
                          })
                        }
                      >
                        <FiTrash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <div className="mt-3 flex gap-2">
          <input
            className={`${inputClass} max-w-md`}
            value={newName}
            placeholder="Ex. Plomberie, Livraison en ville…"
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          <button type="button" className={primaryBtn} onClick={add} disabled={!newName.trim()}>
            <FiPlus className="h-4 w-4" /> Ajouter
          </button>
        </div>
      )}
    </Section>
  );
}

const emptyQuestion = {
  libelle: '',
  type_champ: 'text',
  optionsText: '',
  exemple: '',
  aide: '',
  obligatoire: false,
};

function QuestionForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(initial);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const isChoice = form.type_champ === 'select';
  const options = form.optionsText
    .split('\n')
    .map((o) => o.trim())
    .filter(Boolean);
  const invalid = !form.libelle.trim() || (isChoice && options.length < 2);

  return (
    <div className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-4">
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          Question <span className="text-red-500">*</span>
        </label>
        <input
          className={inputClass}
          value={form.libelle}
          autoFocus
          placeholder="Ex. Qu'est-ce qu'il faut transporter ?"
          onChange={(e) => set('libelle', e.target.value)}
        />
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium text-slate-700">Type de réponse</span>
        <div className="flex flex-wrap gap-4 text-sm">
          {[
            ['text', 'Texte libre'],
            ['select', 'Liste de choix'],
          ].map(([value, label]) => (
            <label key={value} className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="type_champ"
                checked={form.type_champ === value}
                onChange={() => set('type_champ', value)}
                className="text-indigo-600"
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      {isChoice ? (
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Choix proposés (un par ligne) <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={4}
            className={inputClass}
            value={form.optionsText}
            placeholder={'Oui\nNon\nJe ne sais pas'}
            onChange={(e) => set('optionsText', e.target.value)}
          />
          {options.length < 2 && <p className="mt-1 text-xs text-slate-500">Au moins deux choix.</p>}
        </div>
      ) : (
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Exemple de réponse</label>
          <input
            className={inputClass}
            value={form.exemple}
            placeholder="Ex. 40 sacs de ciment, une chambre-salon"
            onChange={(e) => set('exemple', e.target.value)}
          />
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Aide (petit texte sous la question)</label>
        <input
          className={inputClass}
          value={form.aide}
          placeholder="Ex. Une estimation suffit."
          onChange={(e) => set('aide', e.target.value)}
        />
        <p className="mt-1 text-xs text-slate-500">
          Astuce : {'{ville1}'}, {'{ville2}'} et {'{mobile_money}'} sont remplacés par les villes et moyens de paiement du pays actif.
        </p>
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={form.obligatoire}
          onChange={(e) => set('obligatoire', e.target.checked)}
          className="rounded border-slate-300 text-indigo-600"
        />
        Réponse obligatoire
      </label>

      <div className="flex gap-2">
        <button
          type="button"
          className={primaryBtn}
          disabled={invalid}
          onClick={() =>
            onSubmit({
              libelle: form.libelle.trim(),
              type_champ: form.type_champ,
              options: isChoice ? options : [],
              exemple: isChoice ? '' : form.exemple.trim(),
              aide: form.aide.trim(),
              obligatoire: form.obligatoire,
            })
          }
        >
          Enregistrer la question
        </button>
        <button type="button" className={smallBtn} onClick={onCancel}>
          Annuler
        </button>
      </div>
    </div>
  );
}

function QuestionsEditor({ category, cible, canEdit, run }) {
  const config = CIBLES[cible];
  const [editing, setEditing] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [previewValues, setPreviewValues] = useState({});
  const champs = (category.champs || []).filter((c) => c.cible === cible);
  const ids = champs.map((c) => c.id);
  const previewFields = category[config.previewKey] || [];

  useEffect(() => {
    setEditing(null);
    setPreviewValues({});
  }, [category.id]);

  const save = async (payload) => {
    const ok =
      editing === 'new'
        ? await run(
            () => categoryAdminService.createChamp({ ...payload, categorie: category.id, cible }),
            'Question ajoutée.'
          )
        : await run(() => categoryAdminService.updateChamp(editing.id, payload), 'Question modifiée.');
    if (ok) setEditing(null);
  };

  return (
    <Section
      title={config.title}
      hint={config.hint}
      action={
        <div className="flex gap-2">
          {previewFields.length > 0 && (
            <button type="button" className={smallBtn} onClick={() => setShowPreview((v) => !v)}>
              <FiEye className="h-3.5 w-3.5" /> {showPreview ? "Masquer l'aperçu" : 'Aperçu'}
            </button>
          )}
          {canEdit && editing === null && (
            <button type="button" className={smallBtn} onClick={() => setEditing('new')}>
              <FiPlus className="h-3.5 w-3.5" /> Ajouter une question
            </button>
          )}
        </div>
      }
    >
      {editing === 'new' && (
        <div className="mb-4">
          <QuestionForm initial={emptyQuestion} onSubmit={save} onCancel={() => setEditing(null)} />
        </div>
      )}

      {champs.length === 0 && editing !== 'new' ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          Aucune question : seuls les champs généraux du formulaire seront demandés.
        </p>
      ) : (
        <ul className="space-y-2">
          {champs.map((c, index) =>
            editing?.id === c.id ? (
              <li key={c.id}>
                <QuestionForm
                  initial={{
                    libelle: c.libelle,
                    type_champ: c.type_champ,
                    optionsText: (c.options || []).join('\n'),
                    exemple: c.exemple || '',
                    aide: c.aide || '',
                    obligatoire: !!c.obligatoire,
                  }}
                  onSubmit={save}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <li
                key={c.id}
                className={`rounded-lg border px-4 py-3 ${c.est_active ? 'border-slate-200 bg-white' : 'border-dashed border-slate-300 bg-slate-50'}`}
              >
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${c.est_active ? 'text-slate-900' : 'text-slate-400'}`}>
                      {c.libelle}
                      {c.obligatoire && <span className="text-red-500"> *</span>}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone="indigo">{c.type_champ === 'select' ? 'Liste de choix' : 'Texte libre'}</Badge>
                      {c.obligatoire && <Badge tone="red">Obligatoire</Badge>}
                      {!c.est_active && <Badge>Masquée</Badge>}
                    </div>
                    {c.type_champ === 'select' ? (
                      <p className="mt-1.5 text-xs text-slate-500">{(c.options || []).join(' · ')}</p>
                    ) : (
                      c.exemple && <p className="mt-1.5 text-xs italic text-slate-500">{c.exemple}</p>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className={smallBtn}
                        title="Monter"
                        disabled={index === 0}
                        onClick={() => run(() => categoryAdminService.reorder('champs', moveId(ids, c.id, -1)))}
                      >
                        <FiArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className={smallBtn}
                        title="Descendre"
                        disabled={index === champs.length - 1}
                        onClick={() => run(() => categoryAdminService.reorder('champs', moveId(ids, c.id, 1)))}
                      >
                        <FiArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className={smallBtn} title="Modifier" onClick={() => setEditing(c)}>
                        <FiEdit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className={smallBtn}
                        title={c.est_active ? 'Masquer' : 'Afficher'}
                        onClick={() =>
                          run(
                            () => categoryAdminService.updateChamp(c.id, { est_active: !c.est_active }),
                            c.est_active ? 'Question masquée.' : 'Question de nouveau posée.'
                          )
                        }
                      >
                        {c.est_active ? <FiEyeOff className="h-3.5 w-3.5" /> : <FiEye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        className={`${smallBtn} text-rose-700`}
                        title="Supprimer"
                        onClick={() =>
                          run(() => categoryAdminService.deleteChamp(c.id), 'Question supprimée.', {
                            confirm: {
                              title: 'Supprimer cette question ?',
                              message:
                                'Les réponses déjà données restent visibles sur les anciens besoins et prestations. Pour simplement ne plus la poser, masquez-la.',
                            },
                          })
                        }
                      >
                        <FiTrash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            )
          )}
        </ul>
      )}

      {showPreview && previewFields.length > 0 && (
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Aperçu : ce que verra le {cible === 'besoin' ? 'client' : 'fournisseur'}
          </p>
          <CategoryQuestions
            fields={previewFields}
            values={previewValues}
            onChange={(key, value) => setPreviewValues((v) => ({ ...v, [key]: value }))}
          />
        </div>
      )}
    </Section>
  );
}

const ManageCategories = () => {
  const { user } = useAuth();
  const confirm = useConfirm();
  const canEdit = user?.type_utilisateur === 'super_admin';
  const [categories, setCategories] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [newCategory, setNewCategory] = useState({ nom: '', description: '' });
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await categoryAdminService.listCategories();
      setCategories(data);
      setSelectedId((current) => (data.some((c) => c.id === current) ? current : data[0]?.id ?? null));
    } catch (e) {
      setLoadError(errorText(e, 'Impossible de charger les catégories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selected = categories.find((c) => c.id === selectedId) || null;

  const refreshSelected = useCallback(async (id) => {
    const fresh = await categoryAdminService.getCategory(id);
    setCategories((prev) => prev.map((c) => (c.id === id ? fresh : c)));
  }, []);

  /** Exécute une modification puis recharge la catégorie affichée. Renvoie true si tout s'est bien passé. */
  const run = useCallback(
    async (action, successMessage, { confirm: confirmOptions } = {}) => {
      if (confirmOptions) {
        const ok = await confirm({ tone: 'danger', confirmLabel: 'Supprimer', ...confirmOptions });
        if (!ok) return false;
      }
      setBusy(true);
      try {
        await action();
        if (selectedId) await refreshSelected(selectedId);
        if (successMessage) setToast({ message: successMessage, type: 'success' });
        return true;
      } catch (e) {
        setToast({ message: errorText(e, 'La modification a échoué. Réessayez.'), type: 'error' });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [confirm, refreshSelected, selectedId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.nom?.toLowerCase().includes(q) ||
        (c.types || []).some((t) => t.nom?.toLowerCase().includes(q))
    );
  }, [categories, search]);

  const createCategory = async () => {
    const nom = newCategory.nom.trim();
    if (!nom) return;
    setBusy(true);
    try {
      const created = await categoryAdminService.createCategory({
        nom,
        description: newCategory.description.trim(),
        est_active: true,
      });
      setCategories((prev) => [...prev, created].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
      setSelectedId(created.id);
      setNewCategory({ nom: '', description: '' });
      setCreatingOpen(false);
      setToast({ message: 'Catégorie créée. Ajoutez maintenant ses types de service et ses questions.', type: 'success' });
    } catch (e) {
      setToast({ message: errorText(e, 'Impossible de créer la catégorie.'), type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const saveCategory = (payload) => run(() => categoryAdminService.updateCategory(selected.id, payload), 'Catégorie enregistrée.');

  const deleteCategory = async () => {
    const ok = await confirm({
      title: `Supprimer « ${selected.nom} » ?`,
      message: 'Ses types de service et ses questions seront supprimés aussi.',
      tone: 'danger',
      confirmLabel: 'Supprimer',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await categoryAdminService.deleteCategory(selected.id);
      const rest = categories.filter((c) => c.id !== selected.id);
      setCategories(rest);
      setSelectedId(rest[0]?.id ?? null);
      setToast({ message: 'Catégorie supprimée.', type: 'success' });
    } catch (e) {
      setToast({ message: errorText(e, 'Impossible de supprimer la catégorie.'), type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <Link
          to={canEdit ? '/super-admin/dashboard' : '/admin/dashboard'}
          className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
        >
          <FiChevronLeft className="h-4 w-4" />
          Tableau de bord
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Catégories et formulaires</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Les catégories, types de service et précisions définis ici sont ceux que les clients et les
              fournisseurs choisissent sur le site et l'application mobile.
            </p>
          </div>
          <button type="button" className={smallBtn} onClick={load}>
            <FiRefreshCw className="h-3.5 w-3.5" /> Actualiser
          </button>
        </div>
        {!canEdit && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <FiLock className="h-4 w-4" />
            Consultation seulement : seul le super administrateur peut modifier les catégories.
          </p>
        )}
      </div>

      {loadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <p>{loadError}</p>
          <button type="button" className={`${smallBtn} mt-3 bg-white`} onClick={load}>
            Réessayer
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <aside className="space-y-3">
            <div className="relative">
              <FiSearch className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Catégorie ou type…"
                className={`${inputClass} pl-9`}
              />
            </div>

            <nav className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-500">Aucune catégorie.</p>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`flex w-full items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 text-left text-sm last:border-b-0 ${
                      c.id === selectedId ? 'bg-indigo-50 font-semibold text-indigo-800' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={c.est_active ? '' : 'text-slate-400'}>{c.nom}</span>
                    <span className="text-xs font-normal text-slate-400">
                      {(c.types || []).filter((t) => t.est_active).length} types
                    </span>
                  </button>
                ))
              )}
            </nav>

            {canEdit &&
              (creatingOpen ? (
                <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-900">Nouvelle catégorie</p>
                    <button type="button" onClick={() => setCreatingOpen(false)} className="text-slate-400 hover:text-slate-600">
                      <FiX className="h-4 w-4" />
                    </button>
                  </div>
                  <input
                    className={inputClass}
                    value={newCategory.nom}
                    autoFocus
                    placeholder="Nom, ex. Agriculture"
                    onChange={(e) => setNewCategory((p) => ({ ...p, nom: e.target.value }))}
                  />
                  <input
                    className={inputClass}
                    value={newCategory.description}
                    placeholder="Description (facultatif)"
                    onChange={(e) => setNewCategory((p) => ({ ...p, description: e.target.value }))}
                  />
                  <button
                    type="button"
                    className={`${primaryBtn} w-full justify-center`}
                    disabled={busy || !newCategory.nom.trim()}
                    onClick={createCategory}
                  >
                    Créer la catégorie
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={`${primaryBtn} w-full justify-center`}
                  onClick={() => setCreatingOpen(true)}
                >
                  <FiPlus className="h-4 w-4" /> Nouvelle catégorie
                </button>
              ))}
          </aside>

          <div className="space-y-5">
            {selected ? (
              <>
                <CategoryInfo
                  category={selected}
                  canEdit={canEdit}
                  onSave={saveCategory}
                  onDelete={deleteCategory}
                  busy={busy}
                />
                <TypesEditor category={selected} canEdit={canEdit} run={run} />
                <QuestionsEditor category={selected} cible="besoin" canEdit={canEdit} run={run} />
                <QuestionsEditor category={selected} cible="prestation" canEdit={canEdit} run={run} />
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                {canEdit ? 'Créez une première catégorie pour commencer.' : 'Aucune catégorie.'}
              </p>
            )}
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default ManageCategories;
