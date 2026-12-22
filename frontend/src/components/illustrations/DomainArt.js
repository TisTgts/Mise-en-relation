import React from 'react';

const INK = '#1f2937';
const SPIN = {
  transformBox: 'fill-box',
  transformOrigin: 'center',
};

const Transport = () => (
  <>
    <rect x="0" y="80" width="160" height="20" className="fill-slate-300" />
    <path d="M0 90 H160" strokeWidth="2.5" strokeDasharray="10 10" className="animate-dash stroke-white motion-reduce:animate-none" />
    <g className="animate-bob motion-reduce:animate-none">
      <rect x="34" y="36" width="64" height="38" rx="3" className="fill-orange-400" />
      <rect x="40" y="44" width="52" height="4" rx="2" className="fill-orange-300" />
      <path d="M98 46 h18 l14 14 v14 h-32z" className="fill-indigo-600" />
      <path d="M103 51 h11 l9 9 h-20z" className="fill-indigo-200" />
      <circle cx="52" cy="76" r="8" fill={INK} />
      <circle cx="52" cy="76" r="3" className="fill-slate-300" />
      <circle cx="112" cy="76" r="8" fill={INK} />
      <circle cx="112" cy="76" r="3" className="fill-slate-300" />
    </g>
    <g strokeWidth="3" strokeLinecap="round" className="stroke-indigo-300">
      <path d="M12 46 H26" />
      <path d="M6 56 H26" />
      <path d="M14 66 H26" />
    </g>
  </>
);

const Btp = () => (
  <>
    <circle cx="136" cy="20" r="10" className="fill-yellow-300" />
    <rect x="18" y="12" width="5" height="78" className="fill-yellow-500" />
    <rect x="14" y="12" width="84" height="5" className="fill-yellow-500" />
    <path d="M20 17 L34 12 M20 30 L34 17" strokeWidth="2" className="stroke-yellow-600" />
    <g className="animate-float-slow motion-reduce:animate-none">
      <path d="M86 17 V36" strokeWidth="1.5" strokeDasharray="3 3" className="stroke-slate-500" />
      <rect x="78" y="36" width="16" height="10" rx="1" className="fill-orange-400" />
    </g>
    <path d="M60 52 L95 28 L130 52 Z" className="fill-indigo-600" />
    <rect x="66" y="52" width="58" height="40" className="fill-amber-200" />
    <g strokeWidth="1.2" className="stroke-amber-400">
      <path d="M66 62 H124 M66 72 H124 M66 82 H124" />
      <path d="M80 52 V62 M100 62 V72 M84 72 V82 M108 82 V92 M110 52 V62" />
    </g>
    <rect x="88" y="70" width="14" height="22" rx="1" className="fill-indigo-400" />
    <rect x="0" y="92" width="160" height="8" className="fill-slate-300" />
  </>
);

const Digital = () => (
  <>
    <g fill="none" strokeLinecap="round" strokeWidth="4" className="stroke-indigo-400 animate-pulse motion-reduce:animate-none">
      <path d="M118 30 a18 18 0 0 1 24 0" />
      <path d="M112 22 a28 28 0 0 1 36 0" />
    </g>
    <circle cx="130" cy="38" r="3.5" className="fill-indigo-500" />
    <rect x="34" y="22" width="76" height="52" rx="5" fill={INK} />
    <rect x="39" y="27" width="66" height="42" rx="2" className="fill-indigo-50" />
    <rect x="44" y="32" width="56" height="7" rx="2" className="fill-indigo-500" />
    <rect x="46" y="52" width="9" height="13" rx="1.5" className="fill-indigo-300" />
    <rect x="60" y="46" width="9" height="19" rx="1.5" className="fill-indigo-400" />
    <rect x="74" y="42" width="9" height="23" rx="1.5" className="fill-orange-400" />
    <rect x="88" y="49" width="9" height="16" rx="1.5" className="fill-indigo-300" />
    <path d="M22 74 h100 l-8 10 h-84z" className="fill-slate-400" />
  </>
);

const Maintenance = () => (
  <>
    <rect x="22" y="20" width="84" height="34" rx="6" className="fill-white" />
    <rect x="22" y="20" width="84" height="34" rx="6" fill="none" strokeWidth="2" className="stroke-slate-300" />
    <g strokeWidth="2" strokeLinecap="round" className="stroke-slate-300">
      <path d="M32 44 H96 M32 49 H96" />
    </g>
    <circle cx="96" cy="30" r="3" className="fill-emerald-400" />
    <g fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-sky-300 animate-pulse motion-reduce:animate-none">
      <path d="M38 64 q6 8 0 16" />
      <path d="M62 64 q6 8 0 16" />
      <path d="M86 64 q6 8 0 16" />
    </g>
    <g className="animate-[spin_12s_linear_infinite] motion-reduce:animate-none" style={SPIN}>
      {[0, 45, 90, 135].map((angle) => (
        <rect key={angle} x="125" y="44" width="10" height="44" rx="2" className="fill-indigo-500" transform={`rotate(${angle} 130 66)`} />
      ))}
      <circle cx="130" cy="66" r="16" className="fill-indigo-500" />
      <circle cx="130" cy="66" r="7" className="fill-indigo-100" />
    </g>
    <path d="M112 92 L136 68" strokeWidth="7" strokeLinecap="round" className="stroke-orange-400" />
    <circle cx="139" cy="65" r="8" className="fill-orange-400" />
    <circle cx="142" cy="62" r="4" className="fill-indigo-100" />
  </>
);

const Entreprises = () => (
  <>
    <rect x="18" y="38" width="64" height="46" rx="6" className="fill-indigo-600" />
    <path d="M38 38 v-8 a4 4 0 0 1 4 -4 h16 a4 4 0 0 1 4 4 v8" fill="none" strokeWidth="4" className="stroke-indigo-800" />
    <rect x="18" y="56" width="64" height="5" className="fill-indigo-800" />
    <rect x="45" y="54" width="10" height="9" rx="2" className="fill-yellow-400" />
    <g className="animate-float motion-reduce:animate-none">
      <rect x="92" y="14" width="52" height="66" rx="5" className="fill-white" />
      <rect x="92" y="14" width="52" height="66" rx="5" fill="none" strokeWidth="2" className="stroke-slate-200" />
      <rect x="100" y="22" width="28" height="5" rx="2.5" className="fill-slate-300" />
      <rect x="100" y="56" width="7" height="16" rx="1.5" className="fill-indigo-300" />
      <rect x="111" y="46" width="7" height="26" rx="1.5" className="fill-indigo-500" />
      <rect x="122" y="38" width="7" height="34" rx="1.5" className="fill-emerald-500" />
      <path d="M100 48 L112 40 L122 34 L134 28" fill="none" strokeWidth="2" strokeLinecap="round" className="stroke-orange-400" />
    </g>
    <ellipse cx="50" cy="90" rx="34" ry="4" className="fill-slate-300/60" />
  </>
);

const Autres = () => (
  <>
    <path d="M10 18 Q80 40 150 18" fill="none" strokeWidth="1.5" className="stroke-slate-400" />
    {[22, 40, 58, 76, 94, 112, 130].map((x, i) => (
      <circle
        key={x}
        cx={x}
        cy={22 + Math.sin((i / 6) * Math.PI) * 10}
        r="4"
        className={`${['fill-yellow-400', 'fill-orange-400', 'fill-indigo-400', 'fill-emerald-400'][i % 4]} animate-pulse motion-reduce:animate-none`}
        style={{ animationDelay: `${i * 0.2}s` }}
      />
    ))}
    <path d="M30 92 L80 40 L130 92 Z" className="fill-orange-400" />
    <path d="M80 40 L64 92 H96 Z" className="fill-orange-300" />
    <path d="M80 40 L80 92" strokeWidth="2" className="stroke-orange-500" />
    <rect x="72" y="68" width="16" height="24" className="fill-indigo-700" />
    <g className="animate-float motion-reduce:animate-none">
      <path d="M128 44 v20" strokeWidth="3" className="stroke-indigo-600" />
      <path d="M128 44 l14 -4 v18" fill="none" strokeWidth="3" className="stroke-indigo-600" />
      <ellipse cx="124" cy="65" rx="5" ry="4" className="fill-indigo-600" />
      <ellipse cx="138" cy="59" rx="5" ry="4" className="fill-indigo-600" />
    </g>
    <rect x="0" y="92" width="160" height="8" className="fill-slate-300" />
  </>
);

const ARTS = {
  transport: Transport,
  btp: Btp,
  digital: Digital,
  maintenance: Maintenance,
  entreprises: Entreprises,
  autres: Autres,
};

/** Petite scène illustrant un grand domaine de service (voir Services.js pour les identifiants). */
const DomainArt = ({ kind, className = '' }) => {
  const Art = ARTS[kind] || Autres;
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden>
      <Art />
    </svg>
  );
};

export default DomainArt;
