import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiMail, FiShield, FiSmartphone } from 'react-icons/fi';
import AuthLayout from '../components/auth/AuthLayout';
import AuthError from '../components/auth/AuthError';
import { inputWithIconClass, labelClass, primaryBtnClass } from '../components/auth/authUi';
import authService from '../services/authService';
import { useAuth } from '../contexts/AuthContext';

const codeInputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center text-lg tracking-[0.35em] focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

const linkBtnClass =
  'w-full text-sm font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50';

const onlyDigits = (value) => value.replace(/\D/g, '').slice(0, 6);

const ConfirmEmail = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateUser } = useAuth();
  const initialMode =
    location.state?.mode === 'sms' || new URLSearchParams(location.search).get('mode') === 'sms'
      ? 'sms'
      : 'email';
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState(location.state?.email || user?.email || '');
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [code, setCode] = useState(initialMode === 'email' ? location.state?.devCode || '' : '');
  const [smsSent, setSmsSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState(
    initialMode === 'email'
      ? location.state?.message || 'Saisissez le code reçu par e-mail pour confirmer votre compte.'
      : ''
  );

  const nextPath =
    location.state?.next ||
    (user?.type_utilisateur === 'fournisseur'
      ? '/fournisseur/dashboard'
      : user?.type_utilisateur === 'client'
        ? '/client/dashboard'
        : '/login');

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setCode('');
    setError('');
    setInfo(
      next === 'email'
        ? 'Saisissez le code reçu par e-mail pour confirmer votre compte.'
        : 'Recevez un code à 6 chiffres par SMS sur votre téléphone.'
    );
  };

  const handleEmailSubmit = async (e) => {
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

  const handleEmailResend = async () => {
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

  const handleSmsSend = async () => {
    setError('');
    setInfo('');
    if (!telephone.trim()) {
      setError('Indiquez votre numéro de téléphone.');
      return;
    }
    setResending(true);
    try {
      const data = await authService.requestPhoneVerification(telephone.trim());
      if (data.user && updateUser) updateUser(data.user);
      setSmsSent(true);
      setInfo(
        data.dev_code
          ? `${data.message || 'Code envoyé.'} Code (dev) : ${data.dev_code}`
          : data.message || 'Code envoyé par SMS.'
      );
      if (data.dev_code) setCode(data.dev_code);
    } catch (err) {
      setError(err.message || "Le SMS n'a pas pu être envoyé.");
    } finally {
      setResending(false);
    }
  };

  const handleSmsSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!code.trim()) {
      setError('Le code est requis.');
      return;
    }
    setLoading(true);
    try {
      const data = await authService.confirmPhone(code.trim());
      if (data.user && updateUser) updateUser(data.user);
      setInfo(data.message || 'Numéro confirmé.');
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Confirmation impossible.');
    } finally {
      setLoading(false);
    }
  };

  const tabClass = (active) =>
    `flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${
      active ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
    }`;

  return (
    <AuthLayout
      badge="Sécurité"
      title="Confirmez votre compte"
      description="Confirmez votre compte par e-mail ou par SMS avec un code à 6 chiffres."
      formTitle="Confirmation"
      formSubtitle={
        mode === 'email'
          ? 'Entrez le code reçu dans votre boîte mail.'
          : 'Entrez le code reçu par SMS.'
      }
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
      <div className="mb-5 flex gap-1 rounded-lg bg-slate-100 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'email'}
          className={tabClass(mode === 'email')}
          onClick={() => switchMode('email')}
        >
          <FiMail className="h-4 w-4" /> Par e-mail
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'sms'}
          className={tabClass(mode === 'sms')}
          onClick={() => switchMode('sms')}
        >
          <FiSmartphone className="h-4 w-4" /> Par SMS
        </button>
      </div>

      {error ? (
        <div className="mb-5">
          <AuthError message={error} />
        </div>
      ) : null}
      {info ? (
        <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {info}
        </div>
      ) : null}

      {mode === 'email' ? (
        <form className="space-y-5" onSubmit={handleEmailSubmit} noValidate>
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
              onChange={(e) => setCode(onlyDigits(e.target.value))}
              className={codeInputClass}
              placeholder="000000"
              required
            />
          </div>
          <button type="submit" disabled={loading} className={primaryBtnClass}>
            {loading ? 'Confirmation…' : 'Confirmer mon e-mail'}
          </button>
          <button type="button" onClick={handleEmailResend} disabled={resending} className={linkBtnClass}>
            {resending ? 'Envoi…' : 'Renvoyer le code'}
          </button>
        </form>
      ) : !user ? (
        <div className="space-y-4 text-sm text-slate-600">
          <p>Connectez-vous pour recevoir un code de confirmation par SMS.</p>
          <Link to="/login" className={`${primaryBtnClass} block text-center`}>
            Se connecter
          </Link>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={handleSmsSubmit} noValidate>
          <div>
            <label htmlFor="telephone" className={labelClass}>
              Numéro de téléphone
            </label>
            <div className="relative">
              <FiSmartphone className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="telephone"
                type="tel"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                className={inputWithIconClass}
                autoComplete="tel"
                placeholder="+228 90 00 00 00"
                required
              />
            </div>
          </div>
          {smsSent ? (
            <>
              <div>
                <label htmlFor="sms-code" className={labelClass}>
                  Code reçu par SMS
                </label>
                <input
                  id="sms-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(onlyDigits(e.target.value))}
                  className={codeInputClass}
                  placeholder="000000"
                  required
                />
              </div>
              <button type="submit" disabled={loading} className={primaryBtnClass}>
                {loading ? 'Confirmation…' : 'Confirmer mon numéro'}
              </button>
              <button type="button" onClick={handleSmsSend} disabled={resending} className={linkBtnClass}>
                {resending ? 'Envoi…' : 'Renvoyer le code'}
              </button>
            </>
          ) : (
            <button type="button" onClick={handleSmsSend} disabled={resending} className={primaryBtnClass}>
              {resending ? 'Envoi…' : 'Recevoir le code par SMS'}
            </button>
          )}
        </form>
      )}
    </AuthLayout>
  );
};

export default ConfirmEmail;
