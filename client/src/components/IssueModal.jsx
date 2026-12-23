import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';

const message = (err) => err.response?.data?.error?.message || 'Could not reach the server';
const field = 'mt-1 w-full rounded border px-3 py-2';

const toForm = (issue) => ({
  title: issue.title,
  description: issue.description || '',
  priority: issue.priority,
  assigneeId: issue.assigneeId || '',
  version: issue.version,
});

export default function IssueModal({ workspaceId, issue, onClose, onSaved }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => toForm(issue));
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(null);

  const base = `/workspaces/${workspaceId}`;
  const url = `${base}/issues/${issue.id}`;
  const commentsKey = ['comments', issue.id, user.id];

  const members = useQuery({
    queryKey: ['members', workspaceId, user.id],
    queryFn: async () => (await api.get(`${base}/members`)).data.members,
  });
  const comments = useQuery({
    queryKey: commentsKey,
    queryFn: async () => (await api.get(`${url}/comments`)).data.items,
  });
  const activity = useQuery({
    queryKey: ['activity', issue.id, user.id, issue.version],
    queryFn: async () => (await api.get(`${url}/activity`)).data.items,
  });

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const nameOf = (id) => members.data?.find((m) => m.userId === id)?.user.name || id;

  const save = async (version) => {
    setError('');
    try {
      await api.patch(url, {
        title: form.title,
        description: form.description || null,
        priority: form.priority,
        assigneeId: form.assigneeId || null,
        version,
      });
      await onSaved();
      onClose();
    } catch (err) {
      const current = err.response?.data?.error?.details?.current;
      if (current) setConflict(current);
      else setError(message(err));
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post(`${url}/comments`, { body: comment });
      setComment('');
      await queryClient.invalidateQueries({ queryKey: commentsKey });
    } catch (err) {
      setError(message(err));
    }
  };

  const discard = async () => {
    setForm(toForm(conflict));
    setConflict(null);
    await onSaved();
  };

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-black/50 p-4">
      <div className="mx-auto max-w-xl space-y-4 rounded-lg bg-white p-6">
        <div className="flex justify-between">
          <span className="font-mono text-blue-600">{issue.project.key}-{issue.number}</span>
          <button onClick={onClose} className="cursor-pointer text-gray-500">Close</button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); save(form.version); }} className="space-y-3">
          <label className="block">Title
            <input required maxLength={200} value={form.title} onChange={set('title')} className={field} />
          </label>
          <label className="block">Description
            <textarea rows={3} maxLength={5000} value={form.description} onChange={set('description')} className={field} />
          </label>
          <label className="block">Priority
            <select value={form.priority} onChange={set('priority')} className={field}>
              {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <label className="block">Assignee
            <select value={form.assigneeId} onChange={set('assigneeId')} className={field}>
              <option value="">Unassigned</option>
              {members.data?.map((m) => <option key={m.userId} value={m.userId}>{m.user.name}</option>)}
            </select>
          </label>
          <button className="cursor-pointer rounded bg-blue-600 px-4 py-2 text-white">Save</button>
        </form>

        {error && <p className="text-red-600">{error}</p>}

        {conflict && (
          <div className="rounded border border-amber-400 bg-amber-50 p-3 text-sm">
            <p className="font-semibold">Someone else saved this issue first.</p>
            {['title', 'description', 'priority', 'assigneeId'].map((name) => {
              const theirs = conflict[name] || '';
              if (theirs === form[name]) return null;
              const show = (value) => (name === 'assigneeId' ? nameOf(value) : value) || '(empty)';
              return <p key={name}>{name}: theirs "{show(theirs)}", yours "{show(form[name])}"</p>;
            })}
            <div className="mt-2 flex gap-3">
              <button onClick={() => { setConflict(null); save(conflict.version); }} className="cursor-pointer text-blue-600">Keep mine</button>
              <button onClick={discard} className="cursor-pointer text-blue-600">Discard mine</button>
            </div>
          </div>
        )}

        <section>
          <h3 className="font-semibold">Comments</h3>
          {comments.data?.map((c) => (
            <p key={c.id} className="mt-1 text-sm"><b>{c.author.name}:</b> {c.body}</p>
          ))}
          <form onSubmit={addComment} className="mt-2 flex gap-2">
            <input required maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add a comment" className="flex-1 rounded border px-3 py-2" />
            <button className="cursor-pointer rounded border px-3">Post</button>
          </form>
        </section>

        <section>
          <h3 className="font-semibold">History</h3>
          {activity.data?.map((row) => (
            <p key={row.id} className="mt-1 text-sm text-gray-600">
              {row.actor.name}: {row.action.replaceAll('_', ' ')}
              {row.action !== 'comment_added' && row.newValue &&
                ` (${row.field === 'assigneeId' ? nameOf(row.newValue) : row.newValue})`}
            </p>
          ))}
        </section>
      </div>
    </div>
  );
}
