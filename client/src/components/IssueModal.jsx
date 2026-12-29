import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';

const message = (err) => err.response?.data?.error?.message || 'Could not reach the server';
const field = 'mt-1 w-full rounded border px-3 py-2';
const link = 'cursor-pointer text-xs text-blue-600';

const toForm = (issue) => ({
  title: issue.title,
  description: issue.description || '',
  priority: issue.priority,
  assigneeId: issue.assigneeId || '',
  blockedById: issue.blockedById || '',
  dueDate: issue.dueDate?.slice(0, 10) || '',
  points: issue.points ?? '',
  labelIds: (issue.labels || []).map((l) => l.label?.id ?? l.labelId ?? l.id).sort(),
});

const toApi = (name, value) => {
  if (name === 'points') return value === '' ? null : Number(value);
  if (['description', 'assigneeId', 'blockedById', 'dueDate'].includes(name)) return value || null;
  return value;
};

const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);

export default function IssueModal({ workspaceId, issue, onClose, onSaved }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [original, setOriginal] = useState(() => toForm(issue));
  const [version, setVersion] = useState(issue.version);
  const [form, setForm] = useState(() => toForm(issue));
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(null);
  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState('#3b82f6');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(null);

  const base = `/workspaces/${workspaceId}`;
  const url = `${base}/issues/${issue.id}`;
  const commentsKey = ['comments', issue.id, user.id];
  const labelsKey = ['labels', workspaceId, user.id];

  const members = useQuery({
    queryKey: ['members', workspaceId, user.id],
    queryFn: async () => (await api.get(`${base}/members`)).data.members,
  });
  const labels = useQuery({
    queryKey: labelsKey,
    queryFn: async () => (await api.get(`${base}/labels`)).data.labels,
  });
  const comments = useQuery({
    queryKey: commentsKey,
    queryFn: async () => {
      const all = [];
      let cursor;
      do {
        const res = await api.get(`${url}/comments`, { params: { limit: 100, cursor } });
        all.push(...res.data.items);
        cursor = res.data.nextCursor || undefined;
      } while (cursor);
      return all;
    },
  });
  const activity = useQuery({
    queryKey: ['activity', issue.id, user.id, issue.version],
    queryFn: async () => (await api.get(`${url}/activity`)).data.items,
  });

  const others = useQuery({
    queryKey: ['blockers', issue.projectId, user.id],
    queryFn: async () =>
      (await api.get(`${base}/projects/${issue.projectId}/issues?limit=100`)).data.items.filter((i) => i.id !== issue.id),
  });

  const myRole = members.data?.find((m) => m.userId === user.id)?.role;
  const isAdmin = myRole === 'owner' || myRole === 'admin';
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const nameOf = (id) => members.data?.find((m) => m.userId === id)?.user.name || id;
  const show = (name, value) => {
    if (name === 'assigneeId') return nameOf(value) || 'Unassigned';
    if (name === 'blockedById') {
      const found = others.data?.find((i) => i.id === value);
      return found ? `${found.project.key}-${found.number}` : '(nothing)';
    }
    if (name === 'labelIds') {
      return value.map((id) => labels.data?.find((l) => l.id === id)?.name).join(', ') || '(none)';
    }
    return value === '' ? '(empty)' : value;
  };

  const run = async (action) => {
    setError('');
    try {
      await action();
    } catch (err) {
      setError(message(err));
    }
  };

  const save = async (atVersion) => {
    setError('');
    const changed = Object.keys(form).filter((name) => differs(form[name], original[name]));
    if (!changed.length) return onClose();
    const body = { version: atVersion };
    changed.forEach((name) => {
      body[name] = toApi(name, form[name]);
    });
    try {
      await api.patch(url, body);
      await onSaved();
      onClose();
    } catch (err) {
      const current = err.response?.data?.error?.details?.current;
      if (current) setConflict(current);
      else setError(message(err));
    }
  };

  const discard = async () => {
    setOriginal(toForm(conflict));
    setForm(toForm(conflict));
    setVersion(conflict.version);
    setConflict(null);
    await onSaved();
  };

  const toggleLabel = (id) => {
    const ids = form.labelIds.includes(id)
      ? form.labelIds.filter((x) => x !== id)
      : [...form.labelIds, id].sort();
    setForm({ ...form, labelIds: ids });
  };

  const createLabel = () =>
    run(async () => {
      await api.post(`${base}/labels`, { name: labelName, color: labelColor });
      setLabelName('');
      await queryClient.invalidateQueries({ queryKey: labelsKey });
    });

  const changeComments = (action) =>
    run(async () => {
      await action();
      await queryClient.invalidateQueries({ queryKey: commentsKey });
    });

  const addComment = (e) => {
    e.preventDefault();
    changeComments(async () => {
      await api.post(`${url}/comments`, { body: comment });
      setComment('');
    });
  };

  const saveComment = (e) => {
    e.preventDefault();
    changeComments(async () => {
      await api.patch(`${base}/comments/${editing.id}`, { body: editing.body });
      setEditing(null);
    });
  };

  const archive = () => {
    if (!window.confirm('Archive this issue?')) return;
    run(async () => {
      await api.delete(url);
      await onSaved();
      onClose();
    });
  };

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-black/50 p-4">
      <div className="mx-auto max-w-xl space-y-4 rounded-lg bg-white p-6">
        <div className="flex justify-between">
          <span className="font-mono text-blue-600">{issue.project.key}-{issue.number}</span>
          <button onClick={onClose} className="cursor-pointer text-gray-500">Close</button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); save(version); }} className="space-y-3">
          <label className="block">Title
            <input required maxLength={200} value={form.title} onChange={set('title')} className={field} />
          </label>
          <label className="block">Description
            <textarea rows={3} maxLength={5000} value={form.description} onChange={set('description')} className={field} />
          </label>
          <div className="grid grid-cols-2 gap-3">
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
            <label className="block">Due date
              <input type="date" value={form.dueDate} onChange={set('dueDate')} className={field} />
            </label>
            <label className="block">Points
              <input type="number" min={0} max={100} step={1} value={form.points} onChange={set('points')} className={field} />
            </label>
          </div>
          <label className="block">Blocked by
            <select value={form.blockedById} onChange={set('blockedById')} className={field}>
              <option value="">Nothing</option>
              {others.data?.map((i) => <option key={i.id} value={i.id}>{i.project.key}-{i.number} {i.title}</option>)}
            </select>
          </label>
          <div>
            <p>Labels</p>
            <div className="mt-1 flex flex-wrap gap-3">
              {labels.data?.map((l) => (
                <label key={l.id} className="flex items-center gap-1 text-sm">
                  <input type="checkbox" checked={form.labelIds.includes(l.id)} onChange={() => toggleLabel(l.id)} />
                  <span style={{ backgroundColor: l.color }} className="h-3 w-3 rounded-full" />
                  {l.name}
                </label>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input value={labelName} onChange={(e) => setLabelName(e.target.value)} placeholder="New label" className="rounded border px-2 py-1 text-sm" />
              <input type="color" aria-label="Label colour" value={labelColor} onChange={(e) => setLabelColor(e.target.value)} />
              <button type="button" disabled={!labelName.trim()} onClick={createLabel} className={link}>Add label</button>
            </div>
          </div>
          <div className="flex justify-between">
            <button className="cursor-pointer rounded bg-blue-600 px-4 py-2 text-white">Save</button>
            {isAdmin && <button type="button" onClick={archive} className="cursor-pointer text-red-600">Archive</button>}
          </div>
        </form>

        {error && <p className="text-red-600">{error}</p>}

        {conflict && (
          <div className="rounded border border-amber-400 bg-amber-50 p-3 text-sm">
            <p className="font-semibold">Someone else saved this issue first.</p>
            {Object.entries(toForm(conflict))
              .filter(([name, theirs]) => differs(theirs, form[name]))
              .map(([name, theirs]) => (
                <p key={name}>{name}: theirs "{show(name, theirs)}", yours "{show(name, form[name])}"</p>
              ))}
            <div className="mt-2 flex gap-3">
              <button onClick={() => { setConflict(null); save(conflict.version); }} className={link}>Keep mine</button>
              <button onClick={discard} className={link}>Discard mine</button>
            </div>
          </div>
        )}

        <section>
          <h3 className="font-semibold">Comments</h3>
          {comments.data?.map((c) =>
            editing?.id === c.id ? (
              <form key={c.id} onSubmit={saveComment} className="mt-1 flex gap-2">
                <input required maxLength={2000} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} className="flex-1 rounded border px-2 py-1 text-sm" />
                <button className={link}>Save</button>
                <button type="button" onClick={() => setEditing(null)} className={link}>Cancel</button>
              </form>
            ) : (
              <div key={c.id} className="mt-1 flex items-baseline gap-2 text-sm">
                <p><b>{c.author.name}:</b> {c.body}</p>
                {c.authorId === user.id && (
                  <button onClick={() => setEditing({ id: c.id, body: c.body })} className={link}>Edit</button>
                )}
                {(c.authorId === user.id || isAdmin) && (
                  <button
                    onClick={() => window.confirm('Delete this comment?') && changeComments(() => api.delete(`${base}/comments/${c.id}`))}
                    className="cursor-pointer text-xs text-red-600"
                  >
                    Delete
                  </button>
                )}
              </div>
            )
          )}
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
              {row.field && ` (${row.field === 'blockedById' ? 'blocked by' : row.field})`}
            </p>
          ))}
        </section>
      </div>
    </div>
  );
}
