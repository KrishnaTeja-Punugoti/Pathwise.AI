import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import PathWiseLogo from '../../components/common/PathWiseLogo';
import { useTheme } from '../../context/ThemeContext';
import { signInWithGoogle, signUpWithEmail } from '../../firebase/authService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiRequest } from '../../services/apiClient';

function formatTimer(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function RegisterPage() {
  const { user, otpVerified, markOtpVerified, refreshProfile, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useTranslation();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!otpStep || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpStep, secondsLeft]);

  if (!loading && user && otpVerified) {
    return <Navigate to="/student/overview" replace />;
  }

  if (!loading && user && !otpVerified) {
    return <Navigate to="/login" replace />;
  }

  async function requestOtp() {
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setOtpStep(true);
      setOtp('');
      setSecondsLeft(res.expiresInSeconds || 300);
      setNotice(res.detail || `OTP sent to ${email.trim()}. Valid for 5 minutes.`);
    } catch (err) {
      setError(err.message || 'Could not send OTP.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!otpStep) {
      await requestOtp();
      return;
    }

    if (secondsLeft <= 0) {
      setError('OTP has expired after 5 minutes. Please click Resend OTP.');
      return;
    }

    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
      });
      const createdUser = await signUpWithEmail(
        email.trim(),
        password,
        displayName.trim(),
      );
      markOtpVerified(createdUser.uid);
      await refreshProfile(createdUser);
    } catch (err) {
      setError(err.message || 'Verification or registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setError('');
    setSubmitting(true);
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser?.uid) {
        markOtpVerified(signedInUser.uid);
      }
    } catch (err) {
      setError(err.message || 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 px-4 py-6 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2.5">
          <PathWiseLogo variant="full" size="small" />
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            PathWise
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label={t('common.language')}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు</option>
            <option value="hi">हिन्दी</option>
          </select>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? t('common.lightMode') : t('common.darkMode')}
          </button>
        </div>
      </header>

      <main className="mx-auto my-8 w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-indigo-950/5 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="mb-4 flex justify-center">
          <PathWiseLogo variant="full" size="medium" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {t('auth.registerTitle')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {t('brand.tagline')}
        </p>

        {error && (
          <div
            id="register-error"
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t('auth.fullName')}
            </label>
            <input
              id="register-name"
              type="text"
              required
              disabled={otpStep}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'register-error' : undefined}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              placeholder="Aarav Sharma"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t('auth.email')}
            </label>
            <input
              id="register-email"
              type="email"
              required
              disabled={otpStep}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'register-error' : undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              placeholder="student@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t('auth.password')}
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={6}
              disabled={otpStep}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'register-error' : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              placeholder="Min 6 characters"
            />
          </div>

          {otpStep && (
            <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="register-otp"
                  className="font-semibold text-indigo-900 dark:text-indigo-200"
                >
                  Enter 6-Digit Email OTP
                </label>
                <span
                  className={`font-mono font-semibold ${
                    secondsLeft > 0 ? 'text-indigo-600' : 'text-rose-600'
                  }`}
                >
                  {secondsLeft > 0
                    ? `Expires in ${formatTimer(secondsLeft)}`
                    : 'OTP Expired'}
                </span>
              </div>
              <input
                id="register-otp"
                type="text"
                required
                maxLength={6}
                pattern="\d{6}"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-center font-mono text-base tracking-widest dark:border-slate-700 dark:bg-slate-950"
                placeholder="000000"
              />
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={requestOtp}
                  className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Resend OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(false);
                    setOtp('');
                    setSecondsLeft(0);
                    setError('');
                    setNotice('');
                  }}
                  className="text-slate-500 hover:underline"
                >
                  Change Email
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
          >
            {otpStep ? 'Verify OTP & Create Account' : 'Send Verification OTP'}
          </button>
        </form>

        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogle}
          className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-900"
        >
          {t('common.signInGoogle')}
        </button>

        <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          {t('auth.hasAccount')}{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {t('common.signIn')}
          </Link>
        </p>
      </main>

      <footer className="text-center text-xs text-slate-400">
        PathWise AI
      </footer>
    </div>
  );
}
