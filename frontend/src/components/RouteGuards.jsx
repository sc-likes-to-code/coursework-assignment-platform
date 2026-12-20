import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

export const homeFor = (user) => (user.role === 'admin' ? '/admin' : '/assignments');

// Requires login and (optionally) a specific role; otherwise redirects.
export function RequireRole({ role }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner className="min-h-screen items-center" />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

// Login/register pages bounce logged-in users to their home.
export function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner className="min-h-screen items-center" />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}
