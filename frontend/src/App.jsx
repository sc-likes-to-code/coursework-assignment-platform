import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { GuestOnly, Home, RequireRole } from './components/RouteGuards';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import StudentDashboard from './pages/student/DashboardPage';
import StudentCourse from './pages/student/CoursePage';
import StudentAssignment from './pages/student/AssignmentPage';
import StudentGroups from './pages/student/GroupsPage';

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<RequireRole role="student" />}>
        <Route path="/student" element={<Layout />}>
          <Route index element={<StudentDashboard />} />
          <Route path="courses/:id" element={<StudentCourse />} />
          <Route path="assignments/:id" element={<StudentAssignment />} />
          <Route path="groups" element={<StudentGroups />} />
        </Route>
      </Route>

      <Route path="*" element={<Home />} />
    </Routes>
  );
}
