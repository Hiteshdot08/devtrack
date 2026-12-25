import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import { GuestOnly, ProtectedRoute } from './components/RouteGuards';
import Home from './pages/Home';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import ForgotPassword from './pages/ForgotPassword';
import Signup from './pages/Signup';
import VerifyOtp from './pages/VerifyOtp';
import Workspaces from './pages/Workspaces';
import Projects from './pages/Projects';
import Board from './pages/Board';
import Members from './pages/Members';
import Dashboard from './pages/Dashboard';
import MyIssues from './pages/MyIssues';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/verify-otp" element={<VerifyOtp />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/workspaces" element={<Workspaces />} />
          <Route path="/my-issues" element={<MyIssues />} />
          <Route path="/workspaces/:workspaceId" element={<Projects />} />
          <Route path="/workspaces/:workspaceId/members" element={<Members />} />
          <Route path="/workspaces/:workspaceId/projects/:projectId" element={<Board />} />
          <Route path="/workspaces/:workspaceId/projects/:projectId/dashboard" element={<Dashboard />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}
