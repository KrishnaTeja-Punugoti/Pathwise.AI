import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/common/ProtectedRoute';
import RoleRoute from './components/common/RoleRoute';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import StudentLayout from './layouts/StudentLayout';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import AiAssistantPage from './pages/student/AiAssistantPage';
import AssessmentsPage from './pages/student/AssessmentsPage';
import NotificationsPage from './pages/student/NotificationsPage';
import SettingsPage from './pages/student/SettingsPage';
import StudentOverviewPage from './pages/student/StudentOverviewPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import StudyHeatmapPage from './pages/student/StudyHeatmapPage';
import StudyMaterialsPage from './pages/student/StudyMaterialsPage';
import StudySyncPage from './pages/student/StudySyncPage';
import SubjectsPage from './pages/student/SubjectsPage';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRole="student" />}>
          <Route element={<StudentLayout />}>
            <Route path="/student/overview" element={<StudentOverviewPage />} />
            <Route path="/student/profile" element={<StudentProfilePage />} />
            <Route path="/student/subjects" element={<SubjectsPage />} />
            <Route path="/student/studysync" element={<StudySyncPage />} />
            <Route path="/student/studyheatmap" element={<StudyHeatmapPage />} />
            <Route path="/student/assistant" element={<AiAssistantPage />} />
            <Route path="/student/assessments" element={<AssessmentsPage />} />
            <Route path="/student/materials" element={<StudyMaterialsPage />} />
            <Route path="/student/notifications" element={<NotificationsPage />} />
            <Route path="/student/settings" element={<SettingsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
