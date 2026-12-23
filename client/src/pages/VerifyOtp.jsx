import { useLocation } from 'react-router-dom';
import AuthForm from '../components/AuthForm';
import { useAuth } from '../context/useAuth';

export default function VerifyOtp() {
  const { verifySignup } = useAuth();
  const { state } = useLocation();
  return (
    <AuthForm
      title="Verify your email"
      submitLabel="Verify"
      initial={{ email: state?.email || '' }}
      fields={[
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'code', label: '6-digit code', inputMode: 'numeric', maxLength: 6 },
      ]}
      onSubmit={({ email, code }) => verifySignup(email, code)}
    />
  );
}
