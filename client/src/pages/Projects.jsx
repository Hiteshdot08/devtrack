import PageError from '../components/PageError';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import AuthForm from '../components/AuthForm';
import { useAuth } from '../context/useAuth';

export default function Projects() {
  const { workspaceId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const url = `/workspaces/${workspaceId}/projects`;
  const queryKey = ['projects', workspaceId, user.id];
  const { data, isPending, error } = useQuery({
    queryKey,
    queryFn: async () => (await api.get(url)).data.projects,
  });

  if (isPending) return <p className="p-8 text-gray-500">Loading...</p>;
  if (error) return <PageError message="Workspace not found" />;

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Projects</h1>
      <Link to="members" className="text-blue-600">Manage members</Link>
      <ul className="mt-4 space-y-2">
        {data.map((project) => (
          <li key={project.id} className="rounded bg-white p-4 shadow">
            <span className="mr-2 font-mono text-sm text-blue-600">{project.key}</span>
            <Link to={`projects/${project.id}`} className="hover:underline">{project.name}</Link>
          </li>
        ))}
      </ul>
      {data.length === 0 && <p className="mt-4 text-gray-500">No projects yet.</p>}
      <AuthForm
        key={data.length}
        title="New project"
        submitLabel="Create"
        fields={[
          { name: 'name', label: 'Project name' },
          { name: 'key', label: 'Key (2 to 6 letters)', pattern: '[A-Za-z]{2,6}' },
        ]}
        onSubmit={async ({ name, key }) => {
          await api.post(url, { name, key: key.toUpperCase() });
          await queryClient.invalidateQueries({ queryKey });
        }}
      />
    </main>
  );
}
