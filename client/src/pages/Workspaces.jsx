import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import AuthForm from '../components/AuthForm';
import { useAuth } from '../context/useAuth';

export default function Workspaces() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ['workspaces', user.id];
  const { data, isPending, error } = useQuery({
    queryKey,
    queryFn: async () => (await api.get('/workspaces')).data.workspaces,
  });

  if (isPending) return <p className="p-8 text-gray-500">Loading...</p>;
  if (error) return <p className="p-8 text-red-600">Could not load workspaces</p>;

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Your workspaces</h1>
      <ul className="mt-4 space-y-2">
        {data.map((ws) => (
          <li key={ws.id}>
            <Link to={`/workspaces/${ws.id}`} className="block rounded bg-white p-4 shadow hover:bg-blue-50">
              {ws.name}
            </Link>
          </li>
        ))}
      </ul>
      {data.length === 0 && <p className="mt-4 text-gray-500">No workspaces yet. Create one below.</p>}
      <AuthForm
        key={data.length}
        title="New workspace"
        submitLabel="Create"
        fields={[{ name: 'name', label: 'Team name', minLength: 2, maxLength: 60 }]}
        onSubmit={async (values) => {
          await api.post('/workspaces', values);
          await queryClient.invalidateQueries({ queryKey });
        }}
      />
    </main>
  );
}
