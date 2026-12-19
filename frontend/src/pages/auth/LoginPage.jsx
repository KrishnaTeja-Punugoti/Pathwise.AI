import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck,
  Sparkles,
} from 'lucide-react';
import PathWiseLogo from '../../components/common/PathWiseLogo';
import { useTheme } from '../../context/ThemeContext';
import {
  signInWithEmail,
  signInWithGoogle,
} from '../../firebase/authService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

function GoogleIcon() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.05 21.2 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.02A7.18 7.18 0 0 1 4.65 12c0-.7.13-1.38.38-2.02V6.84H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.16l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.02 6.84l4.01 3.14c.98-2.94 3.73-5.23 6.97-5.23Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const { user, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && user) {
    return <Navigate to="/student/overview" replace />;
  }

  async function handleEmailSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signInWithEmail(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err.message || 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const highlights = [
    {
      icon: CalendarCheck,
      title: 'StudySync Planner',
      desc: 'Organize daily and weekly study schedules around your weak topics.',
    },
    {
      icon: BarChart3,
      title: 'StudyHeatmap Analytics',
      desc: 'Pinpoint strong and weak subjects across multiple assessments.',
    },
    {
      icon: Sparkles,
      title: 'AI Assistant & Chitti',
      desc: 'Learn from uploaded PDFs, get step-by-step explanations, and practice.',
    },
  ];

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 px-4 py-6 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-3">
          <PathWiseLogo variant="full" size="small" />
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-white">
              PathWise
            </span>
            <span className="block text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
              AI Personalized Learning
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label={t('common.language')}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు</option>
            <option value="hi">हिन्दी</option>
          </select>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
          </button>
        </div>
      </header>

      <main className="mx-auto my-8 grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-indigo-950/5 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
        <section className="relative flex flex-col justify-between bg-gradient-to-br from-[#060A26] via-indigo-950 to-violet-950 p-8 text-white sm:p-10 lg:col-span-7">
          <div>
            <div className="mb-6 flex items-center gap-4">
              <PathWiseLogo variant="full" size="large" className="ring-white/20" />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-indigo-50 backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  AI-Powered Personalized Learning
                </span>
                <p className="mt-2 text-xs text-indigo-200/90">
                  Official PathWise Learning Companion
                </p>
              </div>
            </div>
            <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              {t('brand.tagline')}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-indigo-100">
              Identify knowledge gaps, build smart study schedules, and master every subject with personalized AI guidance.
            </p>
          </div>

          <div className="mt-8 space-y-4">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-indigo-100/90">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col justify-center p-8 sm:p-10 lg:col-span-5">
          <div className="mx-auto w-full max-w-sm">
            <div className="flex items-center gap-3">
              <PathWiseLogo variant="full" size="medium" />
            </div>

            <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t('auth.loginTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Sign in with your email and password or Google account to access your personalized learning dashboard.
            </p>

            {error && (
              <div
                id="login-error"
                role="alert"
                className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <div className="mt-6">
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {t('auth.email')}
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950"
                    placeholder="student@example.com"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      {t('auth.password')}
                    </label>
                    <Link
                      to="/forgot-password"
                      className="rounded text-xs font-medium text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400"
                    >
                      {t('auth.forgotPassword')}
                    </Link>
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    required
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950"
                    placeholder="••••••••"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
                >
                  {submitting ? 'Signing in...' : t('common.signIn')}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-xs font-medium text-slate-400">OR</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogle}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-indigo-500/50 dark:hover:bg-slate-700/80 dark:focus-visible:ring-offset-slate-900"
              >
                <GoogleIcon />
                <span>{t('common.signInGoogle')}</span>
              </button>

              <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
                {t('auth.noAccount')}{' '}
                <Link
                  to="/register"
                  className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {t('auth.registerLink')}
                </Link>
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="text-center text-xs text-slate-400 dark:text-slate-500">
        PathWise AI — Personalized Learning Platform
      </footer>
    </div>
  );
}
