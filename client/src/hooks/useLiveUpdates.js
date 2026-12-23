import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { getAccessToken, refreshSession } from '../api/client';

const url = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

export default function useLiveUpdates(workspaceId) {
  const queryClient = useQueryClient();

  useEffect(() => {
    let retried = false;
    const socket = io(url, { auth: (send) => send({ token: getAccessToken() }) });
    const reload = () => queryClient.invalidateQueries();

    socket.on('connect', () => {
      retried = false;
      socket.emit('join_workspace', workspaceId);
      reload();
    });
    socket.on('board_changed', reload);
    socket.on('connect_error', (err) => {
      if (err.message !== 'unauthorized' || retried) return;
      retried = true;
      refreshSession().then(() => socket.connect()).catch(() => {});
    });

    return () => socket.disconnect();
  }, [workspaceId, queryClient]);
}
