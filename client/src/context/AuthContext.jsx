import { useEffect, useState } from 'react';
import { api, refreshSession, setAccessToken, setLogoutHandler } from '../api/client';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLogoutHandler(() => setUser(null));
    refreshSession()
      .then(() => api.get('/auth/me'))
      .then((res) => setUser(res.data.user))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const startSession = (data) => {
    setAccessToken(data.accessToken);
    setUser(data.user);
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    startSession(res.data);
  };

  const verifySignup = async (email, code) => {
    const res = await api.post('/auth/verify-signup', { email, code });
    startSession(res.data);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, verifySignup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
