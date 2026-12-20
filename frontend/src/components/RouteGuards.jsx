import { Navigate, Outlet } from 'react-router-dom';
import { LogoMark } from './Logo';
import { useAuth } from '../context/AuthContext';

export const homeFor = (user) => (user.role === 'admin' ? '/admin' : '/assignments');

function Booting() {
  return (
    <div className="fade-in flex min-h-screen items-center justify-center text-accent" role="status" aria-label="Loading">
      <LogoMark size={40} className="animate-pulse" />
    </div>
  );
}

// Requires login and (optionally) a specific role; otherwise redirects.
export function RequireRole({ role }) {
  const { user, loading } = useAuth();
  if (loading) return <Booting />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

// Login/register pages bounce logged-in users to their home.
export function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return <Booting />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}
