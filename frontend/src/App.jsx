import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { GuestOnly, RequireRole, homeFor } from './components/RouteGuards';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { useAuth } from './context/AuthContext';

function Home() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? homeFor(user) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
