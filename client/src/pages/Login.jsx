import AuthForm from '../components/AuthForm';
import { useAuth } from '../context/useAuth';

export default function Login() {
  const { login } = useAuth();
  return (
    <AuthForm
      title="Login"
      submitLabel="Login"
      fields={[
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'password', label: 'Password', type: 'password' },
      ]}
      onSubmit={({ email, password }) => login(email, password)}
    />
  );
}
