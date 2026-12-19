import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import PathWiseLogo from './PathWiseLogo';

export default function RoleRoute({ allowedRole }) {
  const { role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <PathWiseLogo variant="full" size="large" className="animate-pulse" />
      </div>
    );
  }

  if (role !== allowedRole) {
    return <Navigate to="/student/overview" replace />;
  }

  return <Outlet />;
}
