import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

export default function Home() {
  const { user } = useAuth();
  return (
    <main className="mx-auto mt-24 max-w-xl text-center">
      <h1 className="text-4xl font-bold">Track your team's work</h1>
      <p className="mt-4 text-gray-600">Issues, a live Kanban board and progress for small dev teams.</p>
      <Link to={user ? '/workspaces' : '/signup'} className="mt-6 inline-block rounded bg-blue-600 px-5 py-2 text-white">
        {user ? 'Go to your workspaces' : 'Get started'}
      </Link>
    </main>
  );
}
