import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import useLiveUpdates from '../hooks/useLiveUpdates';

const LABELS = { todo: 'To do', in_progress: 'In progress', in_review: 'In review', done: 'Done' };
const BLUE = '#2a78d6';

const lastDays = (count) =>
  Array.from({ length: count }, (_, i) =>
    new Date(Date.now() - (count - 1 - i) * 86400000).toISOString().slice(0, 10)
  );

function Panel({ title, children }) {
  return (
    <section className="rounded-lg bg-white p-4 shadow">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Chart({ data, x, y, name }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data}>
        <CartesianGrid vertical={false} stroke="#e5e7eb" />
        <XAxis dataKey={x} tickLine={false} fontSize={12} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={30} fontSize={12} />
        <Tooltip />
        <Bar dataKey={y} name={name} fill={BLUE} radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Dashboard() {
  const { workspaceId, projectId } = useParams();
  const { user } = useAuth();
  useLiveUpdates(workspaceId);

  const base = `/workspaces/${workspaceId}`;
  const params = { projectId };
  const { data, isPending, error } = useQuery({
    queryKey: ['dashboard', projectId, user.id],
    queryFn: async () => {
      const [progress, status, members, completion] = await Promise.all([
        api.get(`${base}/projects/${projectId}/progress`),
        api.get(`${base}/analytics/status`, { params }),
        api.get(`${base}/analytics/members`, { params }),
        api.get(`${base}/analytics/completion`, { params }),
      ]);
      return {
        progress: progress.data.progress,
        breakdown: status.data.breakdown,
        members: members.data.members,
        completion: completion.data.completion,
      };
    },
  });

  if (isPending) return <p className="p-8 text-gray-500">Loading...</p>;
  if (error) return <p className="p-8 text-red-600">Could not load the dashboard</p>;

  const { progress, breakdown, members, completion } = data;
  const statusData = Object.entries(LABELS).map(([key, label]) => ({ label, count: breakdown[key] || 0 }));
  const perDay = new Map(completion.map((row) => [row.day, row.count]));
  const days = lastDays(30).map((day) => ({ day: day.slice(5), count: perDay.get(day) || 0 }));

  return (
    <main className="mx-auto max-w-5xl space-y-4 p-6">
      <Panel title="Progress">
        <p className="text-3xl font-bold">{progress.percent}%</p>
        <div className="my-2 h-3 rounded bg-blue-100">
          <div className="h-3 rounded bg-blue-600" style={{ width: `${progress.percent}%` }} />
        </div>
        <p className="text-sm text-gray-600">{progress.done} of {progress.total} issues done</p>
        <p className={`text-sm ${progress.overdue ? 'text-red-600' : 'text-gray-600'}`}>{progress.overdue} overdue</p>
      </Panel>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Issues by status">
          <Chart data={statusData} x="label" y="count" name="Issues" />
        </Panel>
        <Panel title="Done issues per member">
          {members.length ? (
            <Chart data={members} x="name" y="doneIssues" name="Done issues" />
          ) : (
            <p className="text-gray-500">No assigned issues are done yet.</p>
          )}
        </Panel>
      </div>
      <Panel title="Completed in the last 30 days">
        <Chart data={days} x="day" y="count" name="Completed" />
      </Panel>
    </main>
  );
}
