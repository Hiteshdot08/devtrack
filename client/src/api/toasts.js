import toast from 'react-hot-toast';

const messages = { post: 'Created', patch: 'Saved', delete: 'Deleted' };
const skip = (url = '') => url.startsWith('/auth/'); // auth forms show their own errors

export function attachToasts(api) {
  api.interceptors.response.use(
    (res) => {
      const { method, url } = res.config;
      if (messages[method] && !skip(url) && !url.endsWith('/move')) {
        toast.success(messages[method], { id: method });
      }
      return res;
    },
    (error) => {
      const { method, url } = error.config || {};
      const data = error.response?.data?.error;
      if (messages[method] && !skip(url) && data?.code !== 'VERSION_CONFLICT') {
        const text = data?.message || 'Could not reach the server';
        toast.error(text, { id: text });
      }
      return Promise.reject(error);
    }
  );
}
