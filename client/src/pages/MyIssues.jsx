import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

const STATUS = { todo: 'To do', in_progress: 'In progress', in_review: 'In review' };

export default function MyIssues() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['my-issues'],
    queryFn: async () => (await api.get('/me/issues')).data,
  });

  if (isPending) return <p className="mt-10 text-center">Loading...</p>;
  if (isError) return <p className="mt-10 text-center text-red-600">Could not load your issues.</p>;

  const today = new Date().toISOString().slice(0, 10);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold">My Issues</h1>
      <p className={data.overdueCount ? 'mt-1 text-red-600' : 'mt-1 text-gray-600'}>
        {data.overdueCount} overdue
      </p>
      {data.items.length === 0 && <p className="mt-6 text-gray-600">Nothing is assigned to you.</p>}
      <ul className="mt-4 space-y-2">
        {data.items.map((issue) => {
          const due = issue.dueDate?.slice(0, 10);
          const overdue = due && due < today;
          return (
            <li key={issue.id}>
              <Link
                to={`/workspaces/${issue.workspaceId}/projects/${issue.projectId}`}
                className={`block rounded bg-white p-3 shadow-sm ${overdue ? 'border-l-4 border-red-500' : ''}`}
              >
                <span className="text-xs text-blue-600">{issue.project.key}-{issue.number}</span>
                <p>{issue.title}</p>
                <p className="text-xs text-gray-500">
                  {issue.workspace.name} · {STATUS[issue.status]} · {issue.priority}
                  {due && <span className={overdue ? 'text-red-600' : ''}> · Due {due}</span>}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
