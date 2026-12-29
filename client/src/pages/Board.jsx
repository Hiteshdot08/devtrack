import PageError from '../components/PageError';
import { useEffect, useState } from 'react';
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import useLiveUpdates from '../hooks/useLiveUpdates';
import IssueModal from '../components/IssueModal';

// Red when overdue, amber when due today or in the next 2 days
function dueColor(issue) {
  if (issue.status === 'done') return 'text-gray-500';
  const due = issue.dueDate.slice(0, 10);
  const soon = new Date();
  soon.setDate(soon.getDate() + 2);
  if (due < new Date().toLocaleDateString('en-CA')) return 'text-red-600';
  return due <= soon.toLocaleDateString('en-CA') ? 'text-amber-600' : 'text-gray-500';
}

const COLUMNS = [
  ['todo', 'To do'],
  ['in_progress', 'In progress'],
  ['in_review', 'In review'],
  ['done', 'Done'],
];

const message = (err) => err.response?.data?.error?.message || 'Could not reach the server';

function Card({ issue, onOpen }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: issue.id });
  const style = transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(issue.id)}
      className={`cursor-grab touch-none rounded bg-white p-3 shadow ${isDragging ? 'relative z-10 opacity-80' : ''}`}
    >
      <p className="font-mono text-xs text-blue-600">{issue.project.key}-{issue.number}</p>
      <p>{issue.title}</p>
      {issue.blocked && <p className="text-xs font-semibold text-red-600">Blocked</p>}
      <span className={`my-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold capitalize priority-${issue.priority}`}>{issue.priority}</span>
      {issue.dueDate && (
        <p className={`text-xs ${dueColor(issue)}`}>
          Due {issue.dueDate.slice(0, 10)}
        </p>
      )}
      <div className="mt-1 flex flex-wrap gap-1">
        {issue.labels?.map((l) => {
          const label = l.label || l;
          return <span key={label.id} style={{ backgroundColor: label.color }} className="rounded px-1.5 text-xs text-white">{label.name}</span>;
        })}
      </div>
    </div>
  );
}

function Column({ status, label, issues, onOpen }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <section ref={setNodeRef} className={`min-h-64 rounded-lg p-3 ${isOver ? 'bg-blue-100' : 'bg-gray-200'}`}>
      <h2 className="mb-3 font-semibold">{label} ({issues.length})</h2>
      <div className="space-y-2">
        {issues.map((issue) => <Card key={issue.id} issue={issue} onOpen={onOpen} />)}
      </div>
    </section>
  );
}

export default function Board() {
  const { workspaceId, projectId } = useParams();
  const { user } = useAuth();
  useLiveUpdates(workspaceId);
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [notice, setNotice] = useState('');
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    const targets = { c: 'input[placeholder^="New issue title"]', '/': 'input[aria-label="Search issues"]' };
    const onKey = (e) => {
      if (!targets[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest('input, textarea, select')) return;
      const el = document.querySelector(targets[e.key]);
      if (!el) return;
      // do nothing while a pop-up is covering the box
      const box = el.getBoundingClientRect();
      if (document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) !== el) return;
      e.preventDefault();
      el.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [filters, setFilters] = useState({ q: '', priority: '', assigneeId: '', labelId: '', due: '' });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const members = useQuery({
    queryKey: ['members', workspaceId, user.id],
    queryFn: async () => (await api.get('/workspaces/' + workspaceId + '/members')).data.members,
  });
  const labels = useQuery({
    queryKey: ['labels', workspaceId, user.id],
    queryFn: async () => (await api.get('/workspaces/' + workspaceId + '/labels')).data.labels,
  });

  const base = `/workspaces/${workspaceId}`;
  const queryKey = ['issues', projectId, user.id];
  const { data, isPending, error } = useQuery({
    queryKey,
    queryFn: async () => {
      const all = [];
      let cursor;
      do {
        const res = await api.get(`${base}/projects/${projectId}/issues`, { params: { limit: 100, cursor } });
        all.push(...res.data.items);
        cursor = res.data.nextCursor || undefined;
      } while (cursor);
      return all;
    },
  });

  const reload = () => queryClient.invalidateQueries({ queryKey });

  const addIssue = async (e) => {
    e.preventDefault();
    setNotice('');
    try {
      await api.post(`${base}/projects/${projectId}/issues`, { title });
      setTitle('');
      await reload();
    } catch (err) {
      setNotice(message(err));
    }
  };

  const moveIssue = async ({ active, over }) => {
    const issue = data.find((item) => item.id === active.id);
    if (!over || !issue || issue.status === over.id) return;

    setNotice('');
    await queryClient.cancelQueries({ queryKey });
    const previous = queryClient.getQueryData(queryKey);
    queryClient.setQueryData(queryKey, (items) =>
      items.map((item) =>
        item.id === issue.id ? { ...item, status: over.id, version: item.version + 1 } : item
      )
    );
    try {
      await api.patch(`${base}/issues/${issue.id}/move`, { status: over.id, version: issue.version });
    } catch (err) {
      queryClient.setQueryData(queryKey, previous);
      setNotice(message(err));
    }
    await reload();
  };

  if (isPending) return <p className="p-8 text-gray-500">Loading...</p>;
  if (error) return <PageError message={message(error)} />;

  const needle = filters.q.trim().toLowerCase();
  const openIds = new Set(data.filter((i) => i.status !== 'done').map((i) => i.id));
  const visible = data.filter(
    (i) =>
      (!needle ||
        i.title.toLowerCase().includes(needle) ||
        (i.project.key + '-' + i.number).toLowerCase().includes(needle)) &&
      (!filters.due ||
        (filters.due === 'none' ? !i.dueDate : Boolean(i.dueDate) && dueColor(i) === filters.due)) &&
      (!filters.priority || i.priority === filters.priority) &&
      (!filters.assigneeId ||
        (filters.assigneeId === 'none' ? !i.assigneeId : i.assigneeId === filters.assigneeId)) &&
      (!filters.labelId || i.labels?.some((l) => (l.label?.id ?? l.labelId) === filters.labelId))
  );
  const filtering = Object.values(filters).some(Boolean);
  const setFilter = (name) => (e) => setFilters({ ...filters, [name]: e.target.value });
  const box = 'rounded border bg-white px-3 py-2';

  return (
    <main className="p-6">
      <Link to="dashboard" className="mb-3 inline-block text-blue-600">View dashboard</Link>
      <form onSubmit={addIssue} className="mb-4 flex max-w-lg gap-2">
        <input
          required
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New issue title (press c)"
          className="flex-1 rounded border bg-white px-3 py-2"
        />
        <button className="cursor-pointer rounded bg-blue-600 px-4 text-white">Add</button>
      </form>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Search issues" placeholder="Search title or key (/)" value={filters.q} onChange={setFilter('q')} className={box} />
        <select aria-label="Filter by priority" value={filters.priority} onChange={setFilter('priority')} className={box}>
          <option value="">Any priority</option>
          {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Filter by assignee" value={filters.assigneeId} onChange={setFilter('assigneeId')} className={box}>
          <option value="">Any assignee</option>
          <option value="none">Unassigned</option>
          {members.data?.map((m) => <option key={m.userId} value={m.userId}>{m.user.name}</option>)}
        </select>
        <select aria-label="Filter by label" value={filters.labelId} onChange={setFilter('labelId')} className={box}>
          <option value="">Any label</option>
          {labels.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <select aria-label="Filter by due date" value={filters.due} onChange={setFilter('due')} className={box}>
          <option value="">Any due date</option>
          <option value="text-red-600">Overdue</option>
          <option value="text-amber-600">Due soon</option>
          <option value="none">No due date</option>
        </select>
        {filtering && (
          <>
            <span className="text-sm text-gray-600">Showing {visible.length} of {data.length}</span>
            <button type="button" onClick={() => setFilters({ q: '', priority: '', assigneeId: '', labelId: '', due: '' })} className="cursor-pointer text-blue-600">Clear</button>
          </>
        )}
      </div>
      {notice && <p className="mb-3 text-red-600">{notice}</p>}
      <DndContext sensors={sensors} onDragEnd={moveIssue}>
        <div className="grid gap-4 md:grid-cols-4">
          {COLUMNS.map(([status, label]) => (
            <Column onOpen={setOpenId} key={status} status={status} label={label} issues={visible.filter((i) => i.status === status).map((i) => ({ ...i, blocked: i.status !== 'done' && openIds.has(i.blockedById) }))} />
          ))}
        </div>
      </DndContext>
      {data.some((i) => i.id === openId) && (
        <IssueModal
          key={openId}
          workspaceId={workspaceId}
          issue={data.find((i) => i.id === openId)}
          onClose={() => setOpenId(null)}
          onSaved={reload}
        />
      )}
    </main>
  );
}
