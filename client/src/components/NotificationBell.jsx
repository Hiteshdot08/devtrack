import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { api, getAccessToken, refreshSession } from '../api/client';
import { useAuth } from '../context/useAuth';

const url = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

export default function NotificationBell() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const queryKey = ['notifications', user.id];

  const { data } = useQuery({
    queryKey,
    queryFn: async () => (await api.get('/notifications')).data,
  });

  useEffect(() => {
    let retried = false;
    const socket = io(url, { auth: (send) => send({ token: getAccessToken() }) });
    const reload = () => queryClient.invalidateQueries({ queryKey: ['notifications', user.id] });

    socket.on('notification_created', reload);
    socket.on('connect_error', (err) => {
      if (err.message !== 'unauthorized' || retried) return;
      retried = true;
      refreshSession().then(() => socket.connect()).catch(() => {});
    });

    return () => socket.disconnect();
  }, [user.id, queryClient]);

  const unread = data?.unreadCount || 0;

  const openNotification = async (n) => {
    setOpen(false);
    if (!n.readAt) {
      await api.patch(`/notifications/${n.id}/read`).catch(() => {});
      queryClient.invalidateQueries({ queryKey });
    }
    try {
      const { data: res } = await api.get(`/workspaces/${n.workspaceId}/issues/${n.issueId}`);
      navigate(`/workspaces/${n.workspaceId}/projects/${res.issue.project.id}`);
    } catch {
      navigate(`/workspaces/${n.workspaceId}`);
    }
  };

  const markAll = async () => {
    await api.post('/notifications/read-all');
    queryClient.invalidateQueries({ queryKey });
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label={`Notifications, ${unread} unread`} className="relative cursor-pointer px-1 text-xl">
        <span aria-hidden="true">&#128276;</span>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1.5 text-xs text-white">{unread}</span>
        )}
      </button>
      {open && (
        <>
          <button aria-label="Close notifications" onClick={() => setOpen(false)} className="fixed inset-0 z-10 cursor-default" />
          <div className="absolute right-0 z-20 mt-2 w-80 rounded-lg border bg-white shadow-lg">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="font-semibold">Notifications</span>
              {unread > 0 && <button onClick={markAll} className="cursor-pointer text-sm text-blue-600">Mark all read</button>}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {data?.items.length ? (
                data.items.map((n) => (
                  <button key={n.id} onClick={() => openNotification(n)} className={`block w-full cursor-pointer border-b px-3 py-2 text-left text-sm ${n.readAt ? 'text-gray-500' : 'bg-blue-50'}`}>
                    <p>{n.message}</p>
                    <p className="text-xs text-gray-400">{new Date(n.createdAt).toLocaleString()}</p>
                  </button>
                ))
              ) : (
                <p className="p-4 text-sm text-gray-500">No notifications yet.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
