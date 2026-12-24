import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import AuthForm from '../components/AuthForm';
import ResendButton from '../components/ResendButton';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resends, setResends] = useState(0);
  const back = <Link to="/login" className="block text-center text-sm text-blue-600">Back to login</Link>;

  if (!email) {
    return (
      <AuthForm
        key="email"
        title="Forgot password"
        submitLabel="Send code"
        fields={[{ name: 'email', label: 'Your signed-up email', type: 'email' }]}
        onSubmit={async (values) => {
          await api.post('/auth/forgot-password', values);
          setEmail(values.email);
        }}
      >
        {back}
      </AuthForm>
    );
  }

  if (!code) {
    return (
      <AuthForm
        key={`code-${resends}`}
        title="Enter the code"
        submitLabel="Verify"
        fields={[{ name: 'code', label: '6-digit code', inputMode: 'numeric', maxLength: 6 }]}
        onSubmit={async (values) => {
          await api.post('/auth/verify-reset', { email, code: values.code });
          setCode(values.code);
        }}
      >
        <p className="text-sm text-gray-600">If {email} is registered, a code is on its way. Check spam too.</p>
        {resends > 0 && <p className="text-sm text-green-700">New code sent. The old one no longer works.</p>}
        <ResendButton
          onResend={async () => {
            await api.post('/auth/forgot-password', { email });
            setResends(resends + 1);
          }}
        />
      </AuthForm>
    );
  }

  return (
    <AuthForm
      key="password"
      title="Set a new password"
      submitLabel="Update password"
      fields={[
        { name: 'password', label: 'New password (8+ characters, a letter and a number)', type: 'password', minLength: 8 },
        { name: 'confirm', label: 'Confirm new password', type: 'password', minLength: 8 },
      ]}
      onSubmit={async ({ password, confirm }) => {
        if (password !== confirm) throw { userMessage: 'Passwords do not match' };
        await api.post('/auth/reset-password', { email, code, password });
        navigate('/login', { replace: true, state: { notice: 'Password updated. Log in with your new password.' } });
      }}
    >
      {back}
    </AuthForm>
  );
}
