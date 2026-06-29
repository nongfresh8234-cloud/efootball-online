import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import AuthPage from './pages/AuthPage';
import TopUpPage from './pages/TopUpPage';
import FindRoomPage from './pages/FindRoomPage';
import CreateRoomPage from './pages/CreateRoomPage';
import RoomDetailPage from './pages/RoomDetailPage';
import HistoryPage from './pages/HistoryPage';
import AdminDashboard from './pages/AdminDashboard';
import WalletPage from './pages/WalletPage';
import HelpPage from './pages/HelpPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import FeesPage from './pages/FeesPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-page"><span className="loading-spinner" style={{ width: '40px', height: '40px' }} /></div>;
  if (!user) return <Navigate to="/auth" />;
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-page"><span className="loading-spinner" style={{ width: '40px', height: '40px' }} /></div>;
  if (!user || user.role !== 'admin') return <Navigate to="/" />;
  return <>{children}</>;
}

function AppLayout() {
  const location = useLocation();
  const isAuthPage = location.pathname === '/auth';
  const isForgotPage = location.pathname === '/forgot-password';

  if (isAuthPage) {
    return <AuthPage />;
  }

  if (isForgotPage) {
    return <ForgotPasswordPage />;
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="app-main">
        <Navbar />
        <div className="app-content">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/find-room" element={<FindRoomPage />} />
            <Route path="/create-room" element={<ProtectedRoute><CreateRoomPage /></ProtectedRoute>} />
            <Route path="/topup" element={<ProtectedRoute><TopUpPage /></ProtectedRoute>} />
            <Route path="/room/:id" element={<RoomDetailPage />} />
            <Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
            <Route path="/wallet" element={<ProtectedRoute><WalletPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfileSettingsPage /></ProtectedRoute>} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/fees" element={<FeesPage />} />
            <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/*" element={<AppLayout />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
