import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Globe,
  KeyRound,
  Mail,
  Moon,
  Settings,
  Shield,
  Sun,
  Trash2,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  deleteCurrentAuthUser,
  reauthenticateCurrentUser,
  resetPassword,
} from '../../firebase/authService';
import {
  deleteAllStudentData,
  exportStudentData,
  updateUserProfile,
} from '../../firebase/firestoreService';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import { apiRequest } from '../../services/apiClient';

export default function SettingsPage() {
  const { user, role, refreshProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useTranslation();

  const [sendingReset, setSendingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');

  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const [exportError, setExportError] = useState('');

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const usesPasswordProvider = Boolean(
    user?.providerData?.some((p) => p.providerId === 'password')
  );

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

  async function handleExportData() {
    if (!user) return;
    setExportError('');
    setExportMessage('');
    setExporting(true);
    try {
      const data = await exportStudentData(user.uid);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pathwise-student-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportMessage('Your personal learning data JSON has been downloaded.');
    } catch (err) {
      setExportError(err.message || 'Failed to export student data.');
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    if (!user) return;
    setDeleteError('');

    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Type DELETE in uppercase to confirm permanent account deletion.');
      return;
    }

    setDeletingAccount(true);
    try {
      await reauthenticateCurrentUser(deletePassword);

      const cloudinaryRes = await apiRequest('/materials/delete-account-assets', {
        method: 'POST',
      });
      if (cloudinaryRes?.errors?.length > 0) {
        throw new Error(
          `Could not remove all uploaded files (${cloudinaryRes.errors.join(', ')}). Please retry.`
        );
      }

      const fsRes = await deleteAllStudentData(user.uid);
      if (fsRes.failedCollections.length > 0) {
        throw new Error(
          `Some records could not be deleted (${fsRes.failedCollections.join(', ')}). Please retry before removing login.`
        );
      }

      await deleteCurrentAuthUser();
    } catch (err) {
      setDeleteError(
        err.message || 'Account deletion failed. Please verify your credentials and try again.'
      );
    } finally {
      setDeletingAccount(false);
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
          Manage theme, language preferences, password recovery, data export, and account deletion.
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
              <label htmlFor="settings-language" className="font-semibold">
                {t('common.language')}
              </label>
              <p className="text-xs text-slate-500">
                English, తెలుగు (Telugu), and हिन्दी (Hindi).
              </p>
            </div>
          </div>
          <select
            id="settings-language"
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

        {/* Student Data Export */}
        <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-sky-500" />
              <div>
                <p className="font-semibold">Download My Data</p>
                <p className="text-xs text-slate-500">
                  Export your profile, subjects, study plans, assessments, materials metadata, and notifications as JSON.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Exporting...' : 'Download JSON'}
            </button>
          </div>
          {exportMessage && (
            <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
              {exportMessage}
            </div>
          )}
          {exportError && (
            <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">
              {exportError}
            </div>
          )}
        </div>

        <div className="flex items-start gap-2.5 border-b border-slate-200 pb-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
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

        {/* Self-Service Account Deletion */}
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900/60 dark:bg-rose-950/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
                  Delete Account
                </p>
                <p className="text-xs text-rose-700/90 dark:text-rose-300/80">
                  Permanently remove your PathWise profile, study records, uploaded PDFs, and login.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowDeleteConfirm((prev) => !prev);
                setDeleteError('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {showDeleteConfirm ? 'Cancel' : 'Delete Account'}
            </button>
          </div>

          {showDeleteConfirm && (
            <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3 border-t border-rose-200 pt-3 dark:border-rose-900/60">
              {deleteError && (
                <div role="alert" className="rounded-lg bg-rose-100 px-3 py-2 text-xs text-rose-800 dark:bg-rose-950 dark:text-rose-200">
                  {deleteError}
                </div>
              )}

              {usesPasswordProvider && (
                <div>
                  <label htmlFor="delete-account-password" className="mb-1 block text-xs font-medium text-rose-900 dark:text-rose-200">
                    Current Password (required for reauthentication)
                  </label>
                  <input
                    id="delete-account-password"
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs dark:border-rose-800 dark:bg-slate-950"
                  />
                </div>
              )}

              <div>
                <label htmlFor="delete-account-confirm" className="mb-1 block text-xs font-medium text-rose-900 dark:text-rose-200">
                  Type <code>DELETE</code> to confirm permanent deletion
                </label>
                <input
                  id="delete-account-confirm"
                  type="text"
                  required
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-mono dark:border-rose-800 dark:bg-slate-950"
                />
              </div>

              <button
                type="submit"
                disabled={deletingAccount}
                className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
              >
                {deletingAccount
                  ? 'Deleting account & files...'
                  : 'Permanently Delete My Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
