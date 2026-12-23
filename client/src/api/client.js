import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const api = axios.create({ baseURL, withCredentials: true });

let accessToken = null;
let refreshing = null;
let onLogout = () => {};

export const setAccessToken = (token) => {
  accessToken = token;
};
export const getAccessToken = () => accessToken;
export const setLogoutHandler = (handler) => {
  onLogout = handler;
};

// Share one refresh call: the old refresh token stops working after first use
export function refreshSession() {
  if (!refreshing) {
    refreshing = axios
      .post(`${baseURL}/auth/refresh`, null, { withCredentials: true })
      .then((res) => {
        accessToken = res.data.accessToken;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

const noRetry = ['/auth/login', '/auth/signup', '/auth/verify-signup'];

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original._retried || noRetry.includes(original.url)) {
      throw error;
    }
    original._retried = true;
    try {
      await refreshSession();
    } catch {
      accessToken = null;
      onLogout();
      throw error;
    }
    return api(original);
  }
);
