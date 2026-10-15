import React, { useState } from 'react';
import { FiMapPin, FiX } from 'react-icons/fi';

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-100';

export const normalizeEmplacement = (raw) =>
  raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

const coordsOf = (emplacement) => {
  const lat = Number(emplacement.latitude);
  const lng = Number(emplacement.longitude);
  if (emplacement.latitude == null || emplacement.longitude == null) return null;
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

/** Ville, quartier, adresse et position GPS du profil, sans exposer le format technique. */
export default function EmplacementField({ value, onChange, disabled = false }) {
  const emplacement = normalizeEmplacement(value);
  const coords = coordsOf(emplacement);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const setKey = (key, v) => onChange({ ...emplacement, [key]: v });

  const useCurrentPosition = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError("Votre navigateur ne permet pas de récupérer votre position.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({
          ...emplacement,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setLocating(false);
        setGeoError("Position introuvable. Autorisez l'accès à votre position puis réessayez.");
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const clearPosition = () => {
    const { latitude, longitude, ...rest } = emplacement;
    onChange(rest);
  };

  const mapUrl = coords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${coords.lng - 0.02}%2C${coords.lat - 0.02}%2C${coords.lng + 0.02}%2C${coords.lat + 0.02}&layer=mapnik&marker=${coords.lat}%2C${coords.lng}`
    : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">Ville</label>
          <input
            type="text"
            value={emplacement.ville || ''}
            onChange={(e) => setKey('ville', e.target.value)}
            disabled={disabled}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">Quartier</label>
          <input
            type="text"
            value={emplacement.quartier || ''}
            onChange={(e) => setKey('quartier', e.target.value)}
            disabled={disabled}
            className={INPUT_CLASS}
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-2 block text-sm font-medium text-slate-700">Adresse</label>
          <input
            type="text"
            value={emplacement.adresse || ''}
            onChange={(e) => setKey('adresse', e.target.value)}
            disabled={disabled}
            placeholder="Rue, repère…"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {coords ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-700">
            <FiMapPin className="h-4 w-4" />
            Position enregistrée
          </span>
        ) : (
          <span className="text-sm text-slate-500">
            Aucune position enregistrée : elle aide à vous proposer des partenaires proches.
          </span>
        )}
        {!disabled && (
          <>
            <button
              type="button"
              onClick={useCurrentPosition}
              disabled={locating}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <FiMapPin className="h-4 w-4" />
              {locating ? 'Localisation…' : coords ? 'Mettre à jour ma position' : 'Utiliser ma position actuelle'}
            </button>
            {coords && (
              <button
                type="button"
                onClick={clearPosition}
                className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-red-600"
              >
                <FiX className="h-4 w-4" />
                Retirer la position
              </button>
            )}
          </>
        )}
      </div>
      {geoError && <p className="text-sm text-red-600">{geoError}</p>}

      {mapUrl && (
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <iframe title="Carte de l'emplacement" src={mapUrl} className="h-64 w-full" loading="lazy" />
        </div>
      )}
    </div>
  );
}
