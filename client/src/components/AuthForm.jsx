import { useState } from 'react';
import PasswordInput from './PasswordInput';

export default function AuthForm({ title, fields, submitLabel, onSubmit, initial = {}, children }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err.response?.data?.error?.message || err.userMessage || 'Could not reach the server');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto mt-12 max-w-sm space-y-4 rounded-lg bg-white p-6 shadow">
      <h1 className="text-2xl font-bold">{title}</h1>
      {fields.map(({ name, label, ...input }) => {
        const Input = input.type === 'password' ? PasswordInput : 'input';
        return (
        <label key={name} className="block">
          <span className="text-sm font-medium">{label}</span>
          <Input
            {...input}
            required
            value={values[name] || ''}
            onChange={(e) => setValues({ ...values, [name]: e.target.value })}
            className="mt-1 w-full rounded border px-3 py-2"
          />
        </label>
        );
      })}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={busy} className="w-full cursor-pointer rounded bg-blue-600 py-2 text-white disabled:opacity-50">
        {busy ? 'Please wait...' : submitLabel}
      </button>
      {children}
    </form>
  );
}
