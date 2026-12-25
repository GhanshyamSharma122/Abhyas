import { Route, Routes } from 'react-router';
import { Login } from './pages/Login';
import { NotFound } from './pages/NotFound';
import { Register } from './pages/Register';

/**
 * App routes (plan §19). Public auth screens first; protected screens are
 * added inside <ProtectedRoute><AppShell /></ProtectedRoute>.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
