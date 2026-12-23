import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import AuthForm from '../components/AuthForm';

export default function Signup() {
  const navigate = useNavigate();
  return (
    <AuthForm
      title="Create account"
      submitLabel="Sign up"
      fields={[
        { name: 'name', label: 'Name' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'password', label: 'Password (8+ characters, a letter and a number)', type: 'password', minLength: 8 },
      ]}
      onSubmit={async (values) => {
        await api.post('/auth/signup', values);
        navigate('/verify-otp', { state: { email: values.email } });
      }}
    />
  );
}
