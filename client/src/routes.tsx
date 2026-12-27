import { Route, Routes } from 'react-router';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Dashboard } from './pages/Dashboard';
import { Learn } from './pages/Learn';
import { Login } from './pages/Login';
import { NewSet } from './pages/NewSet';
import { NotFound } from './pages/NotFound';
import { QuizDetail } from './pages/QuizDetail';
import { QuizPlay } from './pages/QuizPlay';
import { QnaDetail } from './pages/QnaDetail';
import { QnaPractice } from './pages/QnaPractice';
import { Mistakes } from './pages/Mistakes';
import { Viva } from './pages/Viva';
import { Register } from './pages/Register';
import { Settings } from './pages/Settings';
import { LearningPathPage } from './pages/LearningPath';
import { TutorPage } from './pages/Tutor';

/**
 * App routes (plan §19). Public auth screens are outside the shell; every
 * other screen sits inside ProtectedRoute + AppShell.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/quizzes/new" element={<NewSet kind="quiz" />} />
        <Route path="/qna/new" element={<NewSet kind="qna" />} />
        <Route path="/quizzes/:id" element={<QuizDetail />} />
        <Route path="/quizzes/:id/play" element={<QuizPlay />} />
        <Route path="/qna/:id" element={<QnaDetail />} />
        <Route path="/qna/:id/practice" element={<QnaPractice />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/mistakes" element={<Mistakes />} />
        <Route path="/viva/:id" element={<Viva />} />
        <Route path="/paths/:id" element={<LearningPathPage />} />
        <Route path="/tutor/:id" element={<TutorPage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
