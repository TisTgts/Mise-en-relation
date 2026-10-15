import React, { useEffect, useState } from 'react';

const OTHER = '__autre__';

/**
 * Type de service choisi dans la liste de la catégorie (gérée par le super admin).
 * allowOther : le client peut préciser un autre service ; le fournisseur doit rester dans la liste.
 * Sans liste pour la catégorie, la saisie est libre.
 */
export default function ServiceTypeField({
  id = 'type_prestation',
  types = [],
  value,
  onChange,
  error,
  allowOther = true,
  listHelp = "Ce sont les mêmes types que ceux choisis par les clients : c'est ce qui permet de vous proposer leurs besoins.",
  otherHelp = 'Avec un type personnalisé, vous serez moins souvent proposé aux clients.',
  otherPlaceholder = 'Précisez votre type de service',
}) {
  const [otherMode, setOtherMode] = useState(false);
  const typesKey = types.join('|');

  useEffect(() => {
    setOtherMode(false);
  }, [typesKey]);

  const outOfList = Boolean(value) && types.length > 0 && !types.includes(value);
  const showOther = types.length === 0 || (allowOther && (otherMode || outOfList));

  return (
    <div>
      {types.length > 0 && (
        <select
          id={id}
          value={showOther ? OTHER : outOfList ? '' : value}
          onChange={(e) => {
            if (e.target.value === OTHER) {
              setOtherMode(true);
              onChange('');
            } else {
              setOtherMode(false);
              onChange(e.target.value);
            }
          }}
          className={`form-select ${error && !showOther ? 'form-field-error' : ''}`}
        >
          <option value="">Choisir un type</option>
          {types.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
          {allowOther && <option value={OTHER}>Autre (préciser)</option>}
        </select>
      )}
      {showOther && (
        <input
          type="text"
          id={types.length ? `${id}_autre` : id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={types.length ? otherPlaceholder : 'Ex. Réparation de climatiseurs'}
          className={`form-input ${types.length ? 'mt-2' : ''} ${error ? 'form-field-error' : ''}`}
        />
      )}
      {error ? (
        <p className="mt-1 text-sm text-red-600">{error}</p>
      ) : !allowOther && outOfList ? (
        <p className="mt-1 text-sm text-amber-700">
          Votre type actuel « {value} » n&apos;est plus proposé : choisissez-en un dans la liste.
        </p>
      ) : (
        <p className="mt-1 text-xs text-slate-500">{showOther && types.length ? otherHelp : listHelp}</p>
      )}
    </div>
  );
}
