import React from 'react';

/**
 * Icône « argent » pour le franc CFA (XOF) : un F barré (façon ₣) dans une pièce.
 * Même style que les icônes Feather (trait, pas de remplissage), donc compatible
 * avec les classes `h-* w-*` et `text-*` existantes.
 */
const FcfaIcon = ({ size = '1em', className, title, ...rest }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : true}
    aria-label={title}
    focusable="false"
    {...rest}
  >
    {title ? <title>{title}</title> : null}
    <circle cx="12" cy="12" r="10" />
    <path d="M10 7.5h5.5" />
    <path d="M10 7.5V17" />
    <path d="M10 11.5h4" />
    <path d="M7.5 14h5.5" />
  </svg>
);

export default FcfaIcon;
