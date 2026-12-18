import { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, Database, RefreshCw, Server, Sparkles } from 'lucide-react';
import { signInWithGoogle } from '../firebase/authService';
import { firebaseConfig } from '../firebase/firebase';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';
import { apiRequest } from '../services/apiClient';

export default function FoundationPage({ title }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');
  const [tokenResult, setTokenResult] = useState(null);
  const [tokenError, setTokenError] = useState('');

  const cloudinaryCloud = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const cloudinaryPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

  async function checkBackendHealth() {
    setHealthError('');
    try {
      const data = await apiRequest('/health');
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setHealthError(err.message);
    }
  }

  async function verifyBackendToken() {
    setTokenError('');
    setTokenResult(null);
    try {
      const data = await apiRequest('/auth/me');
      setTokenResult(data);
    } catch (err) {
      setTokenError(err.message);
    }
  }

  useEffect(() => {
    checkBackendHealth();
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title || t('foundation.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t('foundation.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={checkBackendHealth}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          {t('common.refresh')}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Server className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-semibold">{t('foundation.backendStatus')}</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                health
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
              }`}
            >
              {health ? t('common.connected') : t('common.disconnected')}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {health
              ? `${health.app} — Project: ${health.firebase_project}`
              : healthError || 'FastAPI server not reachable on port 8000'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <h2 className="font-semibold">{t('foundation.firebaseStatus')}</h2>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              {t('common.connected')}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Project ID: <code>{firebaseConfig.projectId}</code>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Cloud className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h2 className="font-semibold">{t('foundation.cloudinaryStatus')}</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                cloudinaryCloud && cloudinaryPreset
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
              }`}
            >
              {cloudinaryCloud && cloudinaryPreset
                ? t('common.connected')
                : t('common.disconnected')}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Cloud: <code>{cloudinaryCloud || 'missing'}</code> | Preset:{' '}
            <code>{cloudinaryPreset || 'missing'}</code>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              <h2 className="font-semibold">{t('foundation.geminiStatus')}</h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {t('common.notConfigured')}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {t('brand.tagline')}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">{t('foundation.tokenTest')}</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {user ? user.email : t('foundation.signInHint')}
            </p>
          </div>
          <div className="flex gap-2">
            {!user ? (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
              >
                {t('common.signInGoogle')}
              </button>
            ) : (
              <button
                type="button"
                onClick={verifyBackendToken}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
              >
                <CheckCircle2 className="h-4 w-4" />
                {t('foundation.tokenTest')}
              </button>
            )}
          </div>
        </div>

        {tokenResult && (
          <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            <p className="font-medium">{t('foundation.tokenSuccess')}</p>
            <p className="mt-1">
              UID: <code>{tokenResult.uid}</code> | Role:{' '}
              <code>{tokenResult.role}</code>
            </p>
          </div>
        )}
        {tokenError && (
          <div className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
            {tokenError}
          </div>
        )}
      </div>
    </div>
  );
}
