import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';
import PathWiseLogo from './PathWiseLogo';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        <PathWiseLogo variant="full" size="large" className="animate-pulse" />
        <p className="text-sm font-medium tracking-wide">{t('common.loading')}</p>
      </div>
    );
  }

  return user ? <Outlet /> : <Navigate to="/" replace />;
}
