import { useState } from 'react';
import { Globe, KeyRound, Mail, Moon, Settings, Shield, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { resetPassword } from '../../firebase/authService';
import { updateUserProfile } from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

export default function SettingsPage() {
  const { user, role, refreshProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useTranslation();

  const [sendingReset, setSendingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');

  async function handleLanguageChange(nextLang) {
    setLanguage(nextLang);
    if (user) {
      try {
        await updateUserProfile(user.uid, { preferredLanguage: nextLang });
        await refreshProfile(user);
      } catch {
        // Local preference is already persisted in localStorage
      }
    }
  }

  async function handleForgotPasswordClick() {
    setResetError('');
    setResetMessage('');

    if (!user?.email) {
      setResetError('No email address is associated with this account.');
      return;
    }

    setSendingReset(true);
    try {
      await resetPassword(user.email);
      setResetMessage(
        `Reset password link sent successfully to ${user.email}.`
      );
    } catch (err) {
      setResetError(err.message || 'Could not send password reset email.');
    } finally {
      setSendingReset(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <Settings className="h-6 w-6 text-indigo-600" />
          {t('nav.settings')}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage theme, language preferences, password recovery, and connected services.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <p className="font-semibold">Appearance</p>
            <p className="text-xs text-slate-500">
              Switch between light and dark themes.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                theme === 'light'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              {t('common.lightMode')}
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                theme === 'dark'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              {t('common.darkMode')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-indigo-500" />
            <div>
              <p className="font-semibold">{t('common.language')}</p>
              <p className="text-xs text-slate-500">
                English, తెలుగు (Telugu), and हिन्दी (Hindi).
              </p>
            </div>
          </div>
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        {/* Forgot / Reset Password */}
        <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-amber-500" />
              <div>
                <p className="font-semibold">{t('auth.forgotPassword')}</p>
                <p className="text-xs text-slate-500">
                  Send a password reset link to your email to update your password in Firebase.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={sendingReset}
              onClick={handleForgotPasswordClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              {sendingReset ? 'Sending...' : t('auth.forgotPassword')}
            </button>
          </div>

          {resetMessage && (
            <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
              {resetMessage}
            </div>
          )}
          {resetError && (
            <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">
              {resetError}
            </div>
          )}
        </div>

        <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          <div>
            <p className="font-semibold">Account & Integrations</p>
            <p className="mt-1">
              Signed in as <strong>{user?.email}</strong> (Role: <code>{role}</code>)
            </p>
            <p className="mt-1 text-slate-500">
              Active: Firebase Auth, Cloud Firestore, Cloudinary, Gemini AI.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
