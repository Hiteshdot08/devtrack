import PageError from '../components/PageError';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';

const ROLES = ['admin', 'member', 'viewer'];
const message = (err) => err.response?.data?.error?.message || 'Could not reach the server';

export default function Members() {
  const { workspaceId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [notice, setNotice] = useState('');

  const url = `/workspaces/${workspaceId}/members`;
  const queryKey = ['members', workspaceId, user.id];
  const { data, isPending, error } = useQuery({
    queryKey,
    queryFn: async () => (await api.get(url)).data.members,
  });

  if (isPending) return <p className="p-8 text-gray-500">Loading...</p>;
  if (error) return <PageError message={message(error)} />;

  const myRole = data.find((m) => m.userId === user.id)?.role;
  const canManage = myRole === 'owner' || myRole === 'admin';

  const run = async (action) => {
    setNotice('');
    try {
      await action();
    } catch (err) {
      setNotice(message(err));
    }
    await queryClient.invalidateQueries({ queryKey });
  };

  const add = (e) => {
    e.preventDefault();
    run(async () => {
      await api.post(url, { email, role });
      setEmail('');
    });
  };

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Members</h1>
      {notice && <p className="mt-2 text-red-600">{notice}</p>}
      <ul className="mt-4 space-y-2">
        {data.map((m) => (
          <li key={m.userId} className="flex items-center justify-between rounded bg-white p-4 shadow">
            <div>
              <p>{m.user.name}</p>
              <p className="text-sm text-gray-500">{m.user.email}</p>
            </div>
            {canManage && m.role !== 'owner' ? (
              <div className="flex gap-3">
                <select
                  aria-label={`Role of ${m.user.name}`}
                  value={m.role}
                  onChange={(e) => run(() => api.patch(`${url}/${m.userId}`, { role: e.target.value }))}
                  className="rounded border px-2 py-1"
                >
                  {ROLES.map((r) => <option key={r}>{r}</option>)}
                </select>
                <button
                  onClick={() => window.confirm(`Remove ${m.user.name}?`) && run(() => api.delete(`${url}/${m.userId}`))}
                  className="cursor-pointer text-red-600"
                >
                  Remove
                </button>
              </div>
            ) : (
              <span className="text-sm text-gray-600">{m.role}</span>
            )}
          </li>
        ))}
      </ul>

      {canManage && (
        <form onSubmit={add} className="flex-wrap mt-6 flex gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email of a registered user"
            className="flex-1 rounded border bg-white px-3 py-2"
          />
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="rounded border bg-white px-2">
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="cursor-pointer rounded bg-blue-600 px-4 text-white">Add</button>
        </form>
      )}
    </main>
  );
}
