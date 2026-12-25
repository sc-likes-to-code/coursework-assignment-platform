import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { GuestOnly, Home, RequireRole } from './components/RouteGuards';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import ProfessorDashboard from './pages/professor/DashboardPage';
import ProfessorCourse from './pages/professor/CoursePage';
import ProfessorAssignment from './pages/professor/AssignmentPage';
import { EditAssignmentPage, NewAssignmentPage } from './pages/professor/AssignmentFormPage';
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

      <Route element={<RequireRole role="professor" />}>
        <Route path="/professor" element={<Layout />}>
          <Route index element={<ProfessorDashboard />} />
          <Route path="courses/:id" element={<ProfessorCourse />} />
          <Route path="courses/:id/assignments/new" element={<NewAssignmentPage />} />
          <Route path="assignments/:id" element={<ProfessorAssignment />} />
          <Route path="assignments/:id/edit" element={<EditAssignmentPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Home />} />
    </Routes>
  );
}
