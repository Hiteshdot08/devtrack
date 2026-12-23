import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import { GuestOnly, ProtectedRoute } from './components/RouteGuards';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import VerifyOtp from './pages/VerifyOtp';
import Workspaces from './pages/Workspaces';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/verify-otp" element={<VerifyOtp />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/workspaces" element={<Workspaces />} />
        </Route>
      </Routes>
    </div>
  );
}
