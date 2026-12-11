import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { setSeo } from '../../services/seo';
import { useAuth } from './context';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { signIn, signUp, signInGoogle, backend } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [minor, setMinor] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const next = params.get('next') || '/';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'register') await signUp({ email, password, displayName, minor });
      else await signIn({ email, password });
      navigate(next, { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('authError'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    setSeo({ title: `${mode === 'login' ? t('login') : t('register')} — Dounao`, description: t('authIntro') });
  }, [mode, t]);

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-sm flex-col justify-center gap-5 px-4 py-8">
      <div>
        <h1 className="text-2xl font-black">{mode === 'login' ? t('login') : t('register')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('authIntro')}</p>
      </div>

      {backend === 'demo' && (
        <p className="rounded-xl border border-amber-700 bg-amber-950/40 p-3 text-xs text-amber-200">
          {t('demoMode')}
        </p>
      )}

      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
        {mode === 'register' && (
          <input
            aria-label={t('displayName')}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm"
            placeholder={t('displayName')}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        )}
        <input
          aria-label={t('email')}
          type="email"
          required
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm"
          placeholder={t('email')}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <input
          aria-label={t('password')}
          type="password"
          required
          minLength={6}
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm"
          placeholder={t('password')}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {mode === 'register' && (
          <label className="flex items-start gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={minor}
              onChange={(event) => setMinor(event.target.checked)}
              className="mt-0.5"
            />
            <span>{t('minorRegister')}</span>
          </label>
        )}
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-indigo-500 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {mode === 'login' ? t('login') : t('register')}
        </button>
      </form>

      {backend === 'firebase' && (
        <button
          type="button"
          onClick={() => void signInGoogle().then(() => navigate(next, { replace: true }))}
          className="rounded-full border border-slate-700 px-5 py-3 text-sm"
        >
          {t('googleSignIn')}
        </button>
      )}

      <button
        type="button"
        onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
        className="text-xs text-slate-400 underline"
      >
        {mode === 'login' ? t('noAccount') : t('hasAccount')}
      </button>
      <Link to="/" className="text-center text-xs text-slate-500">{t('feed')}</Link>
    </main>
  );
}
