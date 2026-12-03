import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiMail, FiShield } from 'react-icons/fi';
import AuthLayout from '../components/auth/AuthLayout';
import AuthError from '../components/auth/AuthError';
import { inputWithIconClass, labelClass, primaryBtnClass } from '../components/auth/authUi';
import authService from '../services/authService';
import { useAuth } from '../contexts/AuthContext';

const ConfirmEmail = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateUser } = useAuth();
  const [email, setEmail] = useState(location.state?.email || user?.email || '');
  const [code, setCode] = useState(location.state?.devCode || '');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(
    location.state?.message || 'Saisissez le code reçu par e-mail pour confirmer votre compte.'
  );

  const nextPath =
    location.state?.next ||
    (user?.type_utilisateur === 'fournisseur'
      ? '/fournisseur/dashboard'
      : user?.type_utilisateur === 'client'
        ? '/client/dashboard'
        : '/login');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim() || !code.trim()) {
      setError('E-mail et code sont requis.');
      return;
    }
    setLoading(true);
    try {
      const data = await authService.confirmEmail(email.trim(), code.trim());
      if (data.user && updateUser) updateUser(data.user);
      setInfo(data.message || 'Adresse e-mail confirmée.');
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Confirmation impossible.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Indiquez votre e-mail pour renvoyer le code.');
      return;
    }
    setResending(true);
    try {
      const data = await authService.requestEmailConfirmation(email.trim());
      setInfo(
        data.dev_code
          ? `${data.message || 'Code renvoyé.'} Code (dev) : ${data.dev_code}`
          : data.message || 'Si un compte non confirmé existe, un nouveau code a été envoyé.'
      );
      if (data.dev_code) setCode(data.dev_code);
    } catch (err) {
      setError(err.message || 'Renvoi impossible.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      badge="Sécurité"
      title="Confirmez votre e-mail"
      description="Un code à 6 chiffres vous a été envoyé. Confirmez pour activer pleinement votre compte."
      formTitle="Confirmation"
      formSubtitle="Entrez le code reçu dans votre boîte mail."
      features={[
        {
          icon: FiMail,
          title: 'Vérification',
          description: 'Cela protège votre compte et active les messages importants.',
        },
        {
          icon: FiShield,
          title: 'Bienvenue',
          description: 'Après confirmation, vous recevrez un message de bienvenue.',
        },
      ]}
      alternateLink={
        <p className="text-sm text-slate-600">
          Plus tard ?{' '}
          <Link to={nextPath} className="font-semibold text-indigo-600 hover:text-indigo-700">
            Continuer vers mon espace
          </Link>
        </p>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {error ? <AuthError message={error} /> : null}
        {info ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {info}
          </div>
        ) : null}
        <div>
          <label htmlFor="email" className={labelClass}>
            Adresse e-mail
          </label>
          <div className="relative">
            <FiMail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputWithIconClass}
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div>
          <label htmlFor="code" className={labelClass}>
            Code de confirmation
          </label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center text-lg tracking-[0.35em] focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            placeholder="000000"
            required
          />
        </div>
        <button type="submit" disabled={loading} className={primaryBtnClass}>
          {loading ? 'Confirmation…' : 'Confirmer mon e-mail'}
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="w-full text-sm font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
        >
          {resending ? 'Envoi…' : 'Renvoyer le code'}
        </button>
      </form>
    </AuthLayout>
  );
};

export default ConfirmEmail;
