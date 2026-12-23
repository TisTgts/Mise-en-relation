import { formatDate, formatMoney } from './format';

const TX_STATUT_LABELS = {
  en_attente: 'En attente',
  acceptee: 'Acceptée',
  en_cours: 'En cours',
  terminee: 'Terminée',
  annulee: 'Annulée',
};

const DEVIS_STATUT_LABELS = {
  non_requis: 'Devis non requis',
  a_proposer: 'Devis à proposer',
  en_attente_client: 'Devis en attente client',
  accepte_client: 'Devis accepté',
  rejete_client: 'Devis rejeté',
};

function pickNestedLabel(tx, flatKey, nestedKey) {
  if (!tx) return null;
  if (tx[flatKey]) return tx[flatKey];
  const nested = tx[nestedKey];
  if (nested && typeof nested === 'object') {
    return nested.intitule || nested.titre || nested.title || nested.nom || null;
  }
  return null;
}

function formatPersonName(entity) {
  if (!entity || typeof entity !== 'object') return null;
  const full = [entity.first_name, entity.last_name].filter(Boolean).join(' ').trim();
  return full || entity.raison_sociale || entity.username || entity.email || null;
}

function pickPartnerName(tx, role) {
  if (!tx) return '-';
  if (role === 'fournisseur') {
    return (
      tx.client_nom ||
      formatPersonName(tx.client) ||
      (typeof tx.client === 'object' ? tx.client?.username : null) ||
      'Client'
    );
  }
  return (
    tx.fournisseur_nom ||
    formatPersonName(tx.fournisseur) ||
    (typeof tx.fournisseur === 'object' ? tx.fournisseur?.username : null) ||
    'Fournisseur'
  );
}

const ADMIN_VALIDATION_LABELS = {
  non_requise: 'Non demandée',
  en_attente: 'En attente',
  acceptee: 'Acceptée',
  rejetee: 'Refusée',
};

export function labelAdminValidation(statut) {
  return ADMIN_VALIDATION_LABELS[statut || 'non_requise'] || statut;
}

export function labelTransactionStatut(statut) {
  return TX_STATUT_LABELS[statut] || statut || '-';
}

export function labelDevisStatut(statut) {
  return DEVIS_STATUT_LABELS[statut] || statut || '-';
}

/** Titre principal d'une collaboration (aligné web). */
export function pickTransactionTitle(tx, role = 'client') {
  if (!tx) return '-';
  const besoin = pickNestedLabel(tx, 'besoin_intitule', 'besoin');
  const presta = pickNestedLabel(tx, 'prestation_intitule', 'prestation');

  if (role === 'fournisseur') {
    return presta || besoin || `Collaboration #${tx.id}`;
  }
  return besoin || presta || `Collaboration #${tx.id}`;
}

export function pickTransactionPartner(tx, role = 'client') {
  return pickPartnerName(tx, role);
}

export function pickTransactionAmount(tx) {
  if (!tx) return null;
  if (tx.prix_final != null && tx.prix_final !== '') return tx.prix_final;
  if (tx.devis_montant_propose != null && tx.devis_montant_propose !== '') {
    return tx.devis_montant_propose;
  }
  return null;
}

function agreedAmount(tx) {
  if (tx.prix_final != null && tx.prix_final !== '') return Number(tx.prix_final) || 0;
  if (tx.devis_statut === 'accepte_client') return Number(tx.devis_montant_propose) || 0;
  return 0;
}

/** Montants convenus (FCFA) : collaborations terminées et en cours. */
export function transactionTotals(list = []) {
  return list.reduce(
    (acc, tx) => {
      if (tx.statut === 'terminee') acc.done += agreedAmount(tx);
      else if (tx.statut !== 'annulee') acc.ongoing += agreedAmount(tx);
      return acc;
    },
    { done: 0, ongoing: 0 }
  );
}

export function formatTransactionAmount(tx) {
  const amount = pickTransactionAmount(tx);
  return amount != null ? formatMoney(amount) : 'Montant à définir';
}

export function transactionSummary(tx, role = 'client') {
  return {
    id: tx.id,
    title: pickTransactionTitle(tx, role),
    partner: pickTransactionPartner(tx, role),
    partnerLabel: role === 'fournisseur' ? 'Client' : 'Fournisseur',
    besoin: pickNestedLabel(tx, 'besoin_intitule', 'besoin'),
    prestation: pickNestedLabel(tx, 'prestation_intitule', 'prestation'),
    statut: tx.statut,
    statutLabel: labelTransactionStatut(tx.statut),
    devisStatut: tx.devis_statut,
    devisLabel: labelDevisStatut(tx.devis_statut),
    amount: formatTransactionAmount(tx),
    amountRaw: pickTransactionAmount(tx),
    date: formatDate(tx.updated_at || tx.created_at),
    notes: (tx.notes && String(tx.notes).trim()) || null,
    workDone: !!tx.travail_fournisseur_termine,
    verifDone: !!tx.verification_client_effectuee,
    verifOk: !!tx.verification_client_validee,
  };
}

/** Prochaine action attendue sur une collaboration. */
export function pickTransactionNextAction(tx, role = 'client') {
  if (!tx || tx.statut === 'terminee' || tx.statut === 'annulee') return null;
  const devis = tx.devis_statut || 'non_requis';
  const isClient = role === 'client';

  if (tx.validation_admin_statut === 'en_attente') {
    return { label: 'Validation de l’administrateur en attente', icon: 'hourglass-outline', tone: 'muted' };
  }
  if (!isClient && devis === 'a_proposer') {
    return { label: 'Proposer un devis', icon: 'receipt-outline', tone: 'primary' };
  }
  if (!isClient && devis === 'rejete_client') {
    return { label: 'Proposer un nouveau devis', icon: 'receipt-outline', tone: 'primary' };
  }
  if (isClient && devis === 'rejete_client') {
    return { label: 'Attendre un nouveau devis', icon: 'hourglass-outline', tone: 'muted' };
  }
  if (isClient && devis === 'en_attente_client') {
    return { label: 'Répondre au devis', icon: 'receipt-outline', tone: 'warning' };
  }
  if (
    !isClient &&
    (devis === 'accepte_client' || devis === 'non_requis') &&
    !tx.travail_fournisseur_termine &&
    tx.statut !== 'terminee'
  ) {
    return { label: 'Marquer le travail terminé', icon: 'checkmark-done-outline', tone: 'primary' };
  }
  if (isClient && tx.travail_fournisseur_termine && !tx.verification_client_effectuee) {
    return { label: 'Vérifier le travail', icon: 'shield-checkmark-outline', tone: 'warning' };
  }
  if (
    isClient &&
    tx.verification_client_effectuee &&
    tx.verification_client_validee &&
    tx.statut !== 'terminee'
  ) {
    return { label: 'Clôturer la collaboration', icon: 'ribbon-outline', tone: 'success' };
  }
  return { label: 'Envoyer un message', icon: 'chatbubbles-outline', tone: 'muted' };
}

export function pickTransactionReview(tx) {
  const avis = tx?.avis;
  if (!avis) return null;
  return {
    rating: avis.rating ?? avis.note,
    comment: avis.comment ?? avis.commentaire ?? '',
    date: avis.date ?? avis.created_at,
    auteur: avis.auteur ?? avis.auteur_nom,
  };
}

export const TRANSACTION_QUICK_FILTERS = [
  { value: 'all', label: 'Toutes' },
  { value: 'a_faire', label: 'À faire' },
  { value: 'actives', label: 'En cours' },
  { value: 'terminees', label: 'Terminées' },
];

export const TRANSACTION_FILTERS = [
  { value: 'all', label: 'Toutes' },
  { value: 'a_faire', label: 'À faire' },
  { value: 'actives', label: 'En cours' },
  { value: 'en_attente', label: 'En attente' },
  { value: 'acceptee', label: 'Acceptées' },
  { value: 'en_cours', label: 'Statut « en cours »' },
  { value: 'terminees', label: 'Terminées' },
  { value: 'annulee', label: 'Annulées' },
  { value: 'avec_avis', label: 'Avec avis' },
  { value: 'sans_avis', label: 'Sans avis' },
];

/** Filtre métier collaborations (rapide ou détail). */
export function matchesTransactionFilter(item, filter, role) {
  if (!filter || filter === 'all') return true;
  const review = pickTransactionReview(item);
  const next = pickTransactionNextAction(item, role);
  const closed = item.statut === 'terminee' || item.statut === 'annulee';

  if (filter === 'a_faire') {
    return Boolean(next && next.tone !== 'muted');
  }
  if (filter === 'actives') {
    return !closed;
  }
  if (filter === 'terminees' || filter === 'terminee') {
    return item.statut === 'terminee';
  }
  if (filter === 'avec_avis') return Boolean(review);
  if (filter === 'sans_avis') return !review && item.statut === 'terminee';
  return item.statut === filter;
}
