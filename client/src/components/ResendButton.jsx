import { useEffect, useState } from 'react';

export default function ResendButton({ onResend }) {
  const [wait, setWait] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const resend = async () => {
    setError('');
    setBusy(true);
    try {
      await onResend();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Could not resend. Try again later.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="text-center text-sm">
      <button type="button" onClick={resend} disabled={wait > 0 || busy} className="cursor-pointer text-blue-600 disabled:cursor-default disabled:text-gray-400">
        {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
      </button>
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}
