import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { GuestOnly, RequireRole, homeFor } from './components/RouteGuards';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import AssignmentsPage from './pages/student/AssignmentsPage';
import GroupsPage from './pages/student/GroupsPage';
import DashboardPage from './pages/admin/DashboardPage';
import AssignmentsListPage from './pages/admin/AssignmentsListPage';
import AssignmentFormPage from './pages/admin/AssignmentFormPage';
import AssignmentTrackingPage from './pages/admin/AssignmentTrackingPage';
import { AdminGroupsPage, AdminStudentsPage } from './pages/admin/GroupsAndStudentsPages';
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

      <Route element={<RequireRole role="student" />}>
        <Route element={<Layout />}>
          <Route path="/assignments" element={<AssignmentsPage />} />
          <Route path="/groups" element={<GroupsPage />} />
        </Route>
      </Route>

      <Route element={<RequireRole role="admin" />}>
        <Route element={<Layout />}>
          <Route path="/admin" element={<DashboardPage />} />
          <Route path="/admin/assignments" element={<AssignmentsListPage />} />
          <Route path="/admin/assignments/new" element={<AssignmentFormPage />} />
          <Route path="/admin/assignments/:id" element={<AssignmentTrackingPage />} />
          <Route path="/admin/assignments/:id/edit" element={<AssignmentFormPage />} />
          <Route path="/admin/groups" element={<AdminGroupsPage />} />
          <Route path="/admin/students" element={<AdminStudentsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Home />} />
    </Routes>
  );
}
