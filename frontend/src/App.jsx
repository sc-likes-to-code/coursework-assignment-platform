import { Route, Routes } from 'react-router-dom';
import { GuestOnly, Home } from './components/RouteGuards';
import { LoginPage, RegisterPage } from './pages/AuthPages';

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
