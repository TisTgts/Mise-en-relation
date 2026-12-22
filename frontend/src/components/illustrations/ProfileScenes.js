import React from 'react';

const INK = '#1f2937';

/** Une commerçante publie un besoin depuis sa boutique. Fond clair. */
export const ClientScene = ({ className = '' }) => (
  <svg viewBox="0 0 300 190" className={className} role="img" aria-label="Une commerçante publie un besoin depuis sa boutique">
    <circle cx="130" cy="105" r="82" className="fill-indigo-100" />

    {/* Étagères */}
    <rect x="52" y="40" width="120" height="6" rx="3" className="fill-indigo-200" />
    <rect x="52" y="76" width="120" height="6" rx="3" className="fill-indigo-200" />
    <rect x="58" y="22" width="14" height="18" rx="2" className="fill-orange-300" />
    <rect x="76" y="27" width="12" height="13" rx="2" className="fill-emerald-300" />
    <rect x="140" y="24" width="18" height="16" rx="2" className="fill-indigo-300" />
    <rect x="62" y="60" width="18" height="16" rx="2" className="fill-indigo-300" />
    <rect x="146" y="58" width="12" height="18" rx="2" className="fill-orange-300" />

    {/* Commerçante */}
    <path d="M86 128 Q86 98 112 96 Q138 98 138 128 Z" className="fill-amber-400" />
    <circle cx="104" cy="112" r="3" className="fill-orange-600/70" />
    <circle cx="122" cy="120" r="3" className="fill-orange-600/70" />
    <rect x="108" y="84" width="8" height="12" fill="#7a4a33" />
    <circle cx="112" cy="74" r="14" fill="#7a4a33" />
    <path d="M96 72 Q97 50 113 50 Q130 50 128 70 Q120 62 112 64 Q104 62 96 72Z" className="fill-orange-500" />
    <circle cx="108" cy="76" r="1.6" fill={INK} />
    <circle cx="117" cy="76" r="1.6" fill={INK} />
    <path d="M108 82 Q112 85 116 82" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
    <path d="M134 108 L150 100 L152 86" fill="none" stroke="#7a4a33" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="145" y="70" width="14" height="22" rx="3" fill={INK} />
    <rect x="147.5" y="73" width="9" height="15" rx="1.5" className="fill-indigo-300" />

    {/* Comptoir */}
    <rect x="40" y="126" width="140" height="48" rx="6" className="fill-indigo-500" />
    <rect x="40" y="126" width="140" height="8" rx="4" className="fill-indigo-600" />
    <rect x="56" y="144" width="40" height="18" rx="3" className="fill-indigo-400" />

    {/* Envoi vers la fiche besoin */}
    <path d="M162 78 C 180 60, 192 58, 204 62" fill="none" strokeWidth="2.5" strokeDasharray="5 6" strokeLinecap="round" className="animate-dash stroke-indigo-400 motion-reduce:animate-none" />

    {/* Fiche besoin */}
    <g className="animate-float motion-reduce:animate-none">
      <rect x="206" y="34" width="82" height="96" rx="10" className="fill-slate-900/10" transform="translate(3 4)" />
      <rect x="206" y="34" width="82" height="96" rx="10" className="fill-white" />
      <rect x="216" y="45" width="44" height="7" rx="3.5" className="fill-indigo-500" />
      <rect x="216" y="60" width="62" height="5" rx="2.5" className="fill-slate-200" />
      <rect x="216" y="70" width="50" height="5" rx="2.5" className="fill-slate-200" />
      <path d="M216 88 a6 6 0 0 1 12 0 c0 5 -6 10 -6 10 s-6 -5 -6 -10z" className="fill-orange-400" />
      <rect x="232" y="86" width="40" height="5" rx="2.5" className="fill-slate-200" />
      <rect x="216" y="106" width="46" height="14" rx="7" className="fill-emerald-100" />
      <circle cx="225" cy="113" r="4" className="fill-emerald-500" />
      <rect x="232" y="111" width="24" height="4" rx="2" className="fill-emerald-400" />
    </g>
  </svg>
);

/** Un artisan reçoit une demande dans son atelier. Fond clair, tons émeraude. */
export const FournisseurScene = ({ className = '' }) => (
  <svg viewBox="0 0 300 190" className={className} role="img" aria-label="Un artisan reçoit une nouvelle demande sur son téléphone">
    <circle cx="150" cy="105" r="82" className="fill-emerald-100" />

    {/* Panneau à outils */}
    <rect x="30" y="34" width="86" height="84" rx="8" className="fill-emerald-50" />
    <g className="fill-slate-400">
      <path d="M44 50 l26 26 l-5 5 l-26 -26z" />
      <circle cx="44" cy="50" r="7" />
      <circle cx="44" cy="50" r="3" className="fill-emerald-50" />
      <rect x="84" y="46" width="6" height="40" rx="3" />
      <rect x="76" y="42" width="22" height="10" rx="3" className="fill-slate-500" />
      <rect x="40" y="94" width="66" height="6" rx="3" className="fill-amber-600/70" />
      <path d="M48 100 l4 12 h42 l4 -12z" className="fill-amber-500/70" />
    </g>

    {/* Artisan */}
    <path d="M130 172 L132 126 Q160 114 188 126 L190 172 Z" className="fill-emerald-600" />
    <rect x="146" y="128" width="28" height="18" rx="3" className="fill-emerald-500" />
    <rect x="156" y="102" width="9" height="14" fill="#4f3122" />
    <circle cx="160" cy="90" r="16" fill="#4f3122" />
    <path d="M142 88 Q142 66 160 66 Q178 66 178 88 Z" className="fill-yellow-400" />
    <rect x="138" y="85" width="44" height="6" rx="3" className="fill-yellow-500" />
    <circle cx="155" cy="95" r="1.8" fill={INK} />
    <circle cx="166" cy="95" r="1.8" fill={INK} />
    <path d="M155 102 Q160 106 165 102" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    <path d="M186 132 L206 126 L210 108" fill="none" stroke="#4f3122" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="203" y="90" width="15" height="24" rx="3" fill={INK} />
    <rect x="205.5" y="93" width="10" height="17" rx="1.5" className="fill-emerald-300" />

    {/* Caisse à outils */}
    <rect x="70" y="146" width="52" height="28" rx="4" className="fill-rose-500" />
    <path d="M84 146 v-8 h24 v8" fill="none" strokeWidth="4" className="stroke-rose-700" />

    {/* Notification */}
    <g className="animate-float motion-reduce:animate-none">
      <rect x="214" y="36" width="70" height="40" rx="12" className="fill-white" />
      <circle cx="234" cy="56" r="10" className="fill-emerald-500" />
      <path d="M229 56 l4 4 l7 -8" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="249" y="49" width="28" height="5" rx="2.5" className="fill-slate-200" />
      <rect x="249" y="59" width="20" height="5" rx="2.5" className="fill-slate-200" />
      <circle cx="282" cy="38" r="6" className="fill-orange-500" />
    </g>
  </svg>
);
