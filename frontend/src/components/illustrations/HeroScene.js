import React from 'react';

const SKIN_A = '#7a4a33';
const SKIN_B = '#4f3122';
const INK = '#1f2937';

/**
 * Scène d'accueil : une cliente publie son besoin depuis son téléphone, un technicien le reçoit.
 * Prévue pour un fond foncé (dégradé de la marque).
 */
const HeroScene = ({ className = '' }) => (
  <svg
    viewBox="0 0 520 400"
    className={className}
    role="img"
    aria-label="Une cliente publie son besoin sur son téléphone et un technicien le reçoit"
  >
    <circle cx="260" cy="215" r="175" className="fill-white/10" />
    <circle cx="260" cy="215" r="130" className="fill-white/5" />

    {/* Ville en arrière-plan */}
    <g className="fill-white/10">
      <rect x="205" y="215" width="42" height="105" rx="4" />
      <rect x="252" y="185" width="50" height="135" rx="4" />
      <rect x="307" y="235" width="34" height="85" rx="4" />
    </g>
    <g className="fill-white/20">
      {[0, 1, 2, 3].map((row) =>
        [0, 1].map((col) => (
          <rect key={`${row}-${col}`} x={262 + col * 18} y={198 + row * 26} width="10" height="12" rx="2" />
        ))
      )}
    </g>

    {/* Palmier */}
    <rect x="452" y="215" width="7" height="105" rx="3" className="fill-amber-900/60" />
    <g className="fill-emerald-400/70">
      <path d="M455 218 Q425 200 405 215 Q430 205 455 222Z" />
      <path d="M456 218 Q486 198 505 213 Q480 205 456 222Z" />
      <path d="M455 216 Q440 188 418 186 Q440 196 452 220Z" />
      <path d="M457 216 Q472 188 494 186 Q472 196 460 220Z" />
    </g>

    {/* Boutique de la cliente */}
    <rect x="30" y="232" width="96" height="88" rx="6" className="fill-white/15" />
    <path d="M24 232 h108 l-8 -22 h-92z" className="fill-orange-400" />
    <g className="fill-white/70">
      <path d="M44 210 h12 l-3 22 h-12z" />
      <path d="M68 210 h12 l-1 22 h-12z" />
      <path d="M92 210 h12 l1 22 h-12z" />
    </g>
    <rect x="44" y="252" width="30" height="68" rx="3" className="fill-white/25" />
    <rect x="84" y="252" width="30" height="26" rx="3" className="fill-white/25" />

    {/* Sol et ombres */}
    <rect x="20" y="318" width="480" height="6" rx="3" className="fill-white/25" />
    <ellipse cx="152" cy="320" rx="38" ry="6" className="fill-black/20" />
    <ellipse cx="372" cy="320" rx="44" ry="6" className="fill-black/20" />

    {/* Lien entre le téléphone et le technicien */}
    <path
      d="M206 192 C 240 110, 290 100, 318 150"
      fill="none"
      strokeWidth="3"
      strokeLinecap="round"
      strokeDasharray="6 8"
      className="animate-dash stroke-white/80 motion-reduce:animate-none"
    />

    {/* Cliente */}
    <g>
      <rect x="140" y="284" width="9" height="34" rx="4" fill={SKIN_A} />
      <rect x="155" y="284" width="9" height="34" rx="4" fill={SKIN_A} />
      <ellipse cx="143" cy="319" rx="9" ry="4" fill={INK} />
      <ellipse cx="161" cy="319" rx="9" ry="4" fill={INK} />
      <path d="M135 196 Q152 188 169 196 L184 292 Q152 302 120 292 Z" className="fill-amber-400" />
      <g className="fill-orange-600/70">
        <circle cx="140" cy="230" r="4" />
        <circle cx="160" cy="245" r="4" />
        <circle cx="146" cy="268" r="4" />
        <circle cx="168" cy="272" r="4" />
        <circle cx="132" cy="276" r="3" />
      </g>
      <path d="M138 204 L124 256" stroke={SKIN_A} strokeWidth="9" strokeLinecap="round" />
      <path d="M166 204 L186 230 L196 208" fill="none" stroke={SKIN_A} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="189" y="186" width="16" height="27" rx="3" fill={INK} />
      <rect x="191.5" y="189.5" width="11" height="18" rx="1.5" className="fill-indigo-300" />
      <rect x="148" y="180" width="9" height="14" fill={SKIN_A} />
      <circle cx="152" cy="168" r="16" fill={SKIN_A} />
      <path d="M134 166 Q135 140 153 140 Q173 140 171 164 Q161 154 152 156 Q142 154 134 166Z" className="fill-orange-500" />
      <circle cx="169" cy="146" r="6" className="fill-orange-500" />
      <circle cx="147" cy="170" r="1.8" fill={INK} />
      <circle cx="158" cy="170" r="1.8" fill={INK} />
      <path d="M147 177 Q152 181 157 177" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    </g>

    {/* Technicien */}
    <g>
      <rect x="357" y="280" width="12" height="38" rx="4" className="fill-indigo-900" />
      <rect x="375" y="280" width="12" height="38" rx="4" className="fill-indigo-900" />
      <ellipse cx="362" cy="319" rx="10" ry="4" fill={INK} />
      <ellipse cx="382" cy="319" rx="10" ry="4" fill={INK} />
      <path d="M350 200 Q372 191 394 200 L397 286 L347 286 Z" className="fill-indigo-500" />
      <rect x="361" y="214" width="22" height="22" rx="3" className="fill-indigo-400" />
      <rect x="367" y="220" width="10" height="7" rx="1.5" className="fill-indigo-600" />
      <path d="M353 208 L333 186 L326 162" fill="none" stroke={SKIN_B} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M391 208 L402 254" stroke={SKIN_B} strokeWidth="10" strokeLinecap="round" />
      <rect x="388" y="254" width="42" height="28" rx="4" className="fill-rose-500" />
      <rect x="388" y="262" width="42" height="4" className="fill-rose-700/60" />
      <path d="M400 254 v-7 h18 v7" fill="none" strokeWidth="4" className="stroke-rose-700" />
      <rect x="368" y="180" width="9" height="14" fill={SKIN_B} />
      <circle cx="372" cy="168" r="16" fill={SKIN_B} />
      <path d="M354 166 Q354 143 372 143 Q390 143 390 166 Z" className="fill-yellow-400" />
      <rect x="350" y="162" width="44" height="6" rx="3" className="fill-yellow-500" />
      <circle cx="367" cy="173" r="1.8" fill={INK} />
      <circle cx="378" cy="173" r="1.8" fill={INK} />
      <path d="M367 180 Q372 184 377 180" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    </g>

    {/* Badges flottants */}
    <g className="animate-float motion-reduce:animate-none">
      <rect x="226" y="62" width="62" height="38" rx="13" className="fill-white" />
      <path d="M244 98 l-6 12 l14 -10z" className="fill-white" />
      <circle cx="243" cy="81" r="4" className="fill-indigo-500" />
      <circle cx="257" cy="81" r="4" className="fill-indigo-400" />
      <circle cx="271" cy="81" r="4" className="fill-indigo-300" />
    </g>
    <g className="animate-float-slow motion-reduce:animate-none" style={{ animationDelay: '1.2s' }}>
      <path d="M96 70 a18 18 0 0 1 36 0 c0 14 -18 32 -18 32 s-18 -18 -18 -32z" className="fill-orange-400" />
      <circle cx="114" cy="70" r="7" className="fill-white" />
    </g>
    <g className="animate-float motion-reduce:animate-none" style={{ animationDelay: '0.6s' }}>
      <circle cx="432" cy="110" r="20" className="fill-emerald-500" />
      <path d="M423 110 l6 6 l12 -13" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>
);

export default HeroScene;
