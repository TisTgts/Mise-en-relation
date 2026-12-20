import React from 'react';
import { Link } from 'react-router-dom';

const PhoneVerificationStatus = ({ user }) => {
  if (!user?.telephone) return null;
  if (user.telephone_verifie) {
    return <p className="mt-1 text-xs font-medium text-emerald-600">Numéro confirmé</p>;
  }
  return (
    <p className="mt-1 text-xs text-amber-700">
      Numéro non confirmé ·{' '}
      <Link
        to="/confirm-email?mode=sms"
        state={{ mode: 'sms' }}
        className="font-semibold text-indigo-600 hover:text-indigo-700"
      >
        Confirmer par SMS
      </Link>
    </p>
  );
};

export default PhoneVerificationStatus;
