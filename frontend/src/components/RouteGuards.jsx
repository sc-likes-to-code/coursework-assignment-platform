import { Navigate, Outlet } from 'react-router-dom';
import { LogoMark } from './Logo';
import { useAuth } from '../context/AuthContext';

function Booting() {
  return (
    <div className="fade-in flex min-h-screen items-center justify-center text-accent" role="status" aria-label="Loading">
      <LogoMark size={40} className="animate-pulse" />
    </div>
  );
}

// Requires a signed-in user with this role; otherwise redirects.
export function RequireRole({ role }) {
  const { user, home, loading } = useAuth();
  if (loading) return <Booting />;
  if (user?.role !== role) return <Navigate to={home} replace />;
  return <Outlet />;
}

// Signed-in users skip login and register. This is also what redirects by role right after signing in.
export function GuestOnly() {
  const { user, home, loading } = useAuth();
  if (loading) return <Booting />;
  if (user) return <Navigate to={home} replace />;
  return <Outlet />;
}

export function Home() {
  const { home, loading } = useAuth();
  return loading ? <Booting /> : <Navigate to={home} replace />;
}
