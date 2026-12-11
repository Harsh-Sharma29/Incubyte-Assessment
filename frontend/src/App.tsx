import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminRoute } from './routes/AdminRoute';
import { ProtectedRoute } from './routes/ProtectedRoute';

export function AppRoutes() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Navigate to="/events" replace />} />
            <Route
              path="/events"
              element={
                <AppLayout>
                  <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
                </AppLayout>
              }
            />
            <Route
              path="/bookings"
              element={
                <AppLayout>
                  <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
                </AppLayout>
              }
            />
          </Route>

          <Route element={<AdminRoute />}>
            <Route
              path="/admin/events"
              element={
                <AppLayout>
                  <h1 className="text-2xl font-bold text-slate-900">Admin Event Management</h1>
                </AppLayout>
              }
            />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
