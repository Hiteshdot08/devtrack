import { Link } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import { useAuth } from '../context/useAuth';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user, loading, logout } = useAuth();

  return (
    <nav className="flex items-center justify-between border-b bg-white px-6 py-3">
      <Link to="/" className="text-xl font-bold text-blue-600">DevTrack</Link>
      {!loading && (
        <div className="flex items-center gap-4">
          <ThemeToggle />
          {user ? (
            <>
              <NotificationBell />
              <Link to="/my-issues" className="text-blue-600">My Issues</Link>
              <span className="hidden sm:inline">{user.name}</span>
              <button onClick={logout} className="cursor-pointer text-blue-600">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/signup" className="rounded bg-blue-600 px-3 py-1.5 text-white">Sign up</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
